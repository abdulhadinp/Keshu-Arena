import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin Operations Desk | KESHŪ Tournaments",
  description:
    "Administrator dashboard for Keshu With Story tournaments. Manage custom rooms, UID check-ins, payment reviews, and leaderboard standings.",
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="min-h-screen">{children}</div>;
}

