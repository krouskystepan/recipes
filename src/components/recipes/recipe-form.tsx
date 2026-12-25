'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  ImagePlus,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { TagPicker } from '@/components/recipes/tag-picker'
import {
  FolderPicker,
  type FolderOption
} from '@/components/folders/folder-picker'
import {
  buildChatGptPrompt,
  parsePastedJson,
  recipeImportArraySchema,
  type RecipeImport
} from '@/lib/recipe-schema'
import { cn, softenAllCapsTitle } from '@/lib/utils'

export type RecipeFormIngredient = {
  amount: string
  unit: string
  name: string
}

export type RecipeFormValues = {
  title: string
  basePortions: string
  portionLabel: string
  notes: string
  tags: string[]
  folderIds: string[]
  ingredients: RecipeFormIngredient[]
  steps: string[]
}

const emptyForm = (): RecipeFormValues => ({
  title: '',
  basePortions: '1',
  portionLabel: 'porcí',
  notes: '',
  tags: [],
  folderIds: [],
  ingredients: [{ amount: '', unit: '', name: '' }],
  steps: ['']
})

function importToForm(
  data: RecipeImport,
  existingTags: string[]
): RecipeFormValues {
  const allowed = new Set(
    existingTags.map((tag) => tag.trim().toLocaleLowerCase('cs'))
  )
  return {
    title: softenAllCapsTitle(data.title),
    basePortions: String(data.basePortions ?? 1),
    portionLabel: data.portionLabel || 'porcí',
    notes: data.notes || '',
    tags: (data.tags || []).filter((tag) =>
      allowed.has(tag.trim().toLocaleLowerCase('cs'))
    ),
    folderIds: [],
    ingredients:
      data.ingredients.length > 0
        ? data.ingredients.map((i) => ({
            amount: i.amount == null ? '' : String(i.amount),
            unit: i.unit || '',
            name: i.name
          }))
        : [{ amount: '', unit: '', name: '' }],
    steps: data.steps.length > 0 ? data.steps : ['']
  }
}

type EntryMode = 'manual' | 'chatgpt'

type Props = {
  mode: 'create' | 'edit'
  recipeId?: string
  initial?: RecipeFormValues
  initialPhotoUrl?: string | null
  existingTags?: string[]
  folders?: FolderOption[]
}

function ReorderControls({
  index,
  count,
  onMove,
  upLabel,
  downLabel,
  className
}: {
  index: number
  count: number
  onMove: (from: number, to: number) => void
  upLabel: string
  downLabel: string
  className?: string
}) {
  return (
    <div
      className={cn(
        'inline-flex shrink-0 flex-col items-center leading-none',
        className
      )}
    >
      <button
        type="button"
        aria-label={upLabel}
        disabled={index === 0}
        onClick={() => onMove(index, index - 1)}
        className={cn(
          'inline-flex size-5 items-center justify-center rounded-sm text-muted-foreground transition',
          'hover:bg-primary/10 hover:text-primary',
          'disabled:pointer-events-none disabled:opacity-30'
        )}
      >
        <ChevronUp className="size-3.5" strokeWidth={2.25} />
      </button>
      <button
        type="button"
        aria-label={downLabel}
        disabled={index >= count - 1}
        onClick={() => onMove(index, index + 1)}
        className={cn(
          '-mt-0.5 inline-flex size-5 items-center justify-center rounded-sm text-muted-foreground transition',
          'hover:bg-primary/10 hover:text-primary',
          'disabled:pointer-events-none disabled:opacity-30'
        )}
      >
        <ChevronDown className="size-3.5" strokeWidth={2.25} />
      </button>
    </div>
  )
}

