'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ImagePlus, Plus, Trash2, ClipboardPaste, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { TagMultiselect } from '@/components/recipes/tag-multiselect'
import {
  buildChatGptPrompt,
  recipeImportArraySchema,
  type RecipeImport
} from '@/lib/recipe-schema'
import { cn } from '@/lib/utils'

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
  ingredients: RecipeFormIngredient[]
  steps: string[]
}

const emptyForm = (): RecipeFormValues => ({
  title: '',
  basePortions: '1',
  portionLabel: 'porcí',
  notes: '',
  tags: [],
  ingredients: [{ amount: '', unit: '', name: '' }],
  steps: ['']
})

function importToForm(data: RecipeImport): RecipeFormValues {
  return {
    title: data.title,
    basePortions: String(data.basePortions ?? 1),
    portionLabel: data.portionLabel || 'porcí',
    notes: data.notes || '',
    tags: data.tags || [],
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

type Props = {
  mode: 'create' | 'edit'
  recipeId?: string
  initial?: RecipeFormValues
  initialPhotoUrl?: string | null
  existingTags?: string[]
}

export function RecipeForm({
  mode,
  recipeId,
  initial,
  initialPhotoUrl,
  existingTags = []
}: Props) {
  const router = useRouter()
  const [form, setForm] = useState<RecipeFormValues>(initial ?? emptyForm())
  const [jsonPaste, setJsonPaste] = useState('')
  const [showImport, setShowImport] = useState(false)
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
      const parsed = JSON.parse(jsonPaste)
      const result = recipeImportArraySchema.safeParse(parsed)
      if (!result.success) {
        toast.error('JSON neodpovídá schématu receptu.')
        return
      }
      const data = Array.isArray(result.data) ? result.data[0] : result.data
      setForm(importToForm(data))
      setShowImport(false)
      toast.success('JSON načten — zkontroluj pole a ulož.')
    } catch {
      toast.error('Neplatný JSON.')
    }
  }

  async function copyPrompt() {
    await navigator.clipboard.writeText(buildChatGptPrompt(existingTags))
    toast.success('Prompt zkopírován do schránky.')
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        title: form.title.trim(),
        basePortions: Number(form.basePortions) || 1,
        portionLabel: form.portionLabel.trim() || 'porcí',
        notes: form.notes,
        tags: form.tags.map((t) => t.trim()).filter(Boolean),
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
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowImport((v) => !v)}
        >
          <ClipboardPaste className="h-4 w-4" />
          Importovat JSON
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={copyPrompt}>
          Zkopíruj prompt pro ChatGPT
        </Button>
      </div>

      {showImport && (
        <div className="space-y-3 rounded-xl border border-border bg-card p-4">
          <Label>Vlož JSON z ChatGPT</Label>
          <Textarea
            value={jsonPaste}
            onChange={(e) => setJsonPaste(e.target.value)}
            placeholder='{"title":"...","ingredients":[...],...}'
            className="min-h-40 font-mono text-xs"
          />
          <Button type="button" onClick={applyImport}>
            Načíst do formuláře
          </Button>
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="title">Název</Label>
            <Input
              id="title"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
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
            <Label htmlFor="tags">Štítky</Label>
            <TagMultiselect
              id="tags"
              options={existingTags}
              value={form.tags}
              onChange={(tags) => setForm({ ...form, tags })}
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
              className="grid grid-cols-[5rem_5rem_1fr_auto] gap-2"
            >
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
            <div key={idx} className="flex gap-2">
              <span className="mt-2 w-6 text-sm text-muted-foreground">
                {idx + 1}.
              </span>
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
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Zrušit
          </Button>
        </div>
      </form>
    </div>
  )
}
