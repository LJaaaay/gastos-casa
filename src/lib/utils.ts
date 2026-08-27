import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const TZ = "America/Mexico_City";

/** '2026-08-12' -> '12 ago' */
export function formatShortDate(isoDate: string): string {
  return new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "short",
    timeZone: TZ,
  }).format(new Date(`${isoDate}T12:00:00`));
}

/** '2026-08-12' -> '12 de agosto de 2026' */
export function formatLongDate(isoDate: string): string {
  return new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: TZ,
  }).format(new Date(`${isoDate}T12:00:00`));
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: TZ,
  }).format(new Date(iso));
}

/** '2026-08' -> 'agosto 2026' */
export function formatMonthLabel(period: string): string {
  const [y, m] = period.split("-").map(Number);
  const label = new Intl.DateTimeFormat("es-MX", {
    month: "long",
    year: "numeric",
    timeZone: TZ,
  }).format(new Date(Date.UTC(y, m - 1, 15, 12)));
  return label;
}

/** Hoje no fuso da casa, no formato aceito por <input type="date">. */
export function todayInMexico(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** '2026-08' do mes corrente no fuso da casa. */
export function currentPeriodLabel(): string {
  return todayInMexico().slice(0, 7);
}

export function daysSince(isoDate: string): number {
  const then = new Date(`${isoDate}T12:00:00`).getTime();
  const now = new Date(`${todayInMexico()}T12:00:00`).getTime();
  return Math.round((now - then) / 86_400_000);
}
