'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Search, Download, Heart, X } from 'lucide-react'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { BackupImportButton } from '@/components/recipes/backup-import-button'
import { RecipePhoto } from '@/components/recipes/recipe-photo'
import { TagFilter } from '@/components/recipes/tag-filter'
import { cn, formatRecipeCount, tagChipClass } from '@/lib/utils'
import { cacheRecipeList, getCachedRecipeList } from '@/lib/offline-db'

type Tag = { id?: string; name: string; slug: string; count?: number }

type RecipeItem = {
  id: string
  title: string
  photoPath: string | null
  isFavorite?: boolean
  tags: Array<{ tag: Tag } | Tag>
  ingredientNames?: string[]
}

type Recent = {
  recipe: { id: string; title: string; photoPath: string | null }
}

function normalizeTags(recipe: RecipeItem): Tag[] {
  const out: Tag[] = []
  for (const entry of recipe.tags ?? []) {
    if (!entry || typeof entry !== 'object') continue
    const wrapped = entry as { tag?: Tag | null }
    const tag =
      wrapped.tag && typeof wrapped.tag === 'object' && wrapped.tag.slug
        ? wrapped.tag
        : (entry as Tag)
    if (!tag?.slug && !tag?.name) continue
    out.push({
      id: tag.id,
      name: tag.name,
      slug: tag.slug || tag.name
    })
  }
  return out
}

function recipeHasTag(recipe: RecipeItem, slug: string) {
  return normalizeTags(recipe).some((t) => t.slug === slug || t.name === slug)
}

function recipeHref(id: string, offline: boolean) {
  return offline
    ? `/recepty/offline?id=${encodeURIComponent(id)}`
    : `/recepty/${id}`
}

/** Full document navigation when offline so the service worker / IndexedDB path works. */
function RecipeLink({
  id,
  offline,
  className,
  children
}: {
  id: string
  offline: boolean
  className?: string
  children: React.ReactNode
}) {
  const href = recipeHref(id, offline)
  if (offline) {
    return (
      <a href={href} className={className}>
        {children}
      </a>
    )
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  )
}

