"use client";

import Link from "next/link";
import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  Coins,
  FileImage,
  Gamepad2,
  KeyRound,
  LayoutDashboard,
  Map,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trophy,
  Upload,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { money, when } from "@/lib/utils";

type AdminOverview = {
  totalTournaments: number;
  openTournaments: number;
  pendingPayments: number;
  approvedTeams: number;
  recentRegistrations: any[];
};

export default function AdminDashboardPage() {
  const { user, isAdmin, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<
    "overview" | "tournaments" | "payments" | "checkin" | "scores"
  >("overview");

  // Overview Query
  const { data: overview, isLoading: overviewLoading } = useQuery<AdminOverview>({
    queryKey: ["admin-overview"],
    queryFn: async () => {
      const res = await fetch("/api/admin/overview");
      if (!res.ok) throw new Error("Failed to load overview");
      return res.json();
    },
    enabled: isAdmin,
  });

  // Tournaments Query
  const { data: tournaments = [], refetch: refetchTournaments } = useQuery<any[]>({
    queryKey: ["admin-tournaments"],
    queryFn: async () => {
      const res = await fetch("/api/tournaments");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: isAdmin,
  });

  // Registrations for Review
  const [reviewStatus, setReviewStatus] = useState<
    "pending_review" | "awaiting_payment" | "approved" | "rejected"
  >("pending_review");

  const { data: registrations = [], refetch: refetchRegistrations } = useQuery<
    any[]
  >({
    queryKey: ["admin-registrations", reviewStatus],
    queryFn: async () => {
      const res = await fetch(`/api/admin/registrations?status=${reviewStatus}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: isAdmin,
  });

  // Selected tournament for details / map room updates / check-in / score entry
  const [selectedTournamentId, setSelectedTournamentId] = useState<number | null>(
    null
  );

  const { data: selectedTournament, refetch: refetchSelected } = useQuery({
    queryKey: ["admin-tournament-detail", selectedTournamentId],
    queryFn: async () => {
      if (!selectedTournamentId) return null;
      const res = await fetch(`/api/tournaments/${selectedTournamentId}`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!selectedTournamentId && isAdmin,
  });

  // Create Tournament Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [mode, setMode] = useState<"BR" | "CS">("BR");
  const [teamSize, setTeamSize] = useState<1 | 2 | 4>(4);
  const [entryFeeNpr, setEntryFeeNpr] = useState("150");
  const [maxTeams, setMaxTeams] = useState("12");
  const [startsAt, setStartsAt] = useState("");
  const [mapNames, setMapNames] = useState("Bermuda, Purgatory, Alpine");
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [createErr, setCreateErr] = useState("");
  const [createLoading, setCreateLoading] = useState(false);

  // Map Room Credentials State
  const [mapDrafts, setMapDrafts] = useState<
    Record<number, { roomCode: string; roomPassword: string }>
  >({});
  const [mapMsg, setMapMsg] = useState("");

  // UID Verification State
  const [checkInUid, setCheckInUid] = useState("");
  const [checkInResult, setCheckInResult] = useState<any>(null);
  const [checkInErr, setCheckInErr] = useState("");

  // Score Entry State
  const [scoreMapId, setScoreMapId] = useState<number | null>(null);
  const [teamScores, setTeamScores] = useState<
    Record<number, { placement: number; kills: number }>
  >({});
  const [scoreMsg, setScoreMsg] = useState("");

  // Review Registration Notes State
  const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});
  const [slotAssignments, setSlotAssignments] = useState<Record<number, string>>(
    {}
  );

  // Check-ins list for selected tournament
  const { data: checkInRoster = [], refetch: refetchCheckIns } = useQuery<any[]>({
    queryKey: ["admin-checkins", selectedTournamentId],
    queryFn: async () => {
      if (!selectedTournamentId) return [];
      const res = await fetch(
        `/api/admin/tournaments/${selectedTournamentId}/check-ins`
      );
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedTournamentId && isAdmin,
  });

  // Auto-select first tournament when available
  React.useEffect(() => {
    if (!selectedTournamentId && tournaments.length > 0) {
      setSelectedTournamentId(tournaments[0].id);
    }
  }, [tournaments, selectedTournamentId]);

  if (authLoading) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-16 sm:px-7">
        <div className="skeleton h-56 rounded-2xl" />
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="rounded-[22px] border border-[#e4b5a9] bg-[#fff4f0] p-8">
          <ShieldAlert className="mx-auto text-[#b9382d]" size={36} />
          <h2 className="mt-3 font-display text-2xl font-bold text-[#753425]">
            Administrator Access Required
          </h2>
          <p className="mt-2 text-xs leading-5 text-[#895447]">
            This section is restricted to tournament organizers. Please sign in with the configured administrator email ({process.env.NEXT_PUBLIC_ADMIN_EMAIL || "ADMIN_EMAIL"}).
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white shadow-sm"
          >
            Return to public events
          </Link>
        </div>
      </main>
    );
  }

  // Create Tournament Handler
  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErr("");
    setCreateLoading(true);

    try {
      let paymentQrPath: string | null = null;

      // 1. Upload QR code if provided
      if (qrFile) {
        const formData = new FormData();
        formData.append("file", qrFile);
        formData.append("purpose", "payment_qr");

        const uploadRes = await fetch("/api/storage/upload", {
          method: "POST",
          body: formData,
        });

        const uploadData = await uploadRes.json();
        if (!uploadRes.ok) {
          throw new Error(uploadData.error || "Failed to upload payment QR");
        }
        paymentQrPath = uploadData.objectPath;
      }

      // 2. Create Tournament
      const res = await fetch("/api/tournaments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          mode,
          teamSize,
          entryFeeNpr: parseFloat(entryFeeNpr) || 0,
          maxTeams: parseInt(maxTeams, 10) || 12,
          startsAt: startsAt ? new Date(startsAt).toISOString() : new Date().toISOString(),
          status: "open",
          mapNames: mapNames.split(",").map((s) => s.trim()).filter(Boolean),
          killPointValue: 1,
          placementPoints: [12, 9, 8, 7, 6, 5, 4, 3, 2, 1],
          paymentQrPath,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create tournament");
      }

      setCreateModalOpen(false);
      refetchTournaments();
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    } catch (err: any) {
      setCreateErr(err.message);
    } finally {
      setCreateLoading(false);
    }
  };

  // Save Room Credentials Handler
  const handleSaveMapRoom = async (mapId: number) => {
    const draft = mapDrafts[mapId];
    if (!draft || !selectedTournamentId) return;

    try {
      const res = await fetch(
        `/api/admin/tournaments/${selectedTournamentId}/maps/${mapId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            roomCode: draft.roomCode.trim() || null,
            roomPassword: draft.roomPassword.trim() || null,
          }),
        }
      );

      if (!res.ok) throw new Error("Failed to save room details");
      setMapMsg(`Map credentials updated! Approved teams can now see this room ID & pass.`);
      refetchSelected();
      setTimeout(() => setMapMsg(""), 3500);
    } catch (err: any) {
      setMapMsg(`Error: ${err.message}`);
    }
  };

  // Verify UID Rapid Check-in Handler
  const handleCheckInUid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInUid.trim() || !selectedTournamentId) return;
    setCheckInErr("");
    setCheckInResult(null);

    try {
      const res = await fetch(
        `/api/admin/tournaments/${selectedTournamentId}/check-ins`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ uid: checkInUid.trim() }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Check-in failed");

      setCheckInResult(data);
      setCheckInUid("");
      refetchCheckIns();
    } catch (err: any) {
      setCheckInErr(err.message);
    }
  };

  // Review Registration Handler (Approve / Return)
  const handleReviewRegistration = async (
    regId: number,
    decision: "approved" | "rejected"
  ) => {
    try {
      const res = await fetch(`/api/admin/registrations/${regId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: decision,
          note: reviewNotes[regId] || null,
          slotNumber: slotAssignments[regId]
            ? parseInt(slotAssignments[regId], 10)
            : undefined,
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Review action failed");
      }

      refetchRegistrations();
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    } catch (err: any) {
      alert(`Action failed: ${err.message}`);
    }
  };

  // Save Map Scores Handler
  const handleSaveScores = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTournamentId || !scoreMapId) return;

    try {
      const payload = Object.entries(teamScores)
        .filter(([, v]) => v.placement > 0)
        .map(([regId, v]) => ({
          registrationId: Number(regId),
          placement: Number(v.placement),
          kills: Number(v.kills || 0),
        }));

      const res = await fetch(
        `/api/admin/tournaments/${selectedTournamentId}/maps/${scoreMapId}/results`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ results: payload }),
        }
      );

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save results");

      setScoreMsg(`Results successfully saved for ${payload.length} teams!`);
      refetchSelected();
      setTimeout(() => setScoreMsg(""), 3500);
    } catch (err: any) {
      setScoreMsg(`Error: ${err.message}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#f1efe8]">
      {/* Admin Top Navigation */}
      <div className="border-b border-border bg-[#202938] px-4 py-4 text-white sm:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-white">
              <Activity size={17} />
            </span>
            <div>
              <b className="font-display block text-sm tracking-tight text-white">
                OPERATIONS DESK
              </b>
              <small className="font-mono text-[9px] uppercase tracking-widest text-[#f5ca69]">
                Tournament Control & Room Admin
              </small>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              onClick={() => setCreateModalOpen(true)}
              className="h-9 rounded-xl bg-primary text-xs font-bold text-white shadow-sm hover:brightness-95"
            >
              <Plus size={14} /> New Tournament
            </Button>
            <Link
              href="/"
              className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-bold text-white/70 hover:bg-white/10 hover:text-white"
            >
              Public Site
            </Link>
          </div>
        </div>
      </div>

      {/* Admin Tabs */}
      <div className="border-b border-border bg-card px-4 sm:px-8">
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto py-2">
          {[
            { id: "overview" as const, label: "Overview", icon: LayoutDashboard },
            { id: "tournaments" as const, label: "Tournaments & Rooms", icon: Gamepad2 },
            { id: "payments" as const, label: "Payment Review Queue", icon: Coins },
            { id: "checkin" as const, label: "UID Check-In Tool", icon: Search },
            { id: "scores" as const, label: "Map Score Entry", icon: Trophy },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition whitespace-nowrap ${
                activeTab === id
                  ? "bg-[#202938] text-white shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </div>
      </div>

      <main className="mx-auto max-w-7xl p-4 sm:p-7 sm:py-9">
        {/* TAB 1: OVERVIEW */}
        {activeTab === "overview" && (
          <div className="space-y-7">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                [
                  Gamepad2,
                  "Total Tournaments",
                  overview?.totalTournaments || 0,
                  "all organized lobbies",
                ],
                [
                  Activity,
                  "Open Lobbies",
                  overview?.openTournaments || 0,
                  "accepting squad entries",
                ],
                [
                  Coins,
                  "Pending Receipts",
                  overview?.pendingPayments || 0,
                  "waiting for review",
                ],
                [
                  BadgeCheck,
                  "Approved Teams",
                  overview?.approvedTeams || 0,
                  "ready for custom room",
                ],
              ].map(([Icon, label, val, sub], i) => {
                const Glyph = Icon as typeof Gamepad2;
                return (
                  <div
                    key={i}
                    className="rounded-[20px] border border-border bg-card p-5 shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-muted-foreground">
                        {label as string}
                      </span>
                      <Glyph
                        size={17}
                        className={i === 2 ? "text-primary" : "text-secondary"}
                      />
                    </div>
                    <p className="mt-4 font-display text-4xl font-bold">
                      {val as number}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {sub as string}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Recent Registrations Table */}
            <div className="rounded-[22px] border border-border bg-card p-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <h3 className="font-display text-xl font-bold">
                  Recent Team Registrations
                </h3>
                <button
                  onClick={() => setActiveTab("payments")}
                  className="text-xs font-bold text-primary hover:underline"
                >
                  Go to Review Queue →
                </button>
              </div>

              <div className="mt-4 divide-y divide-border">
                {overview?.recentRegistrations?.length ? (
                  overview.recentRegistrations.map((row: any) => (
                    <div
                      key={row.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <b className="text-sm font-bold">{row.teamName}</b>
                          <StatusPill status={row.status} />
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {row.tournamentTitle} · {row.userEmail}
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="font-mono text-xs font-bold">
                          {money(row.entryFeeNpr)}
                        </span>
                        <Button
                          onClick={() => setActiveTab("payments")}
                          variant="secondary"
                          className="h-8 rounded-lg text-xs"
                        >
                          Review
                        </Button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    No registrations yet.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: TOURNAMENTS & ROOM MANAGEMENT */}
        {activeTab === "tournaments" && (
          <div className="grid gap-7 lg:grid-cols-[1fr_1.1fr]">
            {/* Tournaments List */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold">Tournaments</h3>
                <span className="text-xs text-muted-foreground">
                  Select to update rooms
                </span>
              </div>

              <div className="space-y-3">
                {tournaments.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTournamentId(t.id)}
                    className={`cursor-pointer rounded-2xl border p-4 transition ${
                      selectedTournamentId === t.id
                        ? "border-primary bg-card shadow-md"
                        : "border-border bg-card/70 hover:bg-card"
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <b className="text-base font-bold">{t.title}</b>
                          <StatusPill status={t.status} />
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {t.mode} · {t.teamSize}-player squad ·{" "}
                          {t.registeredTeams}/{t.maxTeams} teams registered
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Starts {when(t.startsAt, { dateStyle: "medium" })} · {money(t.entryFeeNpr)}
                        </p>
                      </div>
                      <ArrowRight size={16} className="text-muted-foreground" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Room ID & Pass Management for Selected Tournament */}
            {selectedTournament && (
              <div className="rounded-[22px] border border-border bg-card p-6 shadow-sm space-y-5">
                <div className="flex items-center justify-between border-b border-border pb-4">
                  <div>
                    <span className="font-mono text-[10px] font-bold uppercase text-primary tracking-widest">
                      Custom Room Desk
                    </span>
                    <h3 className="mt-1 font-display text-xl font-bold">
                      {selectedTournament.title}
                    </h3>
                  </div>
                  <StatusPill status={selectedTournament.status} />
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-start gap-2">
                  <KeyRound size={16} className="shrink-0 mt-0.5 text-amber-600" />
                  <span>
                    <b>Security Notice:</b> Room IDs and Passwords entered here are strictly hidden from the public and are ONLY exposed to approved teams who completed payment.
                  </span>
                </div>

                {mapMsg && (
                  <p className="rounded-xl bg-[#e1f0e8] p-3 text-xs font-bold text-[#27634f]">
                    {mapMsg}
                  </p>
                )}

                <div className="space-y-4">
                  {selectedTournament.maps?.map((map: any, idx: number) => {
                    const draft = mapDrafts[map.id] || {
                      roomCode: map.roomCode || "",
                      roomPassword: map.roomPassword || "",
                    };

                    return (
                      <div
                        key={map.id}
                        className="rounded-xl border border-border bg-background p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <b className="text-sm font-bold">
                            Map {idx + 1}: {map.name}
                          </b>
                          <StatusPill status={map.status} />
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-muted-foreground">
                              Custom Room ID
                            </label>
                            <input
                              value={draft.roomCode}
                              onChange={(e) =>
                                setMapDrafts((prev) => ({
                                  ...prev,
                                  [map.id]: {
                                    ...draft,
                                    roomCode: e.target.value,
                                  },
                                }))
                              }
                              placeholder="e.g. 5829104"
                              className="min-h-10 w-full rounded-xl border border-input bg-card px-3 py-1.5 text-xs font-mono font-bold"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-muted-foreground">
                              Room Password
                            </label>
                            <input
                              value={draft.roomPassword}
                              onChange={(e) =>
                                setMapDrafts((prev) => ({
                                  ...prev,
                                  [map.id]: {
                                    ...draft,
                                    roomPassword: e.target.value,
                                  },
                                }))
                              }
                              placeholder="e.g. 1234"
                              className="min-h-10 w-full rounded-xl border border-input bg-card px-3 py-1.5 text-xs font-mono font-bold"
                            />
                          </div>
                        </div>

                        <Button
                          onClick={() => handleSaveMapRoom(map.id)}
                          className="h-8 rounded-lg bg-secondary px-3 text-xs font-bold text-white hover:brightness-95"
                        >
                          Save Credentials for Map {idx + 1}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PAYMENT REVIEWS */}
        {activeTab === "payments" && (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  "pending_review",
                  "awaiting_payment",
                  "approved",
                  "rejected",
                ] as const
              ).map((s) => (
                <button
                  key={s}
                  onClick={() => setReviewStatus(s)}
                  className={`rounded-full border px-4 py-2 text-xs font-bold transition ${
                    reviewStatus === s
                      ? "border-[#202938] bg-[#202938] text-white"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {s.replaceAll("_", " ")}
                </button>
              ))}
            </div>

            {registrations.length > 0 ? (
              <div className="space-y-4">
                {registrations.map((reg) => (
                  <article
                    key={reg.id}
                    className="grid gap-5 rounded-[22px] border border-border bg-card p-5 lg:grid-cols-[1fr_300px] shadow-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-bold uppercase text-primary">
                          Registration #{reg.id}
                        </span>
                        <StatusPill status={reg.status} />
                      </div>

                      <h4 className="mt-2 font-display text-xl font-bold">
                        {reg.teamName}
                      </h4>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {reg.tournamentTitle} · Fee: {money(reg.entryFeeNpr)} ·{" "}
                        {reg.userEmail}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-2">
                        {reg.members?.map((m: any) => (
                          <span
                            key={m.uid}
                            className="rounded-lg bg-muted px-2.5 py-1 text-xs font-semibold"
                          >
                            {m.gameName} ·{" "}
                            <span className="font-mono text-[10px] text-muted-foreground">
                              UID {m.uid}
                            </span>
                          </span>
                        ))}
                      </div>

                      {/* Slot Assignment & Note */}
                      <div className="mt-4 grid gap-3 sm:grid-cols-[120px_1fr]">
                        <div>
                          <label className="mb-1 block text-[11px] font-bold text-muted-foreground">
                            Assign Slot #
                          </label>
                          <input
                            type="number"
                            min="1"
                            max="100"
                            placeholder={reg.slotNumber ? String(reg.slotNumber) : "e.g. 5"}
                            value={slotAssignments[reg.id] || ""}
                            onChange={(e) =>
                              setSlotAssignments({
                                ...slotAssignments,
                                [reg.id]: e.target.value,
                              })
                            }
                            className="min-h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-bold text-muted-foreground">
                            Reviewer Note for Player
                          </label>
                          <input
                            placeholder="Optional message (e.g. Approved for Slot 4)"
                            value={reviewNotes[reg.id] || ""}
                            onChange={(e) =>
                              setReviewNotes({
                                ...reviewNotes,
                                [reg.id]: e.target.value,
                              })
                            }
                            className="min-h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                          />
                        </div>
                      </div>

                      <div className="mt-4 flex gap-3">
                        <Button
                          onClick={() =>
                            handleReviewRegistration(reg.id, "approved")
                          }
                          disabled={reg.status === "approved" || !reg.paymentProofPath}
                          className="h-9 rounded-xl bg-secondary px-4 text-xs font-bold text-white hover:brightness-95"
                        >
                          <Check size={14} /> Approve Slot
                        </Button>
                        <Button
                          onClick={() =>
                            handleReviewRegistration(reg.id, "rejected")
                          }
                          disabled={reg.status === "approved"}
                          variant="secondary"
                          className="h-9 rounded-xl text-xs font-bold text-destructive"
                        >
                          Reject / Return
                        </Button>
                      </div>
                    </div>

                    {/* Screenshot Preview */}
                    <div className="min-h-48 rounded-xl border border-border bg-muted/40 p-2 flex items-center justify-center text-center">
                      {reg.paymentProofPath ? (
                        <a
                          href={`/api/registrations/${reg.id}/payment-proof`}
                          target="_blank"
                          rel="noreferrer"
                          className="block h-full w-full"
                        >
                          <img
                            src={`/api/registrations/${reg.id}/payment-proof`}
                            alt="Payment receipt proof"
                            className="mx-auto max-h-56 rounded-lg object-contain shadow-sm"
                          />
                          <span className="mt-1 block text-[10px] text-muted-foreground font-bold underline">
                            Click to open full screenshot
                          </span>
                        </a>
                      ) : (
                        <div className="space-y-1 p-4">
                          <FileImage size={24} className="mx-auto text-muted-foreground" />
                          <p className="text-xs font-bold">No Screenshot</p>
                          <p className="text-[10px] text-muted-foreground">
                            Player hasn't submitted payment receipt yet.
                          </p>
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-[22px] border border-dashed border-border bg-card p-12 text-center">
                <CheckCircle2 className="mx-auto text-secondary" size={28} />
                <h4 className="mt-3 font-display text-xl font-bold">
                  No registrations in "{reviewStatus.replaceAll("_", " ")}"
                </h4>
                <p className="mt-1 text-xs text-muted-foreground">
                  Check other tabs or wait for players to register and upload receipts.
                </p>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: RAPID UID CHECK-IN DESK */}
        {activeTab === "checkin" && (
          <div className="space-y-6">
            <div className="rounded-[22px] border border-border bg-card p-6 shadow-sm">
              <div className="flex items-center gap-2 border-b border-border pb-4">
                <Search size={18} className="text-secondary" />
                <h3 className="font-display text-xl font-bold">
                  Rapid UID Check-in Verification
                </h3>
              </div>

              <p className="mt-3 text-xs text-muted-foreground leading-5">
                Type or scan a Free Fire UID to verify if the player belongs to an approved team before match start. Prevents uninvited players from entering custom rooms!
              </p>

              {/* Tournament Selector */}
              <div className="mt-4 flex gap-3">
                <select
                  value={selectedTournamentId || ""}
                  onChange={(e) => setSelectedTournamentId(Number(e.target.value))}
                  className="min-h-11 rounded-xl border border-input bg-background px-3 text-xs font-bold"
                >
                  {tournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} ({t.mode})
                    </option>
                  ))}
                </select>

                <form onSubmit={handleCheckInUid} className="flex-1 flex gap-2">
                  <input
                    required
                    value={checkInUid}
                    onChange={(e) => setCheckInUid(e.target.value)}
                    placeholder="Enter Player Free Fire UID..."
                    className="min-h-11 flex-1 rounded-xl border border-input bg-background px-4 text-xs font-mono font-bold"
                  />
                  <Button
                    type="submit"
                    className="rounded-xl bg-secondary text-xs font-bold text-white hover:brightness-95"
                  >
                    Verify UID
                  </Button>
                </form>
              </div>

              {checkInResult && (
                <div className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-900">
                  <b className="text-sm">
                    {checkInResult.result === "already_checked_in"
                      ? "Already Checked-In"
                      : "Verified & Checked In!"}
                  </b>
                  <p className="mt-1">
                    Player: <b>{checkInResult.gameName}</b> (UID {checkInResult.uid}) · Team:{" "}
                    <b>{checkInResult.teamName}</b>
                  </p>
                </div>
              )}

              {checkInErr && (
                <div className="mt-4 rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-xs text-destructive font-bold">
                  {checkInErr}
                </div>
              )}
            </div>

            {/* Roster Check-in Status Table */}
            <div className="rounded-[22px] border border-border bg-card p-6 shadow-sm">
              <h4 className="font-display text-lg font-bold mb-4">
                Approved Teams Roster Status
              </h4>

              <div className="space-y-3 max-h-96 overflow-y-auto">
                {checkInRoster.map((reg) => (
                  <div
                    key={reg.registrationId}
                    className="rounded-xl border border-border bg-background p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <b className="text-sm font-bold">{reg.teamName}</b>
                      <span className="font-mono text-xs font-bold text-muted-foreground">
                        {reg.checkedInCount}/{reg.members.length} players checked in
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-2">
                      {reg.members.map((m: any) => (
                        <span
                          key={m.uid}
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                            m.checkedIn
                              ? "bg-[#e1f0e8] text-[#27634f]"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {m.gameName} · {m.uid}{" "}
                          {m.checkedIn ? "✓ IN" : "— WAITING"}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: MAP SCORE ENTRY */}
        {activeTab === "scores" && (
          <div className="rounded-[22px] border border-border bg-card p-6 shadow-sm space-y-5">
            <div className="flex items-center gap-2 border-b border-border pb-4">
              <Trophy size={18} className="text-[#c99121]" />
              <h3 className="font-display text-xl font-bold">
                Map Results & Placement Scoring
              </h3>
            </div>

            <p className="mt-1 text-xs text-muted-foreground">
              Enter final finishing placement (1st, 2nd, 3rd) and kill counts for each approved squad. Points and tournament ranks update in real-time.
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-foreground">
                  Tournament
                </label>
                <select
                  value={selectedTournamentId || ""}
                  onChange={(e) => setSelectedTournamentId(Number(e.target.value))}
                  className="min-h-10 w-full rounded-xl border border-input bg-background px-3 text-xs font-bold"
                >
                  {tournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-foreground">
                  Select Map
                </label>
                <select
                  value={scoreMapId || ""}
                  onChange={(e) => setScoreMapId(Number(e.target.value))}
                  className="min-h-10 w-full rounded-xl border border-input bg-background px-3 text-xs font-bold"
                >
                  <option value="">Choose a map to score…</option>
                  {selectedTournament?.maps?.map((m: any) => (
                    <option key={m.id} value={m.id}>
                      Map {m.position}: {m.name} ({m.status})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {scoreMapId && (
              <form onSubmit={handleSaveScores} className="mt-6 space-y-4">
                <div className="mb-2 grid grid-cols-[1.5fr_100px_100px] gap-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  <span>Team Name</span>
                  <span>Placement (Rank)</span>
                  <span>Eliminations (Kills)</span>
                </div>

                <div className="space-y-2">
                  {checkInRoster
                    .filter((r) => r.status === "approved")
                    .map((r) => (
                      <div
                        key={r.registrationId}
                        className="grid grid-cols-[1.5fr_100px_100px] items-center gap-3 rounded-xl border border-border p-2.5 bg-background"
                      >
                        <b className="truncate text-xs font-semibold">
                          {r.teamName}
                        </b>
                        <input
                          type="number"
                          min="1"
                          max="50"
                          placeholder="Place"
                          value={teamScores[r.registrationId]?.placement || ""}
                          onChange={(e) =>
                            setTeamScores({
                              ...teamScores,
                              [r.registrationId]: {
                                placement: Number(e.target.value),
                                kills: teamScores[r.registrationId]?.kills || 0,
                              },
                            })
                          }
                          className="min-h-9 rounded-lg border border-input bg-card px-2.5 text-xs font-bold"
                        />
                        <input
                          type="number"
                          min="0"
                          placeholder="Kills"
                          value={teamScores[r.registrationId]?.kills || ""}
                          onChange={(e) =>
                            setTeamScores({
                              ...teamScores,
                              [r.registrationId]: {
                                placement:
                                  teamScores[r.registrationId]?.placement || 1,
                                kills: Number(e.target.value),
                              },
                            })
                          }
                          className="min-h-9 rounded-lg border border-input bg-card px-2.5 text-xs font-bold"
                        />
                      </div>
                    ))}
                </div>

                {scoreMsg && (
                  <p className="rounded-xl bg-[#e1f0e8] p-3 text-xs font-bold text-[#27634f]">
                    {scoreMsg}
                  </p>
                )}

                <Button
                  type="submit"
                  className="rounded-xl bg-primary text-xs font-bold text-white hover:brightness-95"
                >
                  Save Results & Calculate Standings
                </Button>
              </form>
            )}
          </div>
        )}
      </main>

      {/* Create Tournament Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#15202c]/75 p-4 backdrop-blur-sm">
          <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-[24px] border border-border bg-background p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase text-primary tracking-widest">
                  Tournament Setup
                </p>
                <h3 className="mt-0.5 font-display text-2xl font-bold">
                  Create Free Fire Tournament
                </h3>
              </div>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-lg hover:bg-muted"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateTournament} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-foreground">
                  Event Title
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Keshu Friday Night Bermuda Series"
                  className="min-h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm font-medium"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-foreground">
                  Description
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Rules, match timing, prize pool details..."
                  className="min-h-20 w-full rounded-xl border border-input bg-card p-3 text-sm font-medium"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-foreground">
                    Game Mode
                  </label>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as any)}
                    className="min-h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-bold"
                  >
                    <option value="BR">Battle Royale</option>
                    <option value="CS">Clash Squad</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-foreground">
                    Team Size
                  </label>
                  <select
                    value={teamSize}
                    onChange={(e) => setTeamSize(Number(e.target.value) as any)}
                    className="min-h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-bold"
                  >
                    <option value={1}>Solo Queue</option>
                    <option value={2}>Duo Battle</option>
                    <option value={4}>Squad (4 players)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-foreground">
                    Entry Fee (NPR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={entryFeeNpr}
                    onChange={(e) => setEntryFeeNpr(e.target.value)}
                    className="min-h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-medium"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-foreground">
                    Max Slots (Capacity)
                  </label>
                  <input
                    type="number"
                    min="2"
                    max="100"
                    required
                    value={maxTeams}
                    onChange={(e) => setMaxTeams(e.target.value)}
                    className="min-h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-medium"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-foreground">
                    Starts At
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    className="min-h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-foreground">
                  Maps (Comma Separated)
                </label>
                <input
                  value={mapNames}
                  onChange={(e) => setMapNames(e.target.value)}
                  placeholder="Bermuda, Purgatory, Alpine, Kalahari"
                  className="min-h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-medium"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-foreground">
                  Official eSewa Payment QR Code
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setQrFile(e.target.files?.[0] || null)}
                  className="min-h-10 w-full rounded-xl border border-input bg-card p-2 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-1 file:text-xs file:font-bold"
                />
                <span className="mt-1 block text-[10px] text-muted-foreground">
                  Optional: Upload your eSewa QR screenshot for players to scan.
                </span>
              </div>

              {createErr && (
                <p className="rounded-xl bg-[#fff0ec] p-3 text-xs font-bold text-[#9e3a2a]">
                  {createErr}
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="flex-1 rounded-xl"
                  onClick={() => setCreateModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createLoading}
                  className="flex-1 rounded-xl bg-primary text-white hover:brightness-95"
                >
                  {createLoading ? "Creating Tournament…" : "Launch Tournament"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
