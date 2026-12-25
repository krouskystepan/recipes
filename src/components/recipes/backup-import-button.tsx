"use client";

import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import JSZip from "jszip";
import { Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  parsePastedJson,
  recipeImportArraySchema,
  type RecipeImport,
} from "@/lib/recipe-schema";
import { cn, formatRecipeCount } from "@/lib/utils";

type ImportMode = "create" | "upsert";

type ExistingRecipe = { id: string; title: string };

type Props = {
  existingRecipes?: ExistingRecipe[];
};

function normalizeTitle(title: string) {
  return title.trim().toLocaleLowerCase("cs");
}

function parseRecipesPayload(value: unknown) {
  const result = recipeImportArraySchema.safeParse(value);
  if (!result.success) return null;
  return Array.isArray(result.data) ? result.data : [result.data];
}

export function BackupImportButton({ existingRecipes = [] }: Props) {
  const router = useRouter();
  const dialogTitleId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<ImportMode>("upsert");
  const [rawText, setRawText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [recipes, setRecipes] = useState<RecipeImport[] | null>(null);
  const [photoCount, setPhotoCount] = useState(0);
  const [parseError, setParseError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const knownIds = useMemo(
    () => new Set(existingRecipes.map((r) => r.id)),
    [existingRecipes],
  );
  const knownTitles = useMemo(() => {
    const map = new Map<string, string>();
    for (const recipe of existingRecipes) {
      const key = normalizeTitle(recipe.title);
      if (key && !map.has(key)) map.set(key, recipe.id);
    }
    return map;
  }, [existingRecipes]);

  const preview = useMemo(() => {
    if (!recipes?.length) return null;
    let wouldUpdate = 0;
    let wouldCreate = 0;
    let byTitle = 0;
    for (const recipe of recipes) {
      if (mode !== "upsert") {
        wouldCreate += 1;
        continue;
      }
      if (recipe.id && knownIds.has(recipe.id)) {
        wouldUpdate += 1;
      } else if (!recipe.id && knownTitles.has(normalizeTitle(recipe.title))) {
        wouldUpdate += 1;
        byTitle += 1;
      } else {
        wouldCreate += 1;
      }
    }
    return {
      total: recipes.length,
      wouldUpdate,
      wouldCreate,
      byTitle,
      photos: photoCount,
    };
  }, [recipes, knownIds, knownTitles, mode, photoCount]);

  function reset() {
    setRawText("");
    setFileName(null);
    setUploadFile(null);
    setRecipes(null);
    setPhotoCount(0);
    setParseError(null);
    setMode("upsert");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function close() {
    if (busy) return;
    setOpen(false);
    reset();
  }

  function applyParsed(
    value: unknown,
    opts?: { sourceLabel?: string; photos?: number; file?: File | null },
  ) {
    const items = parseRecipesPayload(value);
    if (!items) {
      setRecipes(null);
      setPhotoCount(0);
      setParseError("Soubor neodpovídá schématu zálohy receptů.");
      return;
    }
    setRecipes(items);
    setPhotoCount(opts?.photos ?? 0);
    setParseError(null);
    if (opts?.sourceLabel) setFileName(opts.sourceLabel);
    if (opts?.file !== undefined) setUploadFile(opts.file);
  }

  function parseText(text: string) {
    setRawText(text);
    setUploadFile(null);
    setFileName(null);
    setPhotoCount(0);
    if (!text.trim()) {
      setRecipes(null);
      setParseError(null);
      return;
    }
    try {
      applyParsed(parsePastedJson(text));
    } catch {
      setRecipes(null);
      setParseError("Neplatný JSON.");
    }
  }

  async function onFileChange(file: File | null) {
    if (!file) return;
    const lower = file.name.toLowerCase();
    try {
      if (lower.endsWith(".zip")) {
        const zip = await JSZip.loadAsync(await file.arrayBuffer());
        const recipesEntry =
          zip.file("recipes.json") ??
          Object.values(zip.files).find(
            (f) => !f.dir && f.name.toLowerCase().endsWith(".json"),
          );
        if (!recipesEntry) {
          setRecipes(null);
          setUploadFile(null);
          setParseError("V ZIP chybí recipes.json");
          return;
        }
        const raw = JSON.parse(await recipesEntry.async("string")) as unknown;
        const photos = Object.values(zip.files).filter(
          (f) =>
            !f.dir &&
            f.name.replace(/\\/g, "/").replace(/^\.\//, "").startsWith("photos/"),
        ).length;
        applyParsed(raw, {
          sourceLabel: file.name,
          photos,
          file,
        });
        setRawText("");
        return;
      }

      const text = await file.text();
      setRawText(text);
      applyParsed(parsePastedJson(text), {
        sourceLabel: file.name,
        photos: 0,
        file,
      });
    } catch {
      setRecipes(null);
      setUploadFile(null);
      setPhotoCount(0);
      setParseError("Soubor se nepodařilo načíst.");
    }
  }

  async function runImport() {
    if (!recipes?.length) {
      toast.error("Nejdřív načti platnou zálohu.");
      return;
    }
    setBusy(true);
    try {
      let res: Response;
      if (uploadFile) {
        const form = new FormData();
        form.set("mode", mode);
        form.set("file", uploadFile);
        res = await fetch("/api/import", { method: "POST", body: form });
      } else {
        res = await fetch("/api/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode, recipes }),
        });
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data.error === "string" ? data.error : "Import selhal.",
        );
      }
      const created = data.counts?.created ?? data.created?.length ?? 0;
      const updated = data.counts?.updated ?? data.updated?.length ?? 0;
      const photos = data.counts?.photos ?? 0;
      const idsAssigned = data.counts?.idsAssigned ?? 0;
      const photoPart = photos > 0 ? `, ${photos} fotek` : "";
      const idPart =
        idsAssigned > 0
          ? ` Doplněno ${idsAssigned} id — stáhni novou Zálohu ZIP.`
          : "";
      if (mode === "upsert") {
        toast.success(
          `Hotovo: ${updated} upraveno, ${created} přidáno${photoPart}.${idPart}`,
        );
      } else {
        toast.success(`Přidáno ${formatRecipeCount(created)}${photoPart}.${idPart}`);
      }
      close();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import selhal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label="Import zálohy"
        title="Import zálohy"
        onClick={() => setOpen(true)}
      >
        <Upload className="h-4 w-4" />
        <span className="hidden min-[400px]:inline sm:hidden">Import</span>
        <span className="hidden sm:inline">Import zálohy</span>
      </Button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
          role="presentation"
          onClick={close}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={dialogTitleId}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id={dialogTitleId}
                  className="font-display text-xl text-foreground"
                >
                  Import ze zálohy
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Nahraj ZIP ze Záloha (recepty + fotky), nebo starý JSON bez
                  fotek.
                </p>
              </div>
              <button
                type="button"
                onClick={close}
                disabled={busy}
                className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
                aria-label="Zavřít"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="space-y-2">
                <Label>Soubor nebo JSON</Label>
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/zip,.zip,application/json,.json"
                    className="hidden"
                    onChange={(e) =>
                      void onFileChange(e.target.files?.[0] ?? null)
                    }
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Vybrat ZIP / JSON
                  </Button>
                  {fileName ? (
                    <span className="self-center text-xs text-muted-foreground">
                      {fileName}
                    </span>
                  ) : null}
                </div>
                <Textarea
                  value={rawText}
                  onChange={(e) => parseText(e.target.value)}
                  placeholder='[{"title":"…", …}] — nebo nahraj ZIP výše'
                  rows={6}
                  disabled={busy || Boolean(uploadFile?.name.endsWith(".zip"))}
                  className="font-mono text-xs"
                />
                {parseError ? (
                  <p className="text-sm text-destructive">{parseError}</p>
                ) : null}
              </div>

              <fieldset className="space-y-2">
                <Legend>Režim</Legend>
                <ModeOption
                  checked={mode === "upsert"}
                  disabled={busy}
                  onChange={() => setMode("upsert")}
                  title="Aktualizovat + přidat"
                  description="Stejné id → upravit. U staré zálohy bez id: stejný název → upravit a „přivázat“ id; jinak se vygeneruje nové id. Pak stáhni novou zálohu."
                />
                <ModeOption
                  checked={mode === "create"}
                  disabled={busy}
                  onChange={() => setMode("create")}
                  title="Jen přidat"
                  description="Všechny recepty jako nové s novým id (i když stejný recept už existuje)."
                />
              </fieldset>

              {preview ? (
                <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
                  <p>
                    V záloze: <strong>{preview.total}</strong>
                    {mode === "upsert" ? (
                      <>
                        {" "}
                        · upravit <strong>{preview.wouldUpdate}</strong> · přidat{" "}
                        <strong>{preview.wouldCreate}</strong>
                        {preview.byTitle > 0 ? (
                          <>
                            {" "}
                            · z toho podle názvu{" "}
                            <strong>{preview.byTitle}</strong>
                          </>
                        ) : null}
                      </>
                    ) : (
                      <>
                        {" "}
                        · přidat <strong>{preview.wouldCreate}</strong>
                      </>
                    )}
                    {preview.photos > 0 ? (
                      <>
                        {" "}
                        · fotky <strong>{preview.photos}</strong>
                      </>
                    ) : null}
                  </p>
                </div>
              ) : null}

              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={close}
                >
                  Zrušit
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={busy || !recipes?.length}
                  onClick={() => void runImport()}
                >
                  {busy ? "Importuji…" : "Importovat"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function Legend({ children }: { children: ReactNode }) {
  return (
    <legend className="text-sm font-medium leading-none text-foreground">
      {children}
    </legend>
  );
}

function ModeOption({
  checked,
  disabled,
  onChange,
  title,
  description,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  title: string;
  description: string;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer gap-3 rounded-lg border border-border px-3 py-2.5 transition",
        checked && "border-primary/50 bg-primary/5",
        disabled && "pointer-events-none opacity-60",
      )}
    >
      <input
        type="radio"
        className="mt-1"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
      />
      <span>
        <span className="block text-sm font-medium text-foreground">
          {title}
        </span>
        <span className="mt-0.5 block text-xs text-muted-foreground">
          {description}
        </span>
      </span>
    </label>
  );
}
