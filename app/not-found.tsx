import Link from "next/link";
import { Swords, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4 space-y-6">
      <div className="h-20 w-20 rounded-2xl border border-primary/30 bg-primary/10 flex items-center justify-center text-primary shadow-xl shadow-primary/10">
        <Swords className="h-10 w-10 animate-pulse" />
      </div>
      <div className="space-y-2 max-w-md">
        <h1 className="font-display text-4xl font-black text-white">404 - Zone Collapsed</h1>
        <p className="text-sm text-muted-foreground">
          The lobby, tournament, or page you are looking for has expired or moved outside the safe zone.
        </p>
      </div>
      <Button asChild size="lg" className="shadow-lg shadow-primary/20">
        <Link href="/">
          <ArrowLeft className="mr-2 h-4 w-4" /> Return to Safe Zone (Lobbies)
        </Link>
      </Button>
    </div>
  );
}

