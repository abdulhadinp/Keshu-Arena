import { and, eq, isNotNull, isNull, lt } from "drizzle-orm";
import { db, registrationsTable, uploadAssetsTable } from "@workspace/db";
import { logger } from "./logger";
import { ObjectNotFoundError, ObjectStorageService } from "./objectStorage";

const DAY_MS = 24 * 60 * 60 * 1000;
const proofRetentionMs = 14 * DAY_MS;
const abandonedUploadRetentionMs = DAY_MS;
const objectStorage = new ObjectStorageService();

async function removeObject(objectPath: string): Promise<boolean> {
  try {
    const file = await objectStorage.getObjectEntityFile(objectPath);
    await file.delete();
    return true;
  } catch (error) {
    if (error instanceof ObjectNotFoundError) return true;
    logger.warn({ err: error, objectPath }, "Could not remove stored object");
    return false;
  }
}

export async function cleanupExpiredUploads(): Promise<void> {
  const proofCutoff = new Date(Date.now() - proofRetentionMs);
  const expiredProofs = await db
    .select({
      id: registrationsTable.id,
      objectPath: registrationsTable.paymentProofPath,
    })
    .from(registrationsTable)
    .where(
      and(
        isNotNull(registrationsTable.paymentProofPath),
        lt(registrationsTable.paymentProofSubmittedAt, proofCutoff),
      ),
    );

  for (const proof of expiredProofs) {
    if (!proof.objectPath || !(await removeObject(proof.objectPath))) continue;
    await db
      .update(registrationsTable)
      .set({
        paymentProofPath: null,
        paymentProofSubmittedAt: null,
      })
      .where(eq(registrationsTable.id, proof.id));
    await db
      .delete(uploadAssetsTable)
      .where(eq(uploadAssetsTable.objectPath, proof.objectPath));
  }

  const uploadCutoff = new Date(Date.now() - abandonedUploadRetentionMs);
  const unclaimedUploads = await db
    .select({ objectPath: uploadAssetsTable.objectPath })
    .from(uploadAssetsTable)
    .where(
      and(
        isNull(uploadAssetsTable.claimedAt),
        lt(uploadAssetsTable.createdAt, uploadCutoff),
      ),
    );

  for (const upload of unclaimedUploads) {
    if (!(await removeObject(upload.objectPath))) continue;
    await db
      .delete(uploadAssetsTable)
      .where(eq(uploadAssetsTable.objectPath, upload.objectPath));
  }
}

export function startCleanupScheduler(): void {
  const runCleanup = () => {
    void cleanupExpiredUploads().catch((error: unknown) => {
      logger.error({ err: error }, "Upload retention cleanup failed");
    });
  };

  runCleanup();
  const timer = setInterval(runCleanup, 12 * 60 * 60 * 1000);
  timer.unref();
}
