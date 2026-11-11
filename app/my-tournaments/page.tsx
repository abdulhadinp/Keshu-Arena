"use client";

import Link from "next/link";
import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Clock3,
  Coins,
  FileImage,
  KeyRound,
  Shield,
  ShieldAlert,
  Swords,
  Upload,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { money, when } from "@/lib/utils";

type MyRegistration = {
  id: number;
  tournamentId: number;
  tournamentTitle: string;
  teamName: string;
  slotNumber?: number | null;
  status: string;
  startsAt: string;
  entryFeeNpr: number;
  paymentProofPath?: string | null;
  reviewerNote?: string | null;
  members: Array<{ gameName: string; uid: string; checkedIn: boolean }>;
  maps: Array<{
    id: number;
    position: number;
    name: string;
    startsAt: string | null;
    status: string;
    roomCode?: string | null;
    roomPassword?: string | null;
  }>;
};

export default function MyTournamentsPage() {
  const { user, isLoading: authLoading, openAuthModal } = useAuth();
  const queryClient = useQueryClient();

  const {
    data: entries = [],
    isLoading,
    error,
    refetch,
  } = useQuery<MyRegistration[]>({
    queryKey: ["my-tournaments"],
    queryFn: async () => {
      const res = await fetch("/api/my-tournaments");
      if (!res.ok) throw new Error("Failed to load your registrations");
      return res.json();
    },
    enabled: !!user,
  });

  if (authLoading) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-7">
        <div className="skeleton h-40 max-w-2xl rounded-2xl" />
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="rounded-[22px] border border-border bg-card p-8">
          <ShieldAlert className="mx-auto text-primary" size={32} />
          <h2 className="mt-3 font-display text-2xl font-bold">
            Sign in to view your entries
          </h2>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            Track your registered squads, upload payment screenshots, and access custom room credentials.
          </p>
          <Button
            onClick={openAuthModal}
            className="mt-5 w-full rounded-xl bg-primary text-white"
          >
            Sign In Now <ArrowRight size={15} />
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="page-enter mx-auto max-w-7xl px-4 pb-12 pt-7 sm:px-7">
      <div className="mb-8">
        <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-[.22em] text-primary">
          Your match history & credentials
        </p>
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
          My Tournament Entries
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Follow each registration, upload payment screenshots, and view verified room credentials.
        </p>
      </div>

      {isLoading && (
        <div className="grid gap-6 lg:grid-cols-2">
          {[1, 2].map((i) => (
            <div key={i} className="skeleton h-96 rounded-[22px]" />
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-6 text-destructive">
          <b>Unable to load entries:</b> {(error as Error).message}
          <button
            onClick={() => refetch()}
            className="mt-3 block text-xs underline font-bold"
          >
            Try reloading
          </button>
        </div>
      )}

      {!isLoading && !error && entries.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-2">
          {entries.map((entry) => (
            <EntryCard
              key={entry.id}
              entry={entry}
              onUpdated={() => {
                queryClient.invalidateQueries({ queryKey: ["my-tournaments"] });
              }}
            />
          ))}
        </div>
      )}

      {!isLoading && !error && entries.length === 0 && (
        <div className="rounded-[22px] border border-dashed border-border bg-card/70 px-6 py-14 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#e9e5d9] text-secondary">
            <Swords />
          </div>
          <h2 className="mt-4 font-display text-xl font-bold">
            No registrations found
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
            You haven’t registered for any tournaments yet. Join an open lobby to get started!
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-white shadow-sm"
          >
            Explore open tournaments <ArrowRight size={14} />
          </Link>
        </div>
      )}
    </main>
  );
}

function EntryCard({
  entry,
  onUpdated,
}: {
  entry: MyRegistration;
  onUpdated: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");
  const [uploading, setUploading] = useState(false);
  const [checkInMsg, setCheckInMsg] = useState("");

  const handleUploadProof = async () => {
    if (!file) return;
    setUploadError("");
    setUploadSuccess("");
    setUploading(true);

    try {
      // 1. Upload file to storage
      const formData = new FormData();
      formData.append("file", file);
      formData.append("purpose", "payment_proof");

      const uploadRes = await fetch("/api/storage/upload", {
        method: "POST",
        body: formData,
      });

      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) {
        throw new Error(uploadData.error || "Upload failed");
      }

      // 2. Attach proof to registration
      const attachRes = await fetch(
        `/api/registrations/${entry.id}/payment-proof`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ objectPath: uploadData.objectPath }),
        }
      );

      const attachData = await attachRes.json();
      if (!attachRes.ok) {
        throw new Error(attachData.error || "Failed to submit proof");
      }

      setUploadSuccess("Payment screenshot uploaded! Pending review by organizer.");
      setFile(null);
      onUpdated();
    } catch (err: any) {
      setUploadError(err?.message || "Failed to process screenshot");
    } finally {
      setUploading(false);
    }
  };

  const handleSelfCheckIn = async (uid: string) => {
    setCheckInMsg("");
    try {
      const res = await fetch(`/api/tournaments/${entry.tournamentId}/check-in`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Check-in failed");
      }
      setCheckInMsg(`Player (${uid}) verified and checked in!`);
      onUpdated();
    } catch (err: any) {
      setCheckInMsg(`Error: ${err.message}`);
    }
  };

  const isApproved = entry.status === "approved";

  return (
    <article className="overflow-hidden rounded-[22px] border border-border bg-card shadow-sm flex flex-col justify-between">
      {/* Top Banner */}
      <div className="flex flex-wrap items-start justify-between gap-3 bg-[#202938] p-5 text-white sm:p-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] font-bold tracking-widest text-[#f5ca69]">
              ID #{entry.tournamentId} · {entry.teamName}
            </span>
            {entry.slotNumber && (
              <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[9px] font-bold text-amber-300">
                SLOT {entry.slotNumber}
              </span>
            )}
            <StatusPill status={entry.status} />
          </div>

          <h2 className="mt-2 font-display text-xl font-bold">
            {entry.tournamentTitle}
          </h2>
          <p className="mt-1 text-xs text-white/60">
            Starts {when(entry.startsAt, { dateStyle: "medium", timeStyle: "short" })}
          </p>
        </div>

        <div className="text-right">
          <p className="text-[10px] font-bold uppercase tracking-widest text-white/45">
            Entry Fee
          </p>
          <p className="mt-1 font-display text-lg font-bold text-[#f5ca69]">
            {money(entry.entryFeeNpr)}
          </p>
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-4 flex-1">
        {/* Roster Badges */}
        <div>
          <span className="block text-[10px] font-bold uppercase text-muted-foreground tracking-wider mb-2">
            Registered Roster
          </span>
          <div className="flex flex-wrap gap-2">
            {entry.members.map((m) => (
              <div
                key={m.uid}
                className="flex items-center gap-1.5 rounded-lg border border-border bg-muted/60 px-3 py-1.5 text-xs font-semibold"
              >
                <span>{m.gameName}</span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  (UID {m.uid})
                </span>
                {m.checkedIn ? (
                  <span className="inline-flex items-center text-[10px] font-bold text-secondary">
                    <CheckCircle2 size={12} className="ml-1" />
                  </span>
                ) : isApproved ? (
                  <button
                    onClick={() => handleSelfCheckIn(m.uid)}
                    className="ml-1 text-[10px] font-bold text-primary underline"
                    title="Click to check in UID"
                  >
                    Check In
                  </button>
                ) : null}
              </div>
            ))}
          </div>
          {checkInMsg && (
            <p className="mt-1.5 text-[11px] font-semibold text-secondary">
              {checkInMsg}
            </p>
          )}
        </div>

        {/* Status Callout Box */}
        <div className="flex items-start gap-3 rounded-xl border border-border bg-background p-3.5">
          <div
            className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
              isApproved
                ? "bg-[#e1f0e8] text-[#27634f]"
                : entry.status === "rejected"
                ? "bg-[#f8e1dc] text-[#a43e2d]"
                : "bg-[#fff0c8] text-[#785b13]"
            }`}
          >
            {isApproved ? <BadgeCheck size={18} /> : <Clock3 size={18} />}
          </div>
          <div>
            <b className="text-sm">
              {isApproved
                ? "Slot Confirmed & Approved"
                : entry.status === "pending_review"
                ? "Payment Screenshot Under Review"
                : entry.status === "rejected"
                ? "Payment Needs Attention"
                : "Awaiting eSewa Payment Proof"}
            </b>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {entry.reviewerNote ||
                (isApproved
                  ? "Your team is fully confirmed. Room credentials are shown below."
                  : entry.status === "pending_review"
                  ? "Organizer is verifying your eSewa transaction. Check back shortly."
                  : "Please upload your eSewa payment receipt to confirm your team's slot.")}
            </p>
          </div>
        </div>

        {/* Private Custom Room Details */}
        <section className="rounded-xl border border-border bg-background p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <KeyRound size={15} className="text-primary" />
                <h3 className="text-sm font-bold">Custom Room Credentials</h3>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {isApproved
                  ? "Exclusive room code and password for verified teams."
                  : "Private credentials unlock automatically once your payment is approved."}
              </p>
            </div>
            {isApproved && <BadgeCheck size={18} className="text-secondary" />}
          </div>

          {entry.maps.length > 0 ? (
            <div className="mt-3 divide-y divide-border">
              {entry.maps.map((map) => (
                <div
                  key={map.id}
                  className="grid gap-2 py-3 sm:grid-cols-[1.2fr_1fr] sm:items-center"
                >
                  <div>
                    <p className="text-xs font-bold">
                      Map {map.position}: {map.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {map.startsAt ? when(map.startsAt) : "Match time in lobby"}
                    </p>
                  </div>

                  {isApproved ? (
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="rounded-lg bg-muted/80 px-2.5 py-1.5">
                        <span className="block text-[9px] font-bold uppercase text-muted-foreground">
                          Room ID
                        </span>
                        <b className="font-mono text-xs">
                          {map.roomCode || "Not posted yet"}
                        </b>
                      </div>
                      <div className="rounded-lg bg-muted/80 px-2.5 py-1.5">
                        <span className="block text-[9px] font-bold uppercase text-muted-foreground">
                          Password
                        </span>
                        <b className="font-mono text-xs">
                          {map.roomPassword || "Not posted yet"}
                        </b>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                      <Shield size={13} /> Room access locked
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-xs text-muted-foreground">
              Organizer has not posted the map schedule yet.
            </p>
          )}
        </section>

        {/* Upload Payment Screenshot if not yet approved */}
        {!isApproved && (
          <div className="mt-2 rounded-xl border border-dashed border-border bg-background p-4">
            <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 text-xs font-bold text-foreground hover:text-primary transition">
              <FileImage size={17} className="text-primary" />
              {file
                ? file.name
                : entry.paymentProofPath
                ? "Replace payment receipt screenshot"
                : "Upload eSewa payment receipt"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const sel = e.target.files?.[0];
                  if (sel) {
                    setFile(sel);
                    setUploadError("");
                  }
                }}
              />
            </label>
            <p className="mt-1 text-center text-[10px] text-muted-foreground">
              JPEG, PNG, WebP · max 10 MB · uploaded privately to Supabase
            </p>

            {file && (
              <Button
                disabled={uploading}
                onClick={handleUploadProof}
                className="mt-3 w-full rounded-xl bg-primary text-xs font-bold text-white hover:brightness-95"
              >
                <Upload size={14} />
                {uploading ? "Uploading screenshot…" : "Submit Payment Proof"}
              </Button>
            )}

            {uploadSuccess && (
              <p className="mt-2 text-xs font-semibold text-secondary text-center">
                {uploadSuccess}
              </p>
            )}
            {uploadError && (
              <p className="mt-2 text-xs font-semibold text-destructive text-center">
                {uploadError}
              </p>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

