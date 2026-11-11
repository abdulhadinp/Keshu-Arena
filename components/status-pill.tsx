import React from "react";

export function StatusPill({ status }: { status?: string }) {
  const s = status || "open";
  const style =
    s === "open" || s === "approved" || s === "completed"
      ? "bg-[#e1f0e8] text-[#27634f]"
      : s === "pending_review" || s === "live"
      ? "bg-[#fff0c8] text-[#785b13]"
      : s === "awaiting_payment"
      ? "bg-[#fceacc] text-[#8e5114]"
      : s === "rejected" || s === "cancelled"
      ? "bg-[#f8e1dc] text-[#a43e2d]"
      : "bg-muted text-muted-foreground";

  return (
    <span
      data-testid={`status-${s}`}
      className={`inline-flex w-fit items-center rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[.08em] ${style}`}
    >
      {s.replaceAll("_", " ")}
    </span>
  );
}

