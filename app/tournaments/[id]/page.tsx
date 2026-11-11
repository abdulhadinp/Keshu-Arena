"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  Coins,
  Gamepad2,
  Map,
  Shield,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { money, when } from "@/lib/utils";

type TournamentDetail = {
  id: number;
  title: string;
  description: string;
  mode: "BR" | "CS";
  teamSize: number;
  entryFeeNpr: number;
  maxTeams: number;
  startsAt: string;
  registrationDeadline: string | null;
  status: string;
  mapCount: number;
  mapNames: string[];
  killPointValue: number;
  placementPoints: number[];
  registeredTeams: number;
  approvedTeams: number;
  paymentQrAvailable: boolean;
  maps: Array<{
    id: number;
    position: number;
    name: string;
    startsAt: string | null;
    status: string;
    roomCode?: string | null;
    roomPassword?: string | null;
    hasCredentials?: boolean;
  }>;
};

type LeaderboardRow = {
  rank: number;
  registrationId: number;
  teamName: string;
  slotNumber?: number | null;
  members: Array<{ gameName: string; uid: string; checkedIn: boolean }>;
  totalKills: number;
  totalPlacementPoints: number;
  totalPoints: number;
  mapScores: Array<{
    mapId: number;
    mapName: string;
    placement: number | null;
    kills: number;
    points: number;
  }>;
};

type SavedTeam = {
  id: number;
  name: string;
  members: Array<{ gameName: string; uid: string }>;
};

