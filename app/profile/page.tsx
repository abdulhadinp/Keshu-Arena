"use client";

import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  Plus,
  Save,
  Shield,
  Trash2,
  User,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";

type PlayerProfile = {
  userId: string;
  gameName: string;
  uid: string;
  phone?: string | null;
  whatsapp?: string | null;
  stats?: {
    kd?: number;
    headshots?: number;
    tier?: string;
    matches?: number;
    wins?: number;
  } | null;
};

type PlayerTeam = {
  id: number;
  userId: string;
  name: string;
  members: Array<{ gameName: string; uid: string }>;
  createdAt: string;
  updatedAt: string;
};

export default function ProfilePage() {
  const { user, openAuthModal } = useAuth();
  const queryClient = useQueryClient();

  const [gameName, setGameName] = useState("");
  const [uid, setUid] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [kd, setKd] = useState("");
  const [headshots, setHeadshots] = useState("");
  const [tier, setTier] = useState("Heroic");
  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");

  // New team state
  const [newTeamOpen, setNewTeamOpen] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [teamSize, setTeamSize] = useState<2 | 4>(4);
  const [teamMembers, setTeamMembers] = useState<
    Array<{ gameName: string; uid: string }>
  >([
    { gameName: "", uid: "" },
    { gameName: "", uid: "" },
    { gameName: "", uid: "" },
    { gameName: "", uid: "" },
  ]);
  const [teamErr, setTeamErr] = useState("");

  // Fetch Profile
  const { data: profileData, isLoading: profileLoading } = useQuery<{
    profile: PlayerProfile | null;
    email: string;
  }>({
    queryKey: ["player-profile"],
    queryFn: async () => {
      const res = await fetch("/api/player-profile");
      if (!res.ok) throw new Error("Failed to load profile");
      return res.json();
    },
    enabled: !!user,
  });

  // Fetch Teams
  const { data: teams = [], isLoading: teamsLoading } = useQuery<PlayerTeam[]>({
    queryKey: ["player-teams"],
    queryFn: async () => {
      const res = await fetch("/api/player-teams");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user,
  });

  useEffect(() => {
    if (profileData?.profile) {
      const p = profileData.profile;
      setGameName(p.gameName || "");
      setUid(p.uid || "");
      setPhone(p.phone || "");
      setWhatsapp(p.whatsapp || "");
      if (p.stats) {
        setKd(p.stats.kd !== undefined ? String(p.stats.kd) : "");
        setHeadshots(
          p.stats.headshots !== undefined ? String(p.stats.headshots) : ""
        );
        setTier(p.stats.tier || "Heroic");
      }
    }
  }, [profileData]);

  useEffect(() => {
    setTeamMembers(
      Array.from({ length: teamSize }, () => ({ gameName: "", uid: "" }))
    );
  }, [teamSize]);

  // Profile Save Mutation
  const saveProfileMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await fetch("/api/player-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save profile");
      return data;
    },
    onSuccess: () => {
      setProfileMsg("Profile updated successfully!");
      setProfileErr("");
      queryClient.invalidateQueries({ queryKey: ["player-profile"] });
      setTimeout(() => setProfileMsg(""), 3500);
    },
    onError: (err: Error) => {
      setProfileErr(err.message);
      setProfileMsg("");
    },
  });

  // Create Team Mutation
  const createTeamMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await fetch("/api/player-teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create team");
      return data;
    },
    onSuccess: () => {
      setNewTeamOpen(false);
      setTeamName("");
      setTeamErr("");
      queryClient.invalidateQueries({ queryKey: ["player-teams"] });
    },
    onError: (err: Error) => {
      setTeamErr(err.message);
    },
  });

  // Delete Team Mutation
  const deleteTeamMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/player-teams/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete team");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["player-teams"] });
    },
  });

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg("");
    setProfileErr("");

    saveProfileMutation.mutate({
      gameName: gameName.trim(),
      uid: uid.trim(),
      phone: phone.trim() || null,
      whatsapp: whatsapp.trim() || null,
      stats: {
        kd: kd ? parseFloat(kd) : undefined,
        headshots: headshots ? parseFloat(headshots) : undefined,
        tier,
      },
    });
  };

  const handleCreateTeam = (e: React.FormEvent) => {
    e.preventDefault();
    setTeamErr("");
    createTeamMutation.mutate({
      name: teamName.trim(),
      members: teamMembers.map((m) => ({
        gameName: m.gameName.trim(),
        uid: m.uid.trim(),
      })),
    });
  };

  if (!user) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="rounded-[22px] border border-border bg-card p-8">
          <Shield className="mx-auto text-primary" size={32} />
          <h2 className="mt-3 font-display text-2xl font-bold">
            Sign In for Player Profile
          </h2>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            Save your Free Fire UID, phone number, and setup custom Duo / Squad rosters for quick tournament registrations.
          </p>
          <Button
            onClick={openAuthModal}
            className="mt-5 w-full rounded-xl bg-primary text-white"
          >
            Sign In Now
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="page-enter mx-auto max-w-7xl px-4 pb-14 pt-7 sm:px-7">
      <div className="mb-8">
        <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-[.22em] text-primary">
          Free Fire Player Identity
        </p>
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
          Profile & Squad Management
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Maintain your verified UID, contact info for tournament organizers, and reusable rosters.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr]">
        {/* Left: Player Profile Details */}
        <section className="rounded-[22px] border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center gap-2 border-b border-border pb-4">
            <User size={18} className="text-primary" />
            <h2 className="font-display text-xl font-bold">
              In-Game Identity & Contact
            </h2>
          </div>

          <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-foreground">
                Account Email
              </label>
              <input
                disabled
                value={user.email}
                className="min-h-11 w-full rounded-xl border border-input bg-muted/60 px-3.5 py-2 text-xs font-medium text-muted-foreground"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-foreground">
                  Free Fire Name (IGN) *
                </label>
                <input
                  required
                  maxLength={60}
                  value={gameName}
                  onChange={(e) => setGameName(e.target.value)}
                  placeholder="e.g. Keshu_OP"
                  className="min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm font-medium outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-foreground">
                  Free Fire Player UID *
                </label>
                <input
                  required
                  maxLength={30}
                  value={uid}
                  onChange={(e) => setUid(e.target.value)}
                  placeholder="e.g. 2948201948"
                  className="min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm font-medium outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-foreground">
                  Phone Number
                </label>
                <input
                  type="tel"
                  maxLength={20}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="98XXXXXXXX"
                  className="min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm font-medium outline-none focus:border-primary"
                />
                <span className="mt-1 block text-[10px] text-muted-foreground">
                  For organizer calls before matches
                </span>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-foreground">
                  WhatsApp Number
                </label>
                <input
                  type="tel"
                  maxLength={20}
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="98XXXXXXXX"
                  className="min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm font-medium outline-none focus:border-primary"
                />
                <span className="mt-1 block text-[10px] text-muted-foreground">
                  For quick lobby updates & notifications
                </span>
              </div>
            </div>

            {/* In-game stats */}
            <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-3">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                In-Game Statistics (Optional)
              </span>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-muted-foreground">
                    K/D Ratio
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="50"
                    value={kd}
                    onChange={(e) => setKd(e.target.value)}
                    placeholder="3.5"
                    className="min-h-9 w-full rounded-lg border border-input bg-background px-2.5 py-1 text-xs font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-muted-foreground">
                    Headshot %
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    max="100"
                    value={headshots}
                    onChange={(e) => setHeadshots(e.target.value)}
                    placeholder="45"
                    className="min-h-9 w-full rounded-lg border border-input bg-background px-2.5 py-1 text-xs font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-muted-foreground">
                    Rank Tier
                  </label>
                  <select
                    value={tier}
                    onChange={(e) => setTier(e.target.value)}
                    className="min-h-9 w-full rounded-lg border border-input bg-background px-2 py-1 text-xs font-medium"
                  >
                    <option value="Bronze">Bronze</option>
                    <option value="Silver">Silver</option>
                    <option value="Gold">Gold</option>
                    <option value="Platinum">Platinum</option>
                    <option value="Diamond">Diamond</option>
                    <option value="Heroic">Heroic</option>
                    <option value="Master">Master</option>
                    <option value="Grandmaster">Grandmaster</option>
                  </select>
                </div>
              </div>
            </div>

            {profileMsg && (
              <p className="rounded-xl bg-[#e1f0e8] p-3 text-xs font-bold text-[#27634f]">
                {profileMsg}
              </p>
            )}
            {profileErr && (
              <p className="rounded-xl bg-[#fff0ec] p-3 text-xs font-bold text-[#9e3a2a]">
                {profileErr}
              </p>
            )}

            <Button
              type="submit"
              disabled={saveProfileMutation.isPending}
              className="w-full rounded-xl bg-primary text-white hover:brightness-95"
            >
              <Save size={15} />
              {saveProfileMutation.isPending ? "Saving Profile…" : "Save Profile"}
            </Button>
          </form>
        </section>

        {/* Right: Saved Teams Manager */}
        <section className="rounded-[22px] border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-border pb-4">
            <div className="flex items-center gap-2">
              <Users size={18} className="text-secondary" />
              <h2 className="font-display text-xl font-bold">Saved Squads</h2>
            </div>
            <Button
              onClick={() => setNewTeamOpen(true)}
              className="h-8 rounded-lg bg-secondary px-3 text-xs font-bold text-white hover:brightness-95"
            >
              <Plus size={13} /> Add Squad
            </Button>
          </div>

          <p className="mt-3 text-xs text-muted-foreground leading-5">
            Save your regular duo and 4-player squad rosters so you can register for tournaments with a single click.
          </p>

          {/* Teams list */}
          <div className="mt-5 space-y-4">
            {teams.length > 0 ? (
              teams.map((team) => (
                <div
                  key={team.id}
                  className="rounded-xl border border-border bg-background p-4"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <b className="text-sm font-bold">{team.name}</b>
                      <span className="ml-2 font-mono text-[10px] text-muted-foreground">
                        ({team.members.length}-player roster)
                      </span>
                    </div>
                    <button
                      onClick={() => deleteTeamMutation.mutate(team.id)}
                      className="rounded p-1 text-muted-foreground hover:text-destructive"
                      title="Delete team"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {team.members.map((m, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg bg-muted/60 px-2.5 py-1.5 text-xs"
                      >
                        <span className="font-semibold">{m.gameName}</span>
                        <span className="ml-1 font-mono text-[10px] text-muted-foreground">
                          UID: {m.uid}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-xl bg-muted/50 p-6 text-center text-xs text-muted-foreground">
                No saved teams yet. Click "Add Squad" above to create your roster.
              </div>
            )}
          </div>

          {/* New Team Modal */}
          {newTeamOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#15202c]/70 p-4 backdrop-blur-sm">
              <div className="w-full max-w-lg rounded-[22px] border border-border bg-background p-6 shadow-2xl">
                <h3 className="font-display text-xl font-bold">
                  Save a New Squad
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Create a reusable roster for Free Fire tournaments.
                </p>

                <form onSubmit={handleCreateTeam} className="mt-4 space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-foreground">
                      Team Name
                    </label>
                    <input
                      required
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder="e.g. Kathmandu Elites"
                      className="min-h-10 w-full rounded-xl border border-input bg-card px-3 py-1.5 text-xs font-medium"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-foreground">
                      Squad Size
                    </label>
                    <select
                      value={teamSize}
                      onChange={(e) => setTeamSize(Number(e.target.value) as 2 | 4)}
                      className="min-h-10 w-full rounded-xl border border-input bg-card px-3 py-1.5 text-xs font-medium"
                    >
                      <option value={2}>Duo (2 players)</option>
                      <option value={4}>Squad (4 players)</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    {teamMembers.map((m, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-2 gap-2 rounded-lg border border-border p-2 bg-card"
                      >
                        <input
                          required
                          value={m.gameName}
                          onChange={(e) =>
                            setTeamMembers((prev) =>
                              prev.map((item, j) =>
                                j === idx
                                  ? { ...item, gameName: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder={`Player ${idx + 1} Name`}
                          className="rounded border border-input bg-background px-2.5 py-1 text-xs"
                        />
                        <input
                          required
                          value={m.uid}
                          onChange={(e) =>
                            setTeamMembers((prev) =>
                              prev.map((item, j) =>
                                j === idx ? { ...item, uid: e.target.value } : item
                              )
                            )
                          }
                          placeholder="Player UID"
                          className="rounded border border-input bg-background px-2.5 py-1 text-xs"
                        />
                      </div>
                    ))}
                  </div>

                  {teamErr && (
                    <p className="rounded-lg bg-[#fff0ec] p-2 text-xs text-[#9e3a2a]">
                      {teamErr}
                    </p>
                  )}

                  <div className="flex gap-2 pt-2">
                    <Button
                      type="button"
                      variant="secondary"
                      className="flex-1 rounded-xl"
                      onClick={() => setNewTeamOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={createTeamMutation.isPending}
                      className="flex-1 rounded-xl bg-secondary text-white hover:brightness-95"
                    >
                      {createTeamMutation.isPending ? "Saving…" : "Save Squad"}
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

