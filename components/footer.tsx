import React from "react";
import { Wordmark } from "./navbar";

export function Footer() {
  return (
    <footer className="mt-20 border-t border-border bg-card">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-8 sm:flex-row sm:items-center sm:justify-between">
        <Wordmark />
        <p className="text-sm text-muted-foreground">
          Local lobbies. Real players. Good games.
        </p>
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] font-bold tracking-widest text-muted-foreground">
            NEPAL · FREE FIRE · @KESHUWITHSTORY
          </span>
        </div>
      </div>
    </footer>
  );
}