export default function TournamentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params?.id);
  const { user, openAuthModal } = useAuth();
  const queryClient = useQueryClient();

  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [members, setMembers] = useState<Array<{ gameName: string; uid: string }>>([]);
  const [submitError, setSubmitError] = useState("");

  // Fetch tournament details
  const {
    data: event,
    isLoading,
    error,
    refetch,
  } = useQuery<TournamentDetail>({
    queryKey: ["tournament", id],
    queryFn: async () => {
      const res = await fetch(`/api/tournaments/${id}`);
      if (!res.ok) throw new Error("Tournament not found");
      return res.json();
    },
    enabled: Number.isFinite(id),
  });

  // Fetch live leaderboard
  const { data: leaderboard = [] } = useQuery<LeaderboardRow[]>({
    queryKey: ["tournament-leaderboard", id],
    queryFn: async () => {
      const res = await fetch(`/api/tournaments/${id}/leaderboard`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: Number.isFinite(id),
  });

  // Fetch saved teams if modal opens
  const { data: savedTeams = [] } = useQuery<SavedTeam[]>({
    queryKey: ["player-teams"],
    queryFn: async () => {
      const res = await fetch("/api/player-teams");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: registerModalOpen && !!user,
  });

  // Fetch player profile for auto-filling team lead
  const { data: profileData } = useQuery({
    queryKey: ["player-profile"],
    queryFn: async () => {
      const res = await fetch("/api/player-profile");
      if (!res.ok) return null;
      return res.json();
    },
    enabled: registerModalOpen && !!user,
  });

  // Setup initial members based on team size
  useEffect(() => {
    if (!event) return;
    const initial = Array.from({ length: event.teamSize }, () => ({
      gameName: "",
      uid: "",
    }));

    // Auto-fill team lead from profile if available
    if (profileData?.profile) {
      initial[0] = {
        gameName: profileData.profile.gameName || "",
        uid: profileData.profile.uid || "",
      };
    }

    setMembers(initial);
  }, [event, profileData, registerModalOpen]);

  // Handle registration mutation
  const registerMutation = useMutation({
    mutationFn: async (payload: {
      teamName: string;
      members: Array<{ gameName: string; uid: string }>;
    }) => {
      const res = await fetch(`/api/tournaments/${id}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Registration failed");
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tournament", id] });
      queryClient.invalidateQueries({ queryKey: ["my-tournaments"] });
      setRegisterModalOpen(false);
      router.push("/my-tournaments");
    },
    onError: (err: Error) => {
      setSubmitError(err.message);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    registerMutation.mutate({
      teamName: teamName.trim(),
      members: members.map((m) => ({
        gameName: m.gameName.trim(),
        uid: m.uid.trim(),
      })),
    });
  };

  const loadSavedTeam = (team: SavedTeam) => {
    setTeamName(team.name);
    if (team.members && event) {
      const filled = [...team.members];
      while (filled.length < event.teamSize) {
        filled.push({ gameName: "", uid: "" });
      }
      setMembers(filled.slice(0, event.teamSize));
    }
  };

  if (isLoading) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-7">
        <div className="skeleton h-64 rounded-[26px]" />
        <div className="mt-8 grid gap-7 lg:grid-cols-[1fr_340px]">
          <div className="skeleton h-96 rounded-[22px]" />
          <div className="skeleton h-80 rounded-[22px]" />
        </div>
      </main>
    );
  }

  if (error || !event) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-border bg-card p-10">
          <Gamepad2 className="mx-auto text-secondary" size={32} />
          <h2 className="mt-3 font-display text-2xl font-bold">Event not found</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            This tournament may have concluded or the link is invalid.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white"
          >
            <ArrowLeft size={14} /> Back to tournament feed
          </Link>
        </div>
      </main>
    );
  }

  const isFull = event.registeredTeams >= event.maxTeams;
  const canRegister = event.status === "open" && !isFull;

  return (
    <main className="page-enter mx-auto max-w-7xl px-4 pb-12 pt-7 sm:px-7">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-2 text-xs font-bold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft size={14} /> All tournaments
      </Link>

      {/* Tournament Banner */}
      <div className="relative overflow-hidden rounded-[26px] bg-[#202938] px-6 py-8 text-white sm:px-10 sm:py-10 shadow-xl">
        <div className="absolute -right-10 -top-20 h-64 w-64 rounded-full border border-white/10" />
        <div className="absolute right-10 top-4 h-44 w-44 rounded-full border border-white/10" />

        <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-[10px] font-bold tracking-widest">
                {event.mode === "BR" ? "BATTLE ROYALE" : "CLASH SQUAD"}
              </span>
              <StatusPill status={event.status} />
            </div>

            <h1 className="mt-4 font-display text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
              {event.title}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/70">
              {event.description ||
                "Official Free Fire competitive lobby organized by @KeshuWithStory."}
            </p>
          </div>

          <div className="relative flex flex-wrap gap-2.5">
            <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/50">
                Match Starts
              </p>
              <p className="mt-1 text-sm font-bold">
                {when(event.startsAt, { dateStyle: "medium", timeStyle: "short" })}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/50">
                Team Entry Fee
              </p>
              <p className="mt-1 font-display text-sm font-bold">
                {money(event.entryFeeNpr)}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-7 grid gap-7 lg:grid-cols-[1fr_340px]">
        {/* Main Content Area: Maps and Leaderboard */}
        <div className="space-y-7">
          {/* Maps Section */}
          <section className="rounded-[22px] border border-border bg-card p-5 sm:p-7 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-primary">
                  The run of show
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold">
                  Maps & Scoring Rules
                </h2>
              </div>
              <Map className="text-secondary" />
            </div>

            <div className="mt-5 divide-y divide-border">
              {event.maps.length > 0 ? (
                event.maps.map((m, idx) => (
                  <div key={m.id} className="flex items-center gap-4 py-3.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#e9e5d9] font-mono text-xs font-bold text-secondary">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <div className="flex-1">
                      <h3 className="text-sm font-bold">{m.name}</h3>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {m.startsAt ? when(m.startsAt) : "Match time announced in lobby"}
                      </p>
                    </div>
                    <StatusPill status={m.status} />
                  </div>
                ))
              ) : (
                <p className="py-5 text-xs text-muted-foreground">
                  Map sequence will be announced before match time.
                </p>
              )}
            </div>

            <div className="mt-5 flex flex-wrap gap-4 border-t border-border pt-4 text-xs text-muted-foreground">
              <span>
                <b className="text-foreground">{event.killPointValue}</b> pts per elimination
              </span>
              <span>
                <b className="text-foreground">
                  {event.placementPoints.slice(0, 5).join(" · ")}
                </b>{" "}
                placement pts (top 5)
              </span>
              <span>
                <b className="text-foreground">{event.maxTeams}</b> team slots
              </span>
            </div>
          </section>

          {/* Standings / Leaderboard */}
          <section className="rounded-[22px] border border-border bg-card p-5 sm:p-7 shadow-sm">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-primary">
                  Live standings
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold">
                  Tournament Leaderboard
                </h2>
              </div>
              <Trophy className="text-[#c99121]" />
            </div>

            {leaderboard.length > 0 ? (
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[500px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      <th className="pb-3 pr-2">Rank</th>
                      <th className="pb-3">Team</th>
                      <th className="pb-3 text-right">Kills</th>
                      <th className="pb-3 text-right">Placement</th>
                      <th className="pb-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaderboard.map((row) => (
                      <tr
                        key={row.registrationId}
                        className="border-b border-border/70 last:border-0"
                      >
                        <td className="py-3 pr-2">
                          <span
                            className={`grid h-7 w-7 place-items-center rounded-lg font-mono text-xs font-bold ${
                              row.rank === 1
                                ? "bg-[#f5e7b7] text-[#795c12]"
                                : row.rank === 2
                                ? "bg-[#e5e5e5] text-[#333]"
                                : row.rank === 3
                                ? "bg-[#f2d8c9] text-[#7d3e1b]"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {String(row.rank).padStart(2, "0")}
                          </span>
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            <b>{row.teamName}</b>
                            {row.slotNumber && (
                              <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                                Slot {row.slotNumber}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {row.members.map((m) => m.gameName).join(" · ")}
                          </p>
                        </td>
                        <td className="py-3 text-right font-mono">{row.totalKills}</td>
                        <td className="py-3 text-right font-mono">
                          {row.totalPlacementPoints}
                        </td>
                        <td className="py-3 text-right font-mono font-bold text-primary">
                          {row.totalPoints}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="mt-5 rounded-xl bg-muted/60 px-4 py-8 text-center">
                <Trophy className="mx-auto text-muted-foreground" size={24} />
                <p className="mt-2 text-sm font-bold">No scores entered yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Scores and ranks will update here live as custom maps conclude.
                </p>
              </div>
            )}
          </section>
        </div>

        {/* Aside: Registration Card and Payment QR */}
        <aside className="space-y-5">
          <div className="rounded-[22px] border border-border bg-card p-5 sm:p-6 shadow-sm">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-primary">
              Get in the game
            </p>
            <h3 className="mt-1 font-display text-2xl font-bold">
              {canRegister ? "Claim your slot" : "Registration closed"}
            </h3>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              Register your full squad roster now. Payment proof can be uploaded right after creation.
            </p>

            <div className="my-5 flex items-center justify-between border-y border-border py-3 text-sm">
              <span className="text-muted-foreground">Slots occupied</span>
              <b>
                {event.registeredTeams} / {event.maxTeams} teams
              </b>
            </div>

            {user ? (
              <Button
                onClick={() => setRegisterModalOpen(true)}
                disabled={!canRegister}
                className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-white hover:brightness-95"
              >
                <Users size={16} />
                {canRegister ? "Register Roster" : `Event ${event.status}`}
              </Button>
            ) : (
              <Button
                onClick={openAuthModal}
                className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-white hover:brightness-95"
              >
                Sign in to register <ArrowRight size={15} />
              </Button>
            )}

            <p className="mt-3 text-center text-[10px] leading-4 text-muted-foreground">
              Fair play verified. Room access will be unlocked after payment approval.
            </p>
          </div>

          {/* eSewa Payment Information Card */}
          <div className="rounded-[22px] border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Coins size={17} className="text-primary" />
              <b className="text-sm font-bold">Official eSewa Payment</b>
            </div>

            <p className="mt-2 text-xs text-muted-foreground leading-5">
              Entry fee for this event is{" "}
              <b className="text-foreground">{money(event.entryFeeNpr)}</b>.
              Scan the QR below or send to organizer eSewa after registering:
            </p>

            {event.paymentQrAvailable ? (
              <div className="mt-4 overflow-hidden rounded-xl border border-border bg-white p-3 text-center">
                <img
                  src={`/api/tournaments/${event.id}/payment-qr`}
                  alt="Official eSewa payment QR code"
                  className="mx-auto aspect-square max-h-56 object-contain"
                />
                <span className="mt-2 block font-mono text-[10px] font-bold text-muted-foreground uppercase">
                  Scan to Pay with eSewa
                </span>
              </div>
            ) : (
              <div className="mt-3 rounded-xl bg-muted/60 p-4 text-center text-xs text-muted-foreground">
                Payment details will be provided directly in your entry dashboard.
              </div>
            )}
          </div>

          <div className="rounded-[20px] border border-[#c7d8cd] bg-[#e8f0e8] p-5">
            <div className="flex gap-3">
              <Shield size={18} className="shrink-0 text-secondary" />
              <div>
                <h4 className="text-sm font-bold text-[#264e42]">
                  Community-first play
                </h4>
                <p className="mt-1 text-xs leading-5 text-[#496358]">
                  Payments are reviewed by Keshu’s tournament team. Room ID & password are protected and only shown to approved squads.
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Registration Modal Dialog */}
      {registerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#15202c]/70 p-0 backdrop-blur-sm sm:items-center sm:p-5">
          <div className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-[24px] border border-border bg-background p-5 shadow-2xl sm:rounded-[24px] sm:p-7">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-primary">
                  Team Registration
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold">
                  Lock in your squad
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {event.teamSize === 1
                    ? "Solo Match"
                    : event.teamSize === 2
                    ? "Duo Battle"
                    : "4-Player Squad"}{" "}
                  · {money(event.entryFeeNpr)} total fee
                </p>
              </div>
              <button
                onClick={() => setRegisterModalOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-lg hover:bg-muted"
              >
                <X size={18} />
              </button>
            </div>

            {/* Quick-load from saved teams if available */}
            {savedTeams.length > 0 && (
              <div className="mb-5 rounded-xl border border-border bg-muted/40 p-3">
                <span className="block text-[11px] font-bold text-muted-foreground uppercase">
                  Quick Load Saved Squad
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {savedTeams.map((team) => (
                    <button
                      key={team.id}
                      type="button"
                      onClick={() => loadSavedTeam(team)}
                      className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-semibold hover:border-primary hover:text-primary transition"
                    >
                      {team.name} ({team.members.length} players)
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-foreground">
                  Team / Clan Name
                </label>
                <input
                  required
                  maxLength={80}
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="e.g. Kathmandu Elites"
                  className="min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm font-medium outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </div>

              {members.map((member, i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-border bg-card p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <b className="text-xs font-bold">
                      Player {i + 1} {i === 0 ? "(Team Lead)" : ""}
                    </b>
                    <span className="font-mono text-[9px] text-muted-foreground uppercase">
                      ROSTER
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-muted-foreground">
                        In-Game Name (IGN)
                      </label>
                      <input
                        required
                        maxLength={60}
                        value={member.gameName}
                        onChange={(e) =>
                          setMembers((prev) =>
                            prev.map((p, j) =>
                              j === i ? { ...p, gameName: e.target.value } : p
                            )
                          )
                        }
                        placeholder="Free Fire Display Name"
                        className="min-h-10 w-full rounded-xl border border-input bg-background px-3 py-1.5 text-xs font-medium outline-none focus:border-primary"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-muted-foreground">
                        Player UID
                      </label>
                      <input
                        required
                        maxLength={30}
                        value={member.uid}
                        onChange={(e) =>
                          setMembers((prev) =>
                            prev.map((p, j) =>
                              j === i ? { ...p, uid: e.target.value } : p
                            )
                          )
                        }
                        placeholder="In-game UID numbers"
                        className="min-h-10 w-full rounded-xl border border-input bg-background px-3 py-1.5 text-xs font-medium outline-none focus:border-primary"
                      />
                    </div>
                  </div>
                </div>
              ))}

              {submitError && (
                <p
                  role="alert"
                  className="rounded-xl bg-[#fff0ec] p-3 text-xs text-[#9e3a2a]"
                >
                  {submitError}
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="flex-1 rounded-xl"
                  onClick={() => setRegisterModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={registerMutation.isPending}
                  className="flex-1 rounded-xl bg-primary text-white hover:brightness-95"
                >
                  {registerMutation.isPending
                    ? "Reserving Slot…"
                    : "Create Registration"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

