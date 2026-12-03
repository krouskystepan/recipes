"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  PORTION_PRESETS,
  convertForDisplay,
  formatAmount,
  formatQuantity,
  type DisplayMode,
} from "@/lib/units";
import { formatPortionLabel } from "@/lib/utils";

type Ingredient = {
  id: string;
  amount: number | null;
  unit: string | null;
  name: string;
  scalable: boolean;
};

type Props = {
  basePortions: number;
  portionLabel: string;
  ingredients: Ingredient[];
};

export function PortionControls({ basePortions, portionLabel, ingredients }: Props) {
  const [multiplier, setMultiplier] = useState(1);
  const [custom, setCustom] = useState("");
  const [unitMode, setUnitMode] = useState<DisplayMode>("original");

  const scaled = useMemo(() => {
    return ingredients.map((ing) => {
      const rawAmount =
        ing.amount != null && ing.scalable ? ing.amount * multiplier : ing.amount;
      const converted = convertForDisplay(rawAmount, ing.unit, unitMode);
      return {
        ...ing,
        displayAmount: converted.amount,
        displayUnit: converted.unit,
      };
    });
  }, [ingredients, multiplier, unitMode]);

  const portions = Math.round(basePortions * multiplier * 100) / 100;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-card p-4 print:border-0 print:bg-transparent print:p-0">
        <div className="no-print grid gap-4 sm:grid-cols-2 sm:gap-6">
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Porce:{" "}
              <strong className="text-foreground">
                {formatAmount(portions)}{" "}
                {formatPortionLabel(portions, portionLabel)}
              </strong>
              {multiplier !== 1 && (
                <span className="ml-1">
                  (základ {formatAmount(basePortions)}{" "}
                  {formatPortionLabel(basePortions, portionLabel)})
                </span>
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              {PORTION_PRESETS.map((p) => (
                <Button
                  key={p.value}
                  type="button"
                  size="sm"
                  variant={multiplier === p.value ? "default" : "outline"}
                  onClick={() => {
                    setMultiplier(p.value);
                    setCustom("");
                  }}
                >
                  {p.label}
                </Button>
              ))}
              <div className="flex items-center gap-1">
                <Input
                  className="h-8 w-20"
                  placeholder="vlastní"
                  value={custom}
                  onChange={(e) => {
                    setCustom(e.target.value);
                    const n = Number(e.target.value.replace(",", "."));
                    if (n > 0) setMultiplier(n);
                  }}
                />
                <span className="text-xs text-muted-foreground">×</span>
              </div>
            </div>
          </div>

          <div className="space-y-3 sm:border-l sm:border-border sm:pl-6">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Jednotky
            </p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["original", "Původní"],
                  ["metric-small", "g / ml"],
                  ["metric-large", "kg / l"],
                  ["kitchen", "Kuchyňské"],
                ] as const
              ).map(([mode, label]) => (
                <Button
                  key={mode}
                  type="button"
                  size="sm"
                  variant={unitMode === mode ? "secondary" : "ghost"}
                  onClick={() => setUnitMode(mode)}
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <p className="hidden text-sm text-muted-foreground print:block print:text-foreground">
          Porce:{" "}
          <strong className="text-foreground">
            {formatAmount(portions)} {formatPortionLabel(portions, portionLabel)}
          </strong>
          {multiplier !== 1 && (
            <span className="ml-1">
              (základ {formatAmount(basePortions)}{" "}
              {formatPortionLabel(basePortions, portionLabel)})
            </span>
          )}
        </p>
      </div>

      <ul className="space-y-2">
        {scaled.map((ing) => (
          <li
            key={ing.id}
            className="flex gap-3 border-b border-border/60 py-2 text-[15px]"
          >
            <span className="min-w-28 font-medium text-primary">
              {ing.displayAmount != null
                ? formatQuantity(ing.displayAmount, ing.displayUnit)
                : "—"}
            </span>
            <span>{ing.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
