"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import React, { useState } from "react";
import {
  ArrowRight,
  Crosshair,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  User,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "./auth-provider";

export function Wordmark({
  compact = false,
  href = "/",
  className = "",
}: {
  compact?: boolean;
  href?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      data-testid="link-home"
      className={`flex items-center gap-2.5 ${className}`}
    >
      <span className="grid h-9 w-9 place-items-center rounded-[11px] bg-primary text-white shadow-sm">
        <Crosshair size={21} strokeWidth={2.4} />
      </span>
      {!compact && (
        <span className="leading-tight">
          <b className="font-display block text-[17px] tracking-tight">KESHŪ</b>
          <small className="font-mono text-[9px] font-bold tracking-[.19em] text-muted-foreground">
            TOURNAMENTS
          </small>
        </span>
      )}
    </Link>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const { user, isAdmin, signOut, openAuthModal } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (href: string) => pathname === href;

  return (
    <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-7">
        <Wordmark />

        {/* Desktop Navigation */}
        <nav className="hidden items-center gap-8 md:flex">
          <Link
            href="/"
            className={`text-xs font-bold transition hover:text-foreground ${
              isActive("/") ? "text-primary" : "text-muted-foreground"
            }`}
          >
            Find events
          </Link>

          {user && (
            <>
              <Link
                href="/my-tournaments"
                className={`text-xs font-bold transition hover:text-foreground ${
                  isActive("/my-tournaments")
                    ? "text-primary"
                    : "text-muted-foreground"
                }`}
              >
                My entries
              </Link>
              <Link
                href="/profile"
                className={`text-xs font-bold transition hover:text-foreground ${
                  isActive("/profile")
                    ? "text-primary"
                    : "text-muted-foreground"
                }`}
              >
                Profile & Teams
              </Link>
            </>
          )}

          {isAdmin && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-amber-700 hover:bg-amber-500/20"
            >
              <LayoutDashboard size={13} /> Ops Desk
            </Link>
          )}
        </nav>

        {/* Auth CTA / User Bar */}
        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <div className="flex items-center gap-3">
              <Link
                href="/profile"
                className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-bold hover:bg-muted"
              >
                <div className="grid h-6 w-6 place-items-center rounded-full bg-primary/10 text-primary">
                  <User size={13} />
                </div>
                <span className="max-w-[120px] truncate">
                  {user.user_metadata?.gameName || user.email.split("@")[0]}
                </span>
              </Link>

              <button
                onClick={() => signOut()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-bold text-muted-foreground transition hover:bg-muted hover:text-foreground"
                title="Sign out"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={openAuthModal}
                className="rounded-xl px-4 py-2.5 text-xs font-bold text-foreground hover:bg-muted"
              >
                Sign in
              </button>
              <button
                onClick={openAuthModal}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-95"
              >
                Join the lobby <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>

        {/* Mobile menu trigger */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="grid h-10 w-10 place-items-center rounded-xl border border-border md:hidden"
          aria-label="Toggle navigation"
        >
          {mobileMenuOpen ? <X size={19} /> : <Menu size={19} />}
        </button>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="border-t border-border bg-background px-5 py-4 md:hidden">
          <nav className="flex flex-col gap-3">
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 text-sm font-bold text-foreground"
            >
              Find events
            </Link>

            {user ? (
              <>
                <Link
                  href="/my-tournaments"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2 text-sm font-bold text-foreground"
                >
                  My entries
                </Link>
                <Link
                  href="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2 text-sm font-bold text-foreground"
                >
                  Profile & Teams
                </Link>
                {isAdmin && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex items-center gap-2 py-2 text-sm font-bold text-amber-700"
                  >
                    <LayoutDashboard size={15} /> Admin Ops Desk
                  </Link>
                )}
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    signOut();
                  }}
                  className="inline-flex items-center gap-2 py-2 text-sm font-bold text-destructive"
                >
                  <LogOut size={15} /> Sign out
                </button>
              </>
            ) : (
              <div className="mt-2 flex flex-col gap-2">
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openAuthModal();
                  }}
                  className="w-full rounded-xl bg-primary py-2.5 text-center text-sm font-bold text-white"
                >
                  Sign in / Register
                </button>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}

