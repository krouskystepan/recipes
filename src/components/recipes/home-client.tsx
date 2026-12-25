'use client'

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Search,
  Download,
  Heart,
  X,
  LayoutList,
  LayoutGrid,
  ArrowDownAZ,
  Clock,
  FolderPlus
} from 'lucide-react'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { BackupImportButton } from '@/components/recipes/backup-import-button'
import { RecipePhoto } from '@/components/recipes/recipe-photo'
import { TagFilter } from '@/components/recipes/tag-filter'
import { FolderRow } from '@/components/folders/folder-row'
import type { FolderSummary } from '@/lib/folder-types'
import { downloadFromApi } from '@/lib/download'
import {
  RECIPE_SORT_EVENT,
  RECIPE_SORT_KEY,
  readRecipeSort,
  syncRecipeSortCookie,
  writeRecipeSort,
  type RecipeSort
} from '@/lib/recipe-sort'
import {
  RECIPE_VIEW_EVENT,
  RECIPE_VIEW_KEY,
  readRecipeView,
  syncRecipeViewCookie,
  writeRecipeView,
  type RecipeView
} from '@/lib/recipe-view'
import {
  cn,
  formatFolderCount,
  formatRecipeCount,
  tagChipClass
} from '@/lib/utils'
import { cacheRecipeList, getCachedRecipeList } from '@/lib/offline-db'

function subscribeRecipeView(onStoreChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === RECIPE_VIEW_KEY || e.key === null) onStoreChange()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener(RECIPE_VIEW_EVENT, onStoreChange)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(RECIPE_VIEW_EVENT, onStoreChange)
  }
}

function subscribeRecipeSort(onStoreChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === RECIPE_SORT_KEY || e.key === null) onStoreChange()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener(RECIPE_SORT_EVENT, onStoreChange)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(RECIPE_SORT_EVENT, onStoreChange)
  }
}

function subscribeOnline(onStoreChange: () => void) {
  window.addEventListener('online', onStoreChange)
  window.addEventListener('offline', onStoreChange)
  return () => {
    window.removeEventListener('online', onStoreChange)
    window.removeEventListener('offline', onStoreChange)
  }
}

type Tag = { id?: string; name: string; slug: string; count?: number }

