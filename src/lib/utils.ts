import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCzechDate(date: Date | string) {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("cs-CZ", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
  });
}

export function formatCzechDateTime(date: Date | string) {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleString("cs-CZ", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Short relative time in Czech for admin activity timestamps. */
export function formatRelativeCs(date: Date | string | null | undefined) {
  if (!date) return "nikdy";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "nikdy";

  const diffSec = Math.round((d.getTime() - Date.now()) / 1000);
  const abs = Math.abs(diffSec);
  const rtf = new Intl.RelativeTimeFormat("cs", { numeric: "auto" });

  if (abs < 60) return rtf.format(Math.round(diffSec / 1), "second");
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diffSec / 86400), "day");
  return formatCzechDateTime(d);
}

/** Czech plural: 1 recept, 2–4 recepty, 5+ / 0 / 11–14 receptů (also 21 recept, 22 recepty…). */
export function pluralizeCs(
  count: number,
  one: string,
  few: string,
  many: string,
) {
  const n = Math.abs(Math.trunc(count));
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export function formatRecipeCount(count: number) {
  return `${count} ${pluralizeCs(count, "recept", "recepty", "receptů")}`;
}

export function formatFolderCount(count: number) {
  return `${count} ${pluralizeCs(count, "složka", "složky", "složek")}`;
}

function normalizePortionKey(label: string) {
  return label
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Czech-aware portion unit: 1 porce, 2–4 porce, 5+ porcí (also dávka…). */
export function formatPortionLabel(count: number, label: string) {
  const raw = label.trim() || "porcí";
  const key = normalizePortionKey(raw);

  if (key === "porce" || key === "porci") {
    if (count > 0 && count < 1) return "porce";
    return pluralizeCs(count, "porce", "porce", "porcí");
  }

  if (key === "davka" || key === "davky" || key === "davek") {
    if (count > 0 && count < 1) return "dávky";
    return pluralizeCs(count, "dávka", "dávky", "dávek");
  }

  return raw;
}

/** Trim + Czech lowercase for tag labels (stored and displayed). */
export function normalizeTagName(name: string) {
  return name.trim().toLocaleLowerCase("cs");
}

/**
 * Soften ALL-CAPS titles to Czech sentence case.
 * Leaves mixed/normal casing alone (e.g. "BBQ žebra" stays as typed).
 */
export function softenAllCapsTitle(title: string) {
  const trimmed = title.trim();
  if (!trimmed) return trimmed;

  const letters = [...trimmed].filter((ch) => /\p{L}/u.test(ch));
  if (letters.length < 2) return trimmed;

  const allUpper = letters.every(
    (ch) => ch === ch.toLocaleUpperCase("cs"),
  );
  if (!allUpper) return trimmed;

  const lower = trimmed.toLocaleLowerCase("cs");
  const first = lower[0]!;
  return first.toLocaleUpperCase("cs") + lower.slice(1);
}

export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Up to two initials from a recipe title (e.g. "Svíčková na smetaně" → "SS"). */
export function recipeInitials(title: string) {
  const words = title
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .filter((w) => !/^(a|i|na|se|ze|ve|ke|o|u|od|do|pro|s)$/i.test(w));
  if (words.length === 0) {
    const fallback = title.trim();
    return fallback ? fallback.slice(0, 2).toLocaleUpperCase("cs") : "?";
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toLocaleUpperCase("cs");
  }
  return (words[0][0] + words[1][0]).toLocaleUpperCase("cs");
}

const ACCENT_TONES = [
  {
    bg: "bg-emerald-100 dark:bg-emerald-500/25",
    text: "text-emerald-800 dark:text-emerald-300",
    border: "border-emerald-300 dark:border-emerald-400/40",
  },
  {
    bg: "bg-orange-100 dark:bg-orange-500/25",
    text: "text-orange-800 dark:text-orange-300",
    border: "border-orange-300 dark:border-orange-400/40",
  },
  {
    bg: "bg-sky-100 dark:bg-sky-500/25",
    text: "text-sky-800 dark:text-sky-300",
    border: "border-sky-300 dark:border-sky-400/40",
  },
  {
    bg: "bg-fuchsia-100 dark:bg-fuchsia-500/25",
    text: "text-fuchsia-800 dark:text-fuchsia-300",
    border: "border-fuchsia-300 dark:border-fuchsia-400/40",
  },
  {
    bg: "bg-lime-100 dark:bg-lime-500/25",
    text: "text-lime-800 dark:text-lime-300",
    border: "border-lime-300 dark:border-lime-400/40",
  },
  {
    bg: "bg-amber-100 dark:bg-amber-500/25",
    text: "text-amber-900 dark:text-amber-300",
    border: "border-amber-300 dark:border-amber-400/40",
  },
  {
    bg: "bg-rose-100 dark:bg-rose-500/25",
    text: "text-rose-800 dark:text-rose-300",
    border: "border-rose-300 dark:border-rose-400/40",
  },
  {
    bg: "bg-teal-100 dark:bg-teal-500/25",
    text: "text-teal-800 dark:text-teal-300",
    border: "border-teal-300 dark:border-teal-400/40",
  },
] as const;

function hashString(value: string) {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function accentTone(seed: string) {
  return ACCENT_TONES[hashString(seed) % ACCENT_TONES.length]!;
}

/** Neutral chip style for tags across the app (always small). */
export const tagChipClass =
  "rounded-md border border-border bg-muted px-2 py-0.5 text-xs text-foreground";
