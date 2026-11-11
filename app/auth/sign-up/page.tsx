"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { ArrowRight, Crosshair, Lock, Mail, Shield, User } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";

export default function SignUpPage() {
  const router = useRouter();
  const { signUp } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [gameName, setGameName] = useState("");
  const [uid, setUid] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await signUp(email, password, {
        gameName: gameName.trim(),
        uid: uid.trim(),
      });
      if (res.error) {
        setError(res.error);
      } else {
        router.push("/");
      }
    } catch (err: any) {
      setError(err?.message || "Sign up failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-[80vh] items-center justify-center p-4">
      <div className="w-full max-w-md overflow-hidden rounded-[24px] border border-border bg-[#fffdf7] shadow-xl">
        <div className="bg-[#202938] p-6 text-white text-center">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-primary text-white shadow-md">
            <Crosshair size={26} strokeWidth={2.4} />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Join Keshu Tournaments
          </h1>
          <p className="mt-1 text-xs text-white/60">
            Create your account to participate in Nepal Free Fire tournaments
          </p>
        </div>

        <div className="p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-foreground">
                Free Fire In-Game Name (IGN)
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
                  placeholder="e.g. KESHU_OP"
                  className="min-h-11 w-full rounded-xl border border-input bg-background pl-10 pr-3.5 py-2 text-sm font-medium outline-none focus:border-primary"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-foreground">
                Free Fire Player UID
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
                  className="min-h-11 w-full rounded-xl border border-input bg-background pl-10 pr-3.5 py-2 text-sm font-medium outline-none focus:border-primary"
                />
              </div>
            </div>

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
                  className="min-h-11 w-full rounded-xl border border-input bg-background pl-10 pr-3.5 py-2 text-sm font-medium outline-none focus:border-primary"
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
                  className="min-h-11 w-full rounded-xl border border-input bg-background pl-10 pr-3.5 py-2 text-sm font-medium outline-none focus:border-primary"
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
              className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-white hover:brightness-95"
            >
              {loading ? "Creating account…" : "Create Player Account"}{" "}
              <ArrowRight size={15} />
            </Button>
          </form>

          <div className="mt-6 text-center text-xs text-muted-foreground">
            Already have an account?{" "}
            <Link
              href="/auth/sign-in"
              className="font-bold text-primary hover:underline"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

