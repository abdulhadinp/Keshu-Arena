"use client";

import React, { useState } from "react";
import { ArrowRight, Crosshair, Lock, Mail, Shield, User, X } from "lucide-react";
import { useAuth } from "./auth-provider";
import { Button } from "./ui/button";

export function AuthModal() {
  const { isAuthModalOpen, closeAuthModal, signIn, signUp } = useAuth();
  const [tab, setTab] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [gameName, setGameName] = useState("");
  const [uid, setUid] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (tab === "signin") {
        const res = await signIn(email, password);
        if (res.error) setError(res.error);
      } else {
        const res = await signUp(email, password, {
          gameName: gameName.trim(),
          uid: uid.trim(),
        });
        if (res.error) setError(res.error);
      }
    } catch (err: any) {
      setError(err?.message || "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#15202c]/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-[24px] border border-border bg-[#fffdf7] shadow-2xl">
        <div className="flex items-center justify-between border-b border-border bg-[#202938] px-6 py-5 text-white">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-white">
              <Crosshair size={18} strokeWidth={2.4} />
            </span>
            <div>
              <b className="font-display block text-sm tracking-tight">KESHŪ LOBBY</b>
              <small className="font-mono text-[9px] uppercase tracking-widest text-white/50">
                Player Portal
              </small>
            </div>
          </div>
          <button
            onClick={closeAuthModal}
            className="grid h-8 w-8 place-items-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6">
          <div className="mb-6 flex rounded-xl border border-border bg-muted/60 p-1">
            <button
              type="button"
              onClick={() => {
                setTab("signin");
                setError("");
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-bold transition ${
                tab === "signin"
                  ? "bg-[#202938] text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("signup");
                setError("");
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-bold transition ${
                tab === "signup"
                  ? "bg-[#202938] text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {tab === "signup" && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-bold text-foreground">
                    Free Fire Name (IGN)
                  </label>
                  <div className="relative">
                    <User
                      size={15}
                      className="absolute left-3.5 top-3.5 text-muted-foreground"
                    />
                    <input
                      type="text"
                      required
                      value={gameName}
                      onChange={(e) => setGameName(e.target.value)}
                      placeholder="e.g. KESHU_FF"
                      className="min-h-11 w-full rounded-xl border border-input bg-background pl-10 pr-3.5 py-2 text-sm font-medium outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-foreground">
                    Free Fire UID
                  </label>
                  <div className="relative">
                    <Shield
                      size={15}
                      className="absolute left-3.5 top-3.5 text-muted-foreground"
                    />
                    <input
                      type="text"
                      required
                      value={uid}
                      onChange={(e) => setUid(e.target.value)}
                      placeholder="e.g. 2948201948"
                      className="min-h-11 w-full rounded-xl border border-input bg-background pl-10 pr-3.5 py-2 text-sm font-medium outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="mb-1 block text-xs font-bold text-foreground">
                Email Address
              </label>
              <div className="relative">
                <Mail
                  size={15}
                  className="absolute left-3.5 top-3.5 text-muted-foreground"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="player@example.com"
                  className="min-h-11 w-full rounded-xl border border-input bg-background pl-10 pr-3.5 py-2 text-sm font-medium outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-foreground">
                Password
              </label>
              <div className="relative">
                <Lock
                  size={15}
                  className="absolute left-3.5 top-3.5 text-muted-foreground"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="min-h-11 w-full rounded-xl border border-input bg-background pl-10 pr-3.5 py-2 text-sm font-medium outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl bg-[#fff0ec] p-3 text-xs font-medium text-[#9e3a2a]"
              >
                {error}
              </p>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="mt-2 w-full rounded-xl bg-primary py-3 text-sm font-bold text-white hover:brightness-95"
            >
              {loading ? (
                "Connecting to lobby…"
              ) : tab === "signin" ? (
                <>
                  Sign In <ArrowRight size={15} />
                </>
              ) : (
                <>
                  Join Keshu Tournaments <ArrowRight size={15} />
                </>
              )}
            </Button>
          </form>

          <p className="mt-4 text-center text-[11px] text-muted-foreground">
            Nepal Free Fire Gaming Community · Safe & Secure
          </p>
        </div>
      </div>
    </div>
  );
}

