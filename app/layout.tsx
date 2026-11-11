import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/auth-provider";
import { AuthModal } from "@/components/auth-modal";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { QueryProvider } from "@/components/query-provider";
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: "KESHŪ Tournaments | Free Fire Nepal Community Esports",
  description:
    "Official tournament lobby for Keshu With Story. Join local Free Fire Battle Royale and Clash Squad tournaments, check-in with your UID, and compete on the leaderboard.",
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="noise min-h-[100dvh] flex flex-col justify-between">
        <QueryProvider>
          <AuthProvider>
            <div className="flex flex-col min-h-screen">
              <Navbar />
              <div className="flex-1">{children}</div>
              <Footer />
            </div>
            <AuthModal />
            <Toaster />
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}

