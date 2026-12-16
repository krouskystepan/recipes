'use client'

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown, Heart, Search, Tags, X } from 'lucide-react'
import { cn } from '@/lib/utils'

type Tag = { id?: string; name: string; slug: string; count?: number }

type Props = {
  tags: Tag[]
  selected: string[]
  onChange: (slugs: string[]) => void
  showFavorites?: boolean
  favoritesOnly?: boolean
  onFavoritesChange?: (value: boolean) => void
  /** Full-width search (or similar) above the control row on mobile. */
  children?: ReactNode
  /** Sort / view toggles — sits with favorites + tags on the control row. */
  tools?: ReactNode
}

export function TagFilter({
  tags,
  selected,
  onChange,
  showFavorites = false,
  favoritesOnly = false,
  onFavoritesChange,
  children,
  tools
}: Props) {
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const selectedSet = useMemo(() => new Set(selected), [selected])

  const selectedTags = useMemo(
    () =>
      selected
        .map((slug) => tags.find((t) => t.slug === slug))
        .filter((t): t is Tag => Boolean(t)),
    [selected, tags]
  )

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return tags
    return tags.filter(
      (t) =>
        t.name.toLowerCase().includes(needle) ||
        t.slug.toLowerCase().includes(needle)
    )
  }, [tags, query])

  useEffect(() => {
    if (!open) return
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false)
        setQuery('')
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function toggle(slug: string) {
    onChange(
      selectedSet.has(slug)
        ? selected.filter((s) => s !== slug)
        : [...selected, slug]
    )
  }

  function openMenu() {
    setOpen(true)
    setQuery('')
    queueMicrotask(() => searchRef.current?.focus())
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 min-[480px]:flex-row min-[480px]:items-center">
        {children ? <div className="min-w-0 flex-1">{children}</div> : null}

        <div className="grid w-full grid-cols-2 gap-2 min-[480px]:flex min-[480px]:w-auto min-[480px]:shrink-0 min-[480px]:items-center">
          {tools}

          {showFavorites ? (
            <button
              type="button"
              onClick={() => onFavoritesChange?.(!favoritesOnly)}
              aria-pressed={favoritesOnly}
              aria-label="Oblíbené"
              title="Oblíbené"
              className={cn(
                'inline-flex h-10 min-w-0 items-center justify-center gap-1.5 rounded-md border px-3 text-xs font-medium text-favorite transition select-none',
                favoritesOnly
                  ? 'border-favorite bg-favorite text-white'
                  : 'border-favorite/40 bg-favorite/10 hover:bg-favorite/15'
              )}
            >
              <Heart
                className={cn('size-4', favoritesOnly && 'fill-current')}
              />
              <span className="hidden sm:inline">Oblíbené</span>
            </button>
          ) : null}

          {tags.length > 0 ? (
            <div ref={rootRef} className="relative min-w-0 min-[480px]:shrink-0">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={listId}
                onClick={() => (open ? setOpen(false) : openMenu())}
                className={cn(
                  'inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-md border px-3 text-xs font-medium transition select-none min-[480px]:w-auto',
                  selected.length > 0
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border bg-card text-foreground hover:bg-muted/70'
                )}
              >
                <Tags className="size-4" />
                <span className="hidden sm:inline">Štítky</span>
                <span
                  className={cn(
                    'inline-flex min-w-5 justify-center rounded-sm px-1.5 py-px tabular-nums',
                    selected.length > 0
                      ? 'bg-primary/15'
                      : 'bg-muted text-muted-foreground'
                  )}
                >
                  {selected.length}
                </span>
                <ChevronDown
                  className={cn(
                    'size-3.5 text-muted-foreground transition',
                    open && 'rotate-180'
                  )}
                />
              </button>

              {open ? (
                <div
                  id={listId}
                  role="listbox"
                  aria-multiselectable="true"
                  className="absolute top-full right-0 z-50 mt-1 w-[min(18rem,calc(100vw-2rem))] overflow-hidden rounded-md border border-border bg-card shadow-lg"
                >
                  <div className="relative border-b border-border p-2">
                    <Search className="pointer-events-none absolute top-1/2 left-4 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <input
                      ref={searchRef}
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Hledat štítek…"
                      className="h-10 w-full rounded-md border border-border bg-background pr-2 pl-8 text-base outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring md:h-8 md:text-sm"
                    />
                  </div>
                  <ul className="max-h-64 overflow-y-auto py-1">
                    {filtered.length === 0 ? (
                      <li className="px-3 py-2 text-sm text-muted-foreground">
                        Žádný štítek.
                      </li>
                    ) : (
                      filtered.map((tag) => {
                        const active = selectedSet.has(tag.slug)
                        return (
                          <li
                            key={tag.slug || tag.id || tag.name}
                            role="option"
                            aria-selected={active}
                          >
                            <button
                              type="button"
                              onClick={() => toggle(tag.slug)}
                              className={cn(
                                'flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition hover:bg-muted/70',
                                active && 'bg-muted/40 font-medium'
                              )}
                            >
                              <span
                                className={cn(
                                  'flex size-4 shrink-0 items-center justify-center rounded border',
                                  active
                                    ? 'border-primary bg-primary text-primary-foreground'
                                    : 'border-border bg-background'
                                )}
                              >
                                {active ? (
                                  <Check className="size-3" strokeWidth={3} />
                                ) : null}
                              </span>
                              <span className="min-w-0 flex-1 truncate">
                                {tag.name}
                              </span>
                              {typeof tag.count === 'number' ? (
                                <span className="shrink-0 tabular-nums text-muted-foreground">
                                  {tag.count}
                                </span>
                              ) : null}
                            </button>
                          </li>
                        )
                      })
                    )}
                  </ul>
                  {selected.length > 0 ? (
                    <div className="border-t border-border p-2">
                      <button
                        type="button"
                        onClick={() => onChange([])}
                        className="w-full rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted/70 hover:text-foreground"
                      >
                        Zrušit výběr štítků
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {selectedTags.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {selectedTags.map((tag) => (
            <button
              key={tag.slug}
              type="button"
              onClick={() => toggle(tag.slug)}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1 font-medium transition select-none',
                'border-primary bg-primary text-primary-foreground hover:bg-primary/90',
                'rounded-md border px-2 py-0.5 text-xs'
              )}
              aria-label={`Odebrat filtr ${tag.name}`}
            >
              {tag.name}
              <X className="size-3" strokeWidth={2.5} />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
