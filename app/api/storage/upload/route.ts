import { NextRequest, NextResponse } from "next/server";
import { isTournamentAdmin, requireAuthUser } from "@/lib/auth";
import { db, uploadAssetsTable } from "@/lib/db";
import { createAdminClient } from "@/lib/supabase/admin";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/jpg",
]);
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser();
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const purpose = (formData.get("purpose") as string) || "payment_proof";

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only JPEG, PNG, and WebP images are supported" },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Image size must be 10 MB or smaller" },
        { status: 400 }
      );
    }

    if (purpose === "payment_qr" && !isTournamentAdmin(user)) {
      return NextResponse.json(
        { error: "Administrator access required to upload payment QR" },
        { status: 403 }
      );
    }

    const bucketName = purpose === "payment_qr" ? "tournament_assets" : "payment_proofs";
    const extension = file.name.split(".").pop() || "png";
    const randomId = crypto.randomUUID();
    const storagePath = `${user.id}/${randomId}.${extension}`;

    const supabaseAdmin = createAdminClient();

    let finalObjectPath = storagePath;
    let publicUrl = "";

    if (supabaseAdmin) {
      // Ensure bucket exists or create it
      await supabaseAdmin.storage.createBucket(bucketName, {
        public: purpose === "payment_qr", // QR is public, payment proof is private
        fileSizeLimit: MAX_FILE_SIZE,
      }).catch(() => null);

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const { data, error: uploadError } = await supabaseAdmin.storage
        .from(bucketName)
        .upload(storagePath, buffer, {
          contentType: file.type,
          upsert: true,
        });

      if (uploadError) {
        throw new Error(`Storage upload failed: ${uploadError.message}`);
      }

      finalObjectPath = data.path;

      if (purpose === "payment_qr") {
        const { data: urlData } = supabaseAdmin.storage
          .from(bucketName)
          .getPublicUrl(data.path);
        publicUrl = urlData.publicUrl;
      }
    }

    // Record in upload_assets table
    await db.insert(uploadAssetsTable).values({
      objectPath: finalObjectPath,
      ownerUserId: user.id,
      purpose: purpose as "payment_proof" | "payment_qr",
      fileName: file.name,
      contentType: file.type,
      size: file.size,
    });

    return NextResponse.json({
      objectPath: finalObjectPath,
      url: publicUrl || finalObjectPath,
      fileName: file.name,
      size: file.size,
      contentType: file.type,
    });
  } catch (error: any) {
    if (error?.name === "AuthError") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: error?.message || "Failed to process upload" },
      { status: 500 }
    );
  }
}

