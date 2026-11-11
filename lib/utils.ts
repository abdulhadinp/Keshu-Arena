import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function money(value?: number | null | string): string {
  const numeric = typeof value === "string" ? parseFloat(value) : value;
  return `NPR ${Number(numeric || 0).toLocaleString("en-IN")}`;
}

export function when(
  value?: string | Date | null,
  options?: Intl.DateTimeFormatOptions
): string {
  if (!value) return "To be announced";
  const date = typeof value === "string" ? new Date(value) : value;
  if (!date || Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat(
    "en-NP",
    options || { dateStyle: "medium", timeStyle: "short" }
  ).format(date);
}

export function dateTimeLocal(value?: string | Date | null): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (!date || Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function getError(error: unknown): { status: number; message: string } {
  const err = error as {
    status?: number;
    statusCode?: number;
    message?: string;
    response?: { status?: number; data?: { error?: string } };
  };
  const status =
    err?.status || err?.statusCode || err?.response?.status || 500;
  const message =
    err?.response?.data?.error ||
    err?.message ||
    "Something went wrong. Please try again.";
  return { status, message };
}