export function HomeClient({
  initialRecipes,
  tags,
  recent,
  isAdmin = false,
  isLoggedIn = false
}: {
  initialRecipes: RecipeItem[]
  tags: Tag[]
  recent: Recent[]
  isAdmin?: boolean
  isLoggedIn?: boolean
}) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [recipes, setRecipes] = useState(initialRecipes)
  const [recentItems, setRecentItems] = useState(recent)
  const [offline, setOffline] = useState(false)

  // Soft-nav back from a recipe can reuse a stale RSC payload — refresh so
  // favorites + "Naposledy" match the server after visiting a recipe.
  useEffect(() => {
    router.refresh()
  }, [router])

  useEffect(() => {
    setRecipes(initialRecipes)
    setRecentItems(recent)
    cacheRecipeList(
      initialRecipes.map((r) => ({
        id: r.id,
        title: r.title,
        photoPath: r.photoPath,
        tags: normalizeTags(r),
        isFavorite: r.isFavorite,
        ingredientNames: r.ingredientNames ?? []
      }))
    ).catch(() => {})
    // Warm SW cache for the offline recipe shell (must include ?id= so we don't
    // cache the "missing id" HTML that would poison ignoreSearch fallbacks).
    if (navigator.onLine) {
      fetch('/recepty/offline?id=_shell').catch(() => {})
    }
  }, [initialRecipes, recent])

  useEffect(() => {
    function syncOnline() {
      const isOffline = !navigator.onLine
      setOffline(isOffline)
      if (!isOffline) {
        setRecipes(initialRecipes)
        return
      }
      void getCachedRecipeList().then((cached) => {
        if (cached.length) {
          setRecipes(
            cached.map((c) => ({
              id: c.id,
              title: c.title,
              photoPath: c.photoPath,
              isFavorite: c.isFavorite,
              tags: c.tags,
              ingredientNames: c.ingredientNames
            }))
          )
        }
      })
    }
    syncOnline()
    window.addEventListener('online', syncOnline)
    window.addEventListener('offline', syncOnline)
    return () => {
      window.removeEventListener('online', syncOnline)
      window.removeEventListener('offline', syncOnline)
    }
  }, [initialRecipes])

  async function removeRecent(recipeId: string) {
    const prev = recentItems
    setRecentItems((list) => list.filter((item) => item.recipe.id !== recipeId))
    try {
      const res = await fetch(`/api/recipes/${recipeId}/visit`, {
        method: 'DELETE'
      })
      if (!res.ok) throw new Error()
      router.refresh()
    } catch {
      setRecentItems(prev)
      toast.error('Nepodařilo se odebrat z naposledy.')
    }
  }

  const matchesSearchAndFavorites = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return recipes.filter((r) => {
      if (needle) {
        const inTitle = r.title.toLowerCase().includes(needle)
        const inIngredients = (r.ingredientNames ?? []).some((name) =>
          name.toLowerCase().includes(needle)
        )
        if (!inTitle && !inIngredients) return false
      }
      if (favoritesOnly && !r.isFavorite) return false
      return true
    })
  }, [recipes, q, favoritesOnly])

  const filtered = useMemo(() => {
    if (!selectedTags.length) return matchesSearchAndFavorites
    return matchesSearchAndFavorites.filter((r) =>
      selectedTags.every((s) => recipeHasTag(r, s))
    )
  }, [matchesSearchAndFavorites, selectedTags])

  const tagsWithCounts = useMemo(() => {
    return tags
      .map((tag) => {
        const otherSelected = selectedTags.filter((s) => s !== tag.slug)
        const count = matchesSearchAndFavorites.filter((r) => {
          if (!recipeHasTag(r, tag.slug)) return false
          if (
            otherSelected.length &&
            !otherSelected.every((s) => recipeHasTag(r, s))
          ) {
            return false
          }
          return true
        }).length
        return { ...tag, count }
      })
      .sort(
        (a, b) =>
          b.count - a.count ||
          a.name.localeCompare(b.name, 'cs', { sensitivity: 'base' })
      )
  }, [tags, matchesSearchAndFavorites, selectedTags])

  function toggleTag(slug: string) {
    setSelectedTags((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    )
  }

  return (
    <div className="space-y-8">
      {isLoggedIn && recentItems.length > 0 && (
        <section>
          <h2 className="font-display text-lg text-foreground">Naposledy</h2>
          <div className="mt-3 grid grid-cols-3 gap-3">
            {recentItems.map(({ recipe }) => (
              <div key={recipe.id} className="relative">
                <RecipeLink
                  id={recipe.id}
                  offline={offline}
                  className="group block rounded-xl border border-border bg-card shadow-sm transition hover:border-primary/40 hover:shadow-md"
                >
                  <div className="overflow-hidden rounded-[0.7rem]">
                    <RecipePhoto
                      title={recipe.title}
                      photoPath={recipe.photoPath}
                      className="aspect-square"
                      initialsClassName="text-2xl"
                    />
                    <p className="truncate px-2 py-2 pr-8 text-sm font-medium group-hover:text-primary">
                      {recipe.title}
                    </p>
                  </div>
                </RecipeLink>
                <button
                  type="button"
                  onClick={() => void removeRecent(recipe.id)}
                  className="absolute top-1.5 right-1.5 z-10 inline-flex size-7 items-center justify-center rounded-full border border-border bg-card/95 text-muted-foreground shadow-sm transition hover:bg-muted hover:text-foreground"
                  aria-label={`Odebrat ${recipe.title} z naposledy`}
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl text-foreground">Recepty</h1>
            <p className="text-muted-foreground">
              {formatRecipeCount(filtered.length)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {isAdmin && (
              <>
                <BackupImportButton
                  existingRecipes={recipes.map((r) => ({
                    id: r.id,
                    title: r.title,
                  }))}
                />
                <Button asChild variant="outline" size="sm">
                  <a href="/api/export">
                    <Download className="h-4 w-4" />
                    <span className="hidden sm:inline">Záloha ZIP</span>
                    <span className="sm:hidden">Záloha</span>
                  </a>
                </Button>
              </>
            )}
            <Button asChild size="sm">
              <Link
                href={
                  isLoggedIn
                    ? '/recepty/novy'
                    : `/login?callbackUrl=${encodeURIComponent('/recepty/novy')}`
                }
              >
                <span className="sm:hidden">Nový</span>
                <span className="hidden sm:inline">Nový recept</span>
              </Link>
            </Button>
          </div>
        </div>

        <TagFilter
          tags={tagsWithCounts}
          selected={selectedTags}
          onChange={setSelectedTags}
          showFavorites={isLoggedIn}
          favoritesOnly={favoritesOnly}
          onFavoritesChange={setFavoritesOnly}
        >
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Hledat název nebo surovinu…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </TagFilter>

        <div className="divide-y divide-border rounded-xl border border-border bg-card shadow-sm">
          {filtered.length === 0 ? (
            <p className="p-6 text-muted-foreground">
              Žádné recepty k zobrazení.
            </p>
          ) : (
            filtered.map((recipe) => {
              const recipeTags = normalizeTags(recipe)
              return (
                <RecipeLink
                  key={recipe.id}
                  id={recipe.id}
                  offline={offline}
                  className="flex items-center gap-4 p-4 transition hover:bg-muted/50"
                >
                  <RecipePhoto
                    title={recipe.title}
                    photoPath={recipe.photoPath}
                    className="h-14 w-14 shrink-0 rounded-lg"
                    initialsClassName="text-sm"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="flex min-w-0 items-center gap-1.5 font-medium">
                      <span className="truncate">{recipe.title}</span>
                      {recipe.isFavorite ? (
                        <Heart
                          aria-label="Oblíbené"
                          className="size-3.5 shrink-0 -translate-y-px fill-favorite text-favorite"
                        />
                      ) : null}
                    </h3>
                    {recipeTags.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {recipeTags.map((t) => {
                          const active = selectedTags.includes(t.slug)
                          return (
                            <button
                              key={t.slug}
                              type="button"
                              onClick={(e) => {
                                e.preventDefault()
                                e.stopPropagation()
                                toggleTag(t.slug)
                              }}
                              className={cn(
                                'cursor-pointer transition select-none',
                                active
                                  ? 'rounded-md border border-primary bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground'
                                  : tagChipClass
                              )}
                            >
                              {t.name}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </RecipeLink>
              )
            })
          )}
        </div>
      </section>
    </div>
  )
}
