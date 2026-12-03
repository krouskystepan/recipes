import { pluralizeCs } from "@/lib/utils";

export type UnitFamily = "mass" | "volume" | null;

type UnitForms = { one: string; few: string; many: string };

type UnitDef = {
  key: string;
  aliases: string[];
  family: UnitFamily;
  /** Convert to base unit (g or ml) */
  toBase: number;
  label: string;
  forms?: UnitForms;
};

const UNITS: UnitDef[] = [
  { key: "g", aliases: ["g", "gram", "gramy", "gramů"], family: "mass", toBase: 1, label: "g" },
  { key: "kg", aliases: ["kg", "kilogram", "kilogramy"], family: "mass", toBase: 1000, label: "kg" },
  { key: "ml", aliases: ["ml", "mililitr", "mililitry"], family: "volume", toBase: 1, label: "ml" },
  { key: "l", aliases: ["l", "litr", "litry", "litrů"], family: "volume", toBase: 1000, label: "l" },
  {
    key: "lzicka",
    aliases: ["lžička", "lzicka", "čajová lžička", "cajova lzicka", "lžičky", "lzicky", "lžiček"],
    family: "volume",
    toBase: 5,
    label: "lžička",
    forms: { one: "lžička", few: "lžičky", many: "lžiček" },
  },
  {
    key: "lzice",
    aliases: ["lžíce", "lzice", "polévková lžíce", "polevkova lzice", "lžic"],
    family: "volume",
    toBase: 15,
    label: "lžíce",
    forms: { one: "lžíce", few: "lžíce", many: "lžic" },
  },
  {
    key: "hrnek",
    aliases: ["hrnek", "hrnky", "hrnků", "hrnku"],
    family: "volume",
    toBase: 250,
    label: "hrnek",
    forms: { one: "hrnek", few: "hrnky", many: "hrnků" },
  },
];

/** Countable units without mass/volume conversion (still need Czech plurals). */
const COUNT_FORMS: Record<string, UnitForms> = {
  ks: { one: "ks", few: "ks", many: "ks" },
  kus: { one: "kus", few: "kusy", many: "kusů" },
  kusy: { one: "kus", few: "kusy", many: "kusů" },
  kusů: { one: "kus", few: "kusy", many: "kusů" },
  balení: { one: "balení", few: "balení", many: "balení" },
  stroužek: { one: "stroužek", few: "stroužky", many: "stroužků" },
  stroužky: { one: "stroužek", few: "stroužky", many: "stroužků" },
  stroužků: { one: "stroužek", few: "stroužky", many: "stroužků" },
  plátek: { one: "plátek", few: "plátky", many: "plátků" },
  plátky: { one: "plátek", few: "plátky", many: "plátků" },
  plátků: { one: "plátek", few: "plátky", many: "plátků" },
};

function normalizeUnit(unit: string | null | undefined) {
  if (!unit) return null;
  return unit.trim().toLowerCase();
}

export function resolveUnit(unit: string | null | undefined): UnitDef | null {
  const n = normalizeUnit(unit);
  if (!n) return null;
  return UNITS.find((u) => u.aliases.includes(n) || u.key === n) ?? null;
}

export type DisplayMode = "original" | "metric-small" | "metric-large" | "kitchen";

/** Prefer g/ml for metric-small, kg/l for metric-large, kitchen spoons when sensible */
export function convertForDisplay(
  amount: number | null,
  unit: string | null | undefined,
  mode: DisplayMode,
): { amount: number | null; unit: string | null } {
  if (amount == null || mode === "original") {
    return { amount, unit: unit ?? null };
  }

  const def = resolveUnit(unit);
  if (!def || !def.family) {
    return { amount, unit: unit ?? null };
  }

  const base = amount * def.toBase;

  if (mode === "metric-small") {
    if (def.family === "mass") return { amount: base, unit: "g" };
    return { amount: base, unit: "ml" };
  }

  if (mode === "metric-large") {
    if (def.family === "mass") {
      if (base >= 1000) return { amount: base / 1000, unit: "kg" };
      return { amount: base, unit: "g" };
    }
    if (base >= 1000) return { amount: base / 1000, unit: "l" };
    return { amount: base, unit: "ml" };
  }

  // kitchen: keep mass as g/kg; volume prefer spoons/cups when close
  if (def.family === "mass") {
    if (base >= 1000) return { amount: base / 1000, unit: "kg" };
    return { amount: base, unit: "g" };
  }

  if (Math.abs(base - 250) < 1 || (base >= 200 && base % 250 === 0)) {
    return { amount: base / 250, unit: "hrnek" };
  }
  if (base >= 15 && base % 15 === 0) {
    return { amount: base / 15, unit: "lžíce" };
  }
  if (base >= 5 && base % 5 === 0 && base < 60) {
    return { amount: base / 5, unit: "lžička" };
  }
  if (base >= 1000) return { amount: base / 1000, unit: "l" };
  return { amount: base, unit: "ml" };
}

export function formatAmount(amount: number | null): string {
  if (amount == null) return "";
  const rounded = Math.round(amount * 100) / 100;
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toLocaleString("cs-CZ", { maximumFractionDigits: 2 });
}

function formsForUnit(unit: string | null | undefined): UnitForms | null {
  const def = resolveUnit(unit);
  if (def?.forms) return def.forms;
  const n = normalizeUnit(unit);
  if (!n) return null;
  return COUNT_FORMS[n] ?? null;
}

/** Czech-inflected unit label for a given amount (1 hrnek, 2 hrnky, 5 hrnků). */
export function formatUnit(
  amount: number | null,
  unit: string | null | undefined,
): string {
  if (!unit) return "";
  const forms = formsForUnit(unit);
  if (!forms) return unit;
  if (amount == null) return forms.one;
  const rounded = Math.round(amount * 100) / 100;
  // Non-integers → genitive plural (1,5 hrnků); whole numbers use Czech 1 / 2–4 / 5+ rules
  if (!Number.isInteger(rounded)) return forms.many;
  return pluralizeCs(rounded, forms.one, forms.few, forms.many);
}

export function formatQuantity(
  amount: number | null,
  unit: string | null | undefined,
): string {
  const a = formatAmount(amount);
  const u = formatUnit(amount, unit);
  if (!a) return u;
  if (!u) return a;
  return `${a} ${u}`;
}

export const PORTION_PRESETS = [
  { label: "¼", value: 0.25 },
  { label: "½", value: 0.5 },
  { label: "1×", value: 1 },
  { label: "2×", value: 2 },
  { label: "3×", value: 3 },
  { label: "4×", value: 4 },
] as const;
