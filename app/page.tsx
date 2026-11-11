"use client";

import Link from "next/link";
import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CircleAlert,
  Gamepad2,
  RefreshCw,
  Shield,
} from "lucide-react";
import { StatusPill } from "@/components/status-pill";
import { money, when } from "@/lib/utils";

type TournamentSummary = {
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
  registeredTeams: number;
  approvedTeams: number;
  paymentQrAvailable: boolean;
};

export default function HomePage() {
  const [mode, setMode] = useState<"all" | "BR" | "CS">("all");

  const {
    data: tournaments = [],
    isLoading,
    error,
    refetch,
  } = useQuery<TournamentSummary[]>({
    queryKey: ["tournaments", mode],
    queryFn: async () => {
      const url =
        mode === "all" ? "/api/tournaments" : `/api/tournaments?mode=${mode}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to load tournaments");
      return res.json();
    },
  });

  return (
    <main className="page-enter mx-auto max-w-7xl px-4 pb-12 pt-7 sm:px-7 sm:pt-10">
      {/* Hero Section */}
      <section className="relative mb-14 overflow-hidden rounded-[28px] bg-[#202938] px-6 py-9 text-[#fff9ed] sm:min-h-[350px] sm:px-12 sm:py-12 shadow-xl">
        <div
          className="absolute inset-0 opacity-50"
          style={{
            backgroundImage:
              "radial-gradient(ellipse at 76% 40%, rgba(230,91,60,.28), transparent 35%), radial-gradient(ellipse at 93% 100%, rgba(245,199,90,.16), transparent 30%)",
          }}
        />
        <div className="absolute -right-20 -top-28 hidden h-[430px] w-[430px] rounded-full border border-white/10 sm:block" />
        <div className="absolute right-[-54px] top-[-62px] hidden h-[300px] w-[300px] rounded-full border border-white/10 sm:block" />

        <div className="relative max-w-[620px]">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-[10px] font-bold tracking-[.15em] text-[#f5ca69]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#86c6a0]" /> KESHUWITHSTORY COMMUNITY
          </div>

          <h1 className="font-display text-[42px] font-bold leading-[.98] tracking-[-.045em] sm:text-[62px]">
            Drop in.
            <br />
            <span className="text-[#f2c45d]">Play for real.</span>
          </h1>

          <p className="mt-5 max-w-md text-sm leading-6 text-white/70 sm:text-base">
            Your next Free Fire lobby is closer than you think. Join local BR and Clash Squad tournaments with verified players across Nepal.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-4">
            <a
              href="#events"
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white shadow-lg transition hover:-translate-y-0.5 hover:brightness-95"
            >
              Browse tournaments <ArrowRight size={16} />
            </a>
            <div className="flex items-center gap-2 text-xs font-semibold text-white/65">
              <Shield size={15} /> Fair play, community run
            </div>
          </div>
        </div>

        <div className="relative mt-9 grid max-w-lg grid-cols-3 border-t border-white/15 pt-5 sm:absolute sm:bottom-9 sm:right-10 sm:mt-0 sm:w-[340px] sm:border-l sm:border-t-0 sm:pl-7 sm:pt-0">
          <div>
            <p className="font-display text-xl font-bold">NPR</p>
            <span className="text-[10px] text-white/55">local eSewa entry</span>
          </div>
          <div>
            <p className="font-display text-xl font-bold">BR + CS</p>
            <span className="text-[10px] text-white/55">custom modes</span>
          </div>
          <div>
            <p className="font-display text-xl font-bold">Nepal</p>
            <span className="text-[10px] text-white/55">built for our scene</span>
          </div>
        </div>
      </section>

      {/* Tournament Feed Section */}
      <section id="events" className="scroll-mt-28">
        <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-[.22em] text-primary">
              The upcoming lobby
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Find your next match
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Pick your mode, bring your squad, and claim your custom room slot.
            </p>
          </div>

          {/* Mode Filter Buttons */}
          <div className="flex self-start rounded-xl border border-border bg-card p-1 shadow-sm">
            {(["all", "BR", "CS"] as const).map((v) => (
              <button
                key={v}
                onClick={() => setMode(v)}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                  mode === v
                    ? "bg-[#202938] text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {v === "all" ? "All events" : v === "BR" ? "Battle Royale" : "Clash Squad"}
              </button>
            ))}
          </div>
        </div>

        {/* Loading / Error / Data */}
        {isLoading && (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-80 rounded-[22px]" />
            ))}
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-[#e4b5a9] bg-[#fff4f0] p-6 text-[#8a3828]">
            <div className="flex items-start gap-3">
              <CircleAlert className="mt-0.5 shrink-0" />
              <div>
                <b>We couldn't load the tournament feed</b>
                <p className="mt-1 text-sm">{(error as Error).message}</p>
                <button
                  onClick={() => refetch()}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#e4b5a9] px-3 py-1.5 text-xs font-bold"
                >
                  <RefreshCw size={13} /> Try again
                </button>
              </div>
            </div>
          </div>
        )}

        {!isLoading && !error && tournaments.length > 0 && (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {tournaments.map((t) => {
              const filled = Math.min(
                t.registeredTeams / Math.max(t.maxTeams, 1),
                1
              );
              return (
                <article
                  key={t.id}
                  className="group overflow-hidden rounded-[22px] border border-border bg-card transition duration-300 hover:-translate-y-1 hover:shadow-xl flex flex-col justify-between"
                >
                  <div className="relative min-h-40 overflow-hidden bg-[#202938] px-5 py-5 text-[#fff9ec] sm:px-6">
                    <div className="absolute -right-8 -top-12 h-48 w-48 rounded-full border border-white/10" />
                    <div className="relative flex items-start justify-between gap-4">
                      <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-[10px] font-bold tracking-widest">
                        {t.mode === "BR" ? "BATTLE ROYALE" : "CLASH SQUAD"}
                      </span>
                      <StatusPill status={t.status} />
                    </div>

                    <h3 className="relative mt-5 max-w-[85%] font-display text-2xl font-bold leading-tight">
                      {t.title}
                    </h3>
                    <p className="relative mt-1 text-sm text-white/65">
                      {t.teamSize === 1
                        ? "Solo Queue"
                        : t.teamSize === 2
                        ? "Duo Battle"
                        : "4-Player Squad"}{" "}
                      · {t.mapCount || 1} {t.mapCount === 1 ? "Map" : "Maps"}
                    </p>
                    <Gamepad2
                      className="absolute bottom-4 right-5 text-[#f5c75a] opacity-80"
                      size={36}
                      strokeWidth={1.5}
                    />
                  </div>

                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between">
                    <p className="line-clamp-2 min-h-10 text-sm leading-5 text-muted-foreground">
                      {t.description || "Gather your squad and take your place in the custom room."}
                    </p>

                    <div className="mt-5 grid grid-cols-2 gap-4 border-b border-border pb-5">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                          Entry Fee
                        </span>
                        <p className="mt-1 font-display text-xl font-bold">
                          {money(t.entryFeeNpr)}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                          Match Starts
                        </span>
                        <p className="mt-1 text-sm font-bold">
                          {when(t.startsAt, { dateStyle: "medium" })}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 pt-1">
                      <div className="min-w-0 flex-1">
                        <div className="mb-1.5 flex justify-between text-[11px] text-muted-foreground">
                          <span>
                            {t.registeredTeams} of {t.maxTeams} slots
                          </span>
                          <span>{Math.round(filled * 100)}%</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-secondary transition-all"
                            style={{ width: `${filled * 100}%` }}
                          />
                        </div>
                      </div>

                      <Link
                        href={`/tournaments/${t.id}`}
                        className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold text-white transition hover:brightness-95"
                      >
                        View lobby <ArrowRight size={14} />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {!isLoading && !error && tournaments.length === 0 && (
          <div className="rounded-[22px] border border-dashed border-border bg-card/70 px-6 py-14 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-muted text-secondary">
              <Gamepad2 />
            </div>
            <h3 className="mt-4 font-display text-xl font-bold">
              No events in this lobby
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
              There are no {mode === "all" ? "" : `${mode} `}tournaments available right now. Check back soon for the next drop!
            </p>
            {mode !== "all" && (
              <button
                onClick={() => setMode("all")}
                className="mt-5 rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold"
              >
                Show all events
              </button>
            )}
          </div>
        )}
      </section>

      {/* 3-Step Guide Section */}
      <section className="mt-16 grid gap-4 rounded-[24px] border border-border bg-[#e9e5d9] p-6 sm:grid-cols-3 sm:p-8">
        <div className="sm:col-span-1">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-secondary">
            How to get in
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold">
            Three steps.
            <br />
            Then game on.
          </h2>
        </div>

        {[
          [
            "01",
            "Pick an event",
            "Choose Battle Royale or Clash Squad and review the map schedule.",
          ],
          [
            "02",
            "Register your squad",
            "Submit your in-game names and Free Fire UIDs for room verification.",
          ],
          [
            "03",
            "Pay with eSewa",
            "Scan the official QR, upload screenshot, and unlock private room access.",
          ],
        ].map(([n, title, copy]) => (
          <div
            key={n}
            className="border-t border-[#cec8b9] pt-4 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0"
          >
            <span className="font-mono text-xs font-bold text-primary">{n}</span>
            <h3 className="mt-2 font-display text-lg font-bold">{title}</h3>
            <p className="mt-1 text-sm leading-5 text-muted-foreground">{copy}</p>
          </div>
        ))}
      </section>
    </main>
  );
}