type RecipeItem = {
  id: string
  title: string
  photoPath: string | null
  updatedAt?: string
  isFavorite?: boolean
  tags: Array<{ tag: Tag } | Tag>
  ingredientNames?: string[]
  folderNames?: string[]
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
  folders = [],
  recent,
  initialView = 'list',
  initialSort = 'updated',
  isAdmin = false,
  isLoggedIn = false
}: {
  initialRecipes: RecipeItem[]
  tags: Tag[]
  folders?: FolderSummary[]
  recent: Recent[]
  initialView?: RecipeView
  initialSort?: RecipeSort
  isAdmin?: boolean
  isLoggedIn?: boolean
}) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [offlineRecipes, setOfflineRecipes] = useState<RecipeItem[] | null>(
    null
  )
  const [dismissedRecentIds, setDismissedRecentIds] = useState<string[]>([])
  const [recentSnapshot, setRecentSnapshot] = useState(recent)
  const offline = useSyncExternalStore(
    subscribeOnline,
    () => !navigator.onLine,
    () => false
  )
  const view = useSyncExternalStore(
    subscribeRecipeView,
    readRecipeView,
    () => initialView
  )
  const sort = useSyncExternalStore(
    subscribeRecipeSort,
    readRecipeSort,
    () => initialSort
  )

  // Keep cookies in sync so the next SSR render matches localStorage (no flash).
  useEffect(() => {
    syncRecipeViewCookie()
    syncRecipeSortCookie()
  }, [])

  // Reset optimistic recent removals when server data refreshes.
  if (recent !== recentSnapshot) {
    setRecentSnapshot(recent)
    setDismissedRecentIds([])
  }

  const recipes =
    offline && offlineRecipes?.length ? offlineRecipes : initialRecipes
  const recentItems = recent.filter(
    (item) => !dismissedRecentIds.includes(item.recipe.id)
  )

  // Soft-nav back from a recipe can reuse a stale RSC payload — refresh so
  // favorites + "Naposledy" match the server after visiting a recipe.
  useEffect(() => {
    router.refresh()
  }, [router])

  useEffect(() => {
    cacheRecipeList(
      initialRecipes.map((r) => ({
        id: r.id,
        title: r.title,
        photoPath: r.photoPath,
        updatedAt: r.updatedAt,
        tags: normalizeTags(r),
        isFavorite: r.isFavorite,
        ingredientNames: r.ingredientNames ?? [],
        folderNames: r.folderNames ?? []
      }))
    ).catch(() => {})
    // Warm SW cache for the offline recipe shell (must include ?id= so we don't
    // cache the "missing id" HTML that would poison ignoreSearch fallbacks).
    if (navigator.onLine) {
      fetch('/recepty/offline?id=_shell').catch(() => {})
    }
  }, [initialRecipes])

  useEffect(() => {
    if (!offline) return
    let cancelled = false
    void getCachedRecipeList().then((cached) => {
      if (cancelled || !cached.length) return
      setOfflineRecipes(
        cached.map((c) => ({
          id: c.id,
          title: c.title,
          photoPath: c.photoPath,
          updatedAt: c.updatedAt,
          isFavorite: c.isFavorite,
          tags: c.tags,
          ingredientNames: c.ingredientNames,
          folderNames: c.folderNames
        }))
      )
    })
    return () => {
      cancelled = true
    }
  }, [offline])

  async function removeRecent(recipeId: string) {
    setDismissedRecentIds((ids) =>
      ids.includes(recipeId) ? ids : [...ids, recipeId]
    )
    try {
      const res = await fetch(`/api/recipes/${recipeId}/visit`, {
        method: 'DELETE'
      })
      if (!res.ok) throw new Error()
      router.refresh()
    } catch {
      setDismissedRecentIds((ids) => ids.filter((id) => id !== recipeId))
      toast.error('Nepodařilo se odebrat z naposledy.')
    }
  }

  const matchesSearchAndFavorites = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase('cs')
    return recipes.filter((r) => {
      if (needle) {
        const inTitle = r.title.toLocaleLowerCase('cs').includes(needle)
        const inIngredients = (r.ingredientNames ?? []).some((name) =>
          name.toLocaleLowerCase('cs').includes(needle)
        )
        const inFolders = (r.folderNames ?? []).some((name) =>
          name.toLocaleLowerCase('cs').includes(needle)
        )
        if (!inTitle && !inIngredients && !inFolders) return false
      }
      if (favoritesOnly && !r.isFavorite) return false
      return true
    })
  }, [recipes, q, favoritesOnly])

  const filtered = useMemo(() => {
    const base = !selectedTags.length
      ? matchesSearchAndFavorites
      : matchesSearchAndFavorites.filter((r) =>
          selectedTags.every((s) => recipeHasTag(r, s))
        )
    const list = [...base]
    if (sort === 'title') {
      list.sort((a, b) =>
        a.title.localeCompare(b.title, 'cs', { sensitivity: 'base' })
      )
    } else {
      list.sort((a, b) => {
        const ta = a.updatedAt ? Date.parse(a.updatedAt) : 0
        const tb = b.updatedAt ? Date.parse(b.updatedAt) : 0
        return (
          tb - ta ||
          a.title.localeCompare(b.title, 'cs', { sensitivity: 'base' })
        )
      })
    }
    return list
  }, [matchesSearchAndFavorites, selectedTags, sort])

  const visibleFolders = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase('cs')
    if (needle) {
      return folders.filter((folder) =>
        folder.name.toLocaleLowerCase('cs').includes(needle)
      )
    }
    return [...folders]
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
      .slice(0, 3)
  }, [folders, q])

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
                  className="group block overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-colors hover:bg-muted/50"
                >
                  <RecipePhoto
                    title={recipe.title}
                    photoPath={recipe.photoPath}
                    className="aspect-square"
                    initialsClassName="text-2xl"
                  />
                  <p className="truncate px-2 py-2 pr-8 text-sm font-medium group-hover:text-primary">
                    {recipe.title}
                  </p>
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

      {folders.length > 0 || isLoggedIn ? (
        <section className="space-y-3">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-lg text-foreground">Složky</h2>
              <p className="text-sm text-muted-foreground">
                {q.trim()
                  ? formatFolderCount(visibleFolders.length)
                  : 'Společné složky s recepty'}
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/slozky">
                <FolderPlus className="size-4" />
                {isLoggedIn ? 'Spravovat' : 'Zobrazit'}
              </Link>
            </Button>
          </div>
          {visibleFolders.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <p className="text-sm text-muted-foreground">
                {folders.length === 0
                  ? isLoggedIn
                    ? 'Zatím tu nejsou složky. Vytvoř první a přidej do ní recepty.'
                    : 'Zatím tu nejsou žádné složky.'
                  : 'Žádná složka neodpovídá hledání.'}
              </p>
              {folders.length === 0 && isLoggedIn ? (
                <Button asChild size="sm" className="mt-3">
                  <Link href="/slozky">Nová složka</Link>
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
              {visibleFolders.map((folder, index) => (
                <FolderRow
                  key={folder.id}
                  folder={folder}
                  className={index > 0 ? 'border-t border-border' : undefined}
                />
              ))}
            </div>
          )}
        </section>
      ) : null}

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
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
                    title: r.title
                  }))}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    void downloadFromApi(
                      '/api/export',
                      'recepty-backup.zip'
                    ).catch(() => {
                      toast.error('Zálohu se nepodařilo stáhnout.')
                    })
                  }}
                >
                  <Download className="h-4 w-4" />
                  <span className="hidden min-[400px]:inline sm:hidden">
                    Záloha
                  </span>
                  <span className="hidden sm:inline">Záloha ZIP</span>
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
          tools={
            <>
              <div
                role="group"
                aria-label="Řazení receptů"
                className="inline-flex h-10 w-full min-w-0 items-stretch rounded-lg border border-border bg-muted/60 p-0.5 min-[480px]:w-auto"
              >
                <button
                  type="button"
                  aria-label="Abecedně"
                  title="Abecedně"
                  aria-pressed={sort === 'title'}
                  onClick={() => writeRecipeSort('title')}
                  className={cn(
                    'inline-flex flex-1 items-center justify-center rounded-md px-2.5 transition min-[480px]:flex-none',
                    sort === 'title'
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <ArrowDownAZ className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label="Podle úpravy"
                  title="Naposledy upravené"
                  aria-pressed={sort === 'updated'}
                  onClick={() => writeRecipeSort('updated')}
                  className={cn(
                    'inline-flex flex-1 items-center justify-center rounded-md px-2.5 transition min-[480px]:flex-none',
                    sort === 'updated'
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Clock className="size-4" />
                </button>
              </div>
              <div
                role="group"
                aria-label="Zobrazení receptů"
                className="inline-flex h-10 w-full min-w-0 items-stretch rounded-lg border border-border bg-muted/60 p-0.5 min-[480px]:w-auto"
              >
                <button
                  type="button"
                  aria-label="Seznam"
                  aria-pressed={view === 'list'}
                  onClick={() => writeRecipeView('list')}
                  className={cn(
                    'inline-flex flex-1 items-center justify-center rounded-md px-2.5 transition min-[480px]:flex-none',
                    view === 'list'
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <LayoutList className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label="Dlaždice"
                  aria-pressed={view === 'tiles'}
                  onClick={() => writeRecipeView('tiles')}
                  className={cn(
                    'inline-flex flex-1 items-center justify-center rounded-md px-2.5 transition min-[480px]:flex-none',
                    view === 'tiles'
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <LayoutGrid className="size-4" />
                </button>
              </div>
            </>
          }
        >
          <div className="relative min-w-0">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Hledat recept, surovinu nebo složku…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </TagFilter>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <p className="text-muted-foreground">Žádné recepty k zobrazení.</p>
          </div>
        ) : view === 'tiles' ? (
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3">
            {filtered.map((recipe) => {
              const recipeTags = normalizeTags(recipe)
              return (
                <RecipeLink
                  key={recipe.id}
                  id={recipe.id}
                  offline={offline}
                  className="group block overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-colors hover:bg-muted/50"
                >
                  <RecipePhoto
                    title={recipe.title}
                    photoPath={recipe.photoPath}
                    className="aspect-16/10 min-[480px]:aspect-square"
                    initialsClassName="text-2xl sm:text-3xl"
                  />
                  <div className="space-y-1.5 p-3">
                    <h3 className="flex min-w-0 items-center gap-1.5 text-base font-medium">
                      <span className="truncate group-hover:text-primary">
                        {recipe.title}
                      </span>
                      {recipe.isFavorite ? (
                        <Heart
                          aria-label="Oblíbené"
                          className="size-3.5 shrink-0 -translate-y-px fill-favorite text-favorite"
                        />
                      ) : null}
                    </h3>
                    {recipeTags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {recipeTags.slice(0, 3).map((t) => {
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
            })}
          </div>
        ) : (
          <div className="divide-y divide-border rounded-xl border border-border bg-card shadow-sm">
            {filtered.map((recipe) => {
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
            })}
          </div>
        )}
      </section>
    </div>
  )
}