export function RecipeForm({
  mode,
  recipeId,
  initial,
  initialPhotoUrl,
  existingTags = [],
  folders = []
}: Props) {
  const router = useRouter()
  const [form, setForm] = useState<RecipeFormValues>(initial ?? emptyForm())
  const [entryMode, setEntryMode] = useState<EntryMode>('manual')
  const [jsonPaste, setJsonPaste] = useState('')
  const [promptCopied, setPromptCopied] = useState(false)
  const [saving, setSaving] = useState(false)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const photoInputRef = useRef<HTMLInputElement>(null)
  const photoInputId = useId()

  const photoPreviewUrl = useMemo(() => {
    if (photoFile) return URL.createObjectURL(photoFile)
    if (initialPhotoUrl && !removePhoto)
      return `/api/uploads/${initialPhotoUrl}`
    return null
  }, [photoFile, initialPhotoUrl, removePhoto])

  useEffect(() => {
    if (!photoFile || !photoPreviewUrl) return
    return () => URL.revokeObjectURL(photoPreviewUrl)
  }, [photoFile, photoPreviewUrl])

  function moveItem<T>(list: T[], from: number, to: number): T[] {
    if (to < 0 || to >= list.length) return list
    const next = [...list]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item!)
    return next
  }

  function clearPhoto() {
    setPhotoFile(null)
    if (initialPhotoUrl) setRemovePhoto(true)
    if (photoInputRef.current) photoInputRef.current.value = ''
  }

  function onPhotoChange(file: File | null) {
    if (file && file.size > 10 * 1024 * 1024) {
      toast.error('Soubor je větší než 10 MB.')
      if (photoInputRef.current) photoInputRef.current.value = ''
      return
    }
    setPhotoFile(file)
    if (file) setRemovePhoto(false)
  }

  function applyImport() {
    try {
      const parsed = parsePastedJson(jsonPaste)
      const result = recipeImportArraySchema.safeParse(parsed)
      if (!result.success) {
        toast.error('JSON neodpovídá schématu receptu.')
        return
      }
      const data = Array.isArray(result.data) ? result.data[0] : result.data
      setForm({
        ...importToForm(data, existingTags),
        folderIds: form.folderIds
      })
      setJsonPaste('')
      setPromptCopied(false)
      setEntryMode('manual')
      toast.success('Recept načten — zkontroluj pole a ulož.')
    } catch {
      toast.error('Neplatný JSON. Zkus zkopírovat jen obsah (bez ``` kolem).')
    }
  }

  async function copyPrompt() {
    await navigator.clipboard.writeText(buildChatGptPrompt(existingTags))
    setPromptCopied(true)
    toast.success('Prompt zkopírován — vlož ho do ChatGPT.')
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        title: softenAllCapsTitle(form.title),
        basePortions: Number(form.basePortions) || 1,
        portionLabel: form.portionLabel.trim() || 'porcí',
        notes: form.notes,
        tags: form.tags.map((t) => t.trim()).filter(Boolean),
        folderIds: form.folderIds ?? [],
        ingredients: form.ingredients
          .filter((i) => i.name.trim())
          .map((i) => ({
            amount:
              i.amount.trim() === ''
                ? null
                : Number(i.amount.replace(',', '.')),
            unit: i.unit.trim() || null,
            name: i.name.trim(),
            scalable: i.amount.trim() !== ''
          })),
        steps: form.steps.map((s) => s.trim()).filter(Boolean),
        removePhoto
      }

      const url =
        mode === 'create' ? '/api/recipes' : `/api/recipes/${recipeId}`
      const method = mode === 'create' ? 'POST' : 'PUT'

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Uložení selhalo')
      }

      if (typeof data.warning === 'string' && data.warning) {
        toast.warning(data.warning)
      }

      const id = data.id as string

      if (photoFile) {
        const fd = new FormData()
        fd.append('file', photoFile)
        const up = await fetch(`/api/recipes/${id}/photo`, {
          method: 'POST',
          body: fd
        })
        if (!up.ok) {
          const err = await up.json().catch(() => ({}))
          toast.warning(
            err.error || 'Recept uložen, ale foto se nepodařilo nahrát.'
          )
        }
      }

      toast.success(mode === 'create' ? 'Recept vytvořen.' : 'Recept uložen.')
      router.push(`/recepty/${id}`)
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Chyba při ukládání')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start gap-2">
        <Label>Způsob vyplnění</Label>
        <div
          role="group"
          aria-label="Způsob přidání receptu"
          className="inline-flex h-10 items-stretch rounded-lg border border-border bg-muted/60 p-0.5 text-sm"
        >
          <button
            type="button"
            onClick={() => setEntryMode('manual')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-3 font-medium transition',
              entryMode === 'manual'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Pencil className="size-3.5" />
            Ručně
          </button>
          <button
            type="button"
            onClick={() => setEntryMode('chatgpt')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-3 font-medium transition',
              entryMode === 'chatgpt'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Sparkles className="size-3.5" />
            ChatGPT
          </button>
        </div>
      </div>

      {entryMode === 'chatgpt' ? (
        <div className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5">
          <div>
            <p className="font-medium text-foreground">Import přes ChatGPT</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Tři kroky: zkopíruj prompt, nech ChatGPT převést recept na JSON,
              vlož odpověď sem.
            </p>
          </div>

          <ol className="space-y-4">
            <li className="flex gap-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
                1
              </span>
              <div className="min-w-0 flex-1 space-y-2 pt-0.5">
                <p className="text-sm font-medium text-foreground">
                  Zkopíruj připravený prompt
                </p>
                <p className="text-sm text-muted-foreground">
                  Prompt řekne ChatGPT, v jakém formátu má recept vrátit.
                </p>
                <Button type="button" size="sm" onClick={copyPrompt}>
                  {promptCopied ? (
                    <Check className="size-4" />
                  ) : (
                    <Copy className="size-4" />
                  )}
                  {promptCopied ? 'Zkopírováno' : 'Zkopírovat prompt'}
                </Button>
              </div>
            </li>

            <li className="flex gap-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
                2
              </span>
              <div className="min-w-0 flex-1 space-y-1 pt-0.5">
                <p className="text-sm font-medium text-foreground">
                  Vlož prompt do ChatGPT a přidej recept
                </p>
                <p className="text-sm text-muted-foreground">
                  Za promptem vlož text receptu (nebo odkaz). Pošli zprávu a
                  zkopíruj JSON z odpovědi.
                </p>
              </div>
            </li>

            <li className="flex gap-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
                3
              </span>
              <div className="min-w-0 flex-1 space-y-2 pt-0.5">
                <p className="text-sm font-medium text-foreground">
                  Vlož JSON a načti do formuláře
                </p>
                <Label htmlFor="chatgpt-json" className="sr-only">
                  JSON z ChatGPT
                </Label>
                <Textarea
                  id="chatgpt-json"
                  value={jsonPaste}
                  onChange={(e) => setJsonPaste(e.target.value)}
                  placeholder='{"title":"...","ingredients":[...],...}'
                  className="min-h-36 font-mono text-xs"
                />
                <Button
                  type="button"
                  onClick={applyImport}
                  disabled={!jsonPaste.trim()}
                >
                  <ClipboardPaste className="size-4" />
                  Načíst a zkontrolovat
                </Button>
              </div>
            </li>
          </ol>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="title">Název</Label>
              <Input
                id="title"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                onBlur={() =>
                  setForm((prev) => ({
                    ...prev,
                    title: softenAllCapsTitle(prev.title)
                  }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="basePortions">Základní porce</Label>
              <Input
                id="basePortions"
                type="number"
                step="any"
                min="0.1"
                required
                value={form.basePortions}
                onChange={(e) =>
                  setForm({ ...form, basePortions: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="portionLabel">Jednotka porcí</Label>
              <Input
                id="portionLabel"
                value={form.portionLabel}
                onChange={(e) =>
                  setForm({ ...form, portionLabel: e.target.value })
                }
                placeholder="ks / porcí"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Štítky</Label>
              <p className="text-xs text-muted-foreground">
                Obecné štítky vybereš z katalogu. Nové může přidat jen admin.
              </p>
              <TagPicker
                options={existingTags}
                value={form.tags}
                onChange={(tags) => setForm({ ...form, tags })}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Složky</Label>
              <FolderPicker
                folders={folders}
                value={form.folderIds ?? []}
                onChange={(folderIds) => setForm({ ...form, folderIds })}
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Suroviny</Label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setForm({
                    ...form,
                    ingredients: [
                      ...form.ingredients,
                      { amount: '', unit: '', name: '' }
                    ]
                  })
                }
              >
                <Plus className="h-4 w-4" /> Přidat
              </Button>
            </div>
            {form.ingredients.map((ing, idx) => (
              <div
                key={idx}
                className="grid grid-cols-[auto_5rem_5rem_1fr_auto] items-center gap-2"
              >
                <ReorderControls
                  index={idx}
                  count={form.ingredients.length}
                  upLabel="Posunout surovinu nahoru"
                  downLabel="Posunout surovinu dolů"
                  onMove={(from, to) =>
                    setForm({
                      ...form,
                      ingredients: moveItem(form.ingredients, from, to)
                    })
                  }
                />
                <Input
                  placeholder="množ."
                  value={ing.amount}
                  onChange={(e) => {
                    const ingredients = [...form.ingredients]
                    ingredients[idx] = { ...ing, amount: e.target.value }
                    setForm({ ...form, ingredients })
                  }}
                />
                <Input
                  placeholder="jedn."
                  value={ing.unit}
                  onChange={(e) => {
                    const ingredients = [...form.ingredients]
                    ingredients[idx] = { ...ing, unit: e.target.value }
                    setForm({ ...form, ingredients })
                  }}
                />
                <Input
                  placeholder="název"
                  required={idx === 0}
                  value={ing.name}
                  onChange={(e) => {
                    const ingredients = [...form.ingredients]
                    ingredients[idx] = { ...ing, name: e.target.value }
                    setForm({ ...form, ingredients })
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() =>
                    setForm({
                      ...form,
                      ingredients: form.ingredients.filter((_, i) => i !== idx)
                    })
                  }
                  disabled={form.ingredients.length <= 1}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Postup</Label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setForm({ ...form, steps: [...form.steps, ''] })}
              >
                <Plus className="h-4 w-4" /> Přidat krok
              </Button>
            </div>
            {form.steps.map((step, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <div className="flex h-10 shrink-0 items-center gap-1.5">
                  <ReorderControls
                    index={idx}
                    count={form.steps.length}
                    upLabel="Posunout krok nahoru"
                    downLabel="Posunout krok dolů"
                    onMove={(from, to) =>
                      setForm({
                        ...form,
                        steps: moveItem(form.steps, from, to)
                      })
                    }
                  />
                  <span className="w-5 text-sm tabular-nums text-muted-foreground">
                    {idx + 1}.
                  </span>
                </div>
                <Textarea
                  value={step}
                  onChange={(e) => {
                    const steps = [...form.steps]
                    steps[idx] = e.target.value
                    setForm({ ...form, steps })
                  }}
                  className="min-h-18"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="mt-0 shrink-0"
                  onClick={() =>
                    setForm({
                      ...form,
                      steps: form.steps.filter((_, i) => i !== idx)
                    })
                  }
                  disabled={form.steps.length <= 1}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Poznámky</Label>
            <Textarea
              id="notes"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor={photoInputId}>Fotka</Label>
            <input
              ref={photoInputRef}
              id={photoInputId}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => onPhotoChange(e.target.files?.[0] || null)}
            />
            {photoPreviewUrl ? (
              <div className="relative overflow-hidden rounded-xl border border-border bg-card">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoPreviewUrl}
                  alt="Náhled fotky"
                  className="mx-auto max-h-72 w-auto max-w-full object-contain"
                />
                <div className="absolute inset-x-0 bottom-0 flex flex-wrap gap-2 bg-linear-to-t from-black/70 to-transparent p-3 pt-10">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => photoInputRef.current?.click()}
                  >
                    <ImagePlus className="size-4" />
                    Změnit
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="border-white/30 bg-black/20 text-white hover:bg-black/40 hover:text-white"
                    onClick={clearPhoto}
                  >
                    <X className="size-4" />
                    Odebrat
                  </Button>
                </div>
                {photoFile ? (
                  <p className="absolute top-2 left-2 max-w-[70%] truncate rounded-md bg-black/55 px-2 py-1 text-xs text-white">
                    {photoFile.name}
                  </p>
                ) : null}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className={cn(
                  'flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card/60 px-4 py-8 text-center transition',
                  'hover:border-primary/50 hover:bg-primary/5'
                )}
              >
                <span className="flex size-11 items-center justify-center rounded-full bg-primary/15 text-primary">
                  <ImagePlus className="size-5" />
                </span>
                <span className="text-sm font-medium text-foreground">
                  Vybrat fotku
                </span>
                <span className="text-xs text-muted-foreground">
                  JPG, PNG nebo WebP · max 10 MB
                </span>
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>
              {saving
                ? 'Ukládám…'
                : mode === 'create'
                  ? 'Vytvořit recept'
                  : 'Uložit změny'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
            >
              Zrušit
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
