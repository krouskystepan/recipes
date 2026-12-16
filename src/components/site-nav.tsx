"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LogOut, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

type Props = {
  userName: string;
  isAdmin: boolean;
  signOutAction: () => Promise<void>;
};

export function SiteNav({ userName, isAdmin, signOutAction }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const linkClass =
    "rounded-md px-2.5 py-2 text-muted-foreground transition hover:bg-muted hover:text-foreground sm:px-3";

  return (
    <div ref={rootRef} className="flex items-center gap-1 sm:gap-2">
      {/* Desktop / tablet links */}
      <nav className="hidden items-center gap-1 text-sm md:flex md:gap-2">
        <Link href="/recepty/novy" className={linkClass}>
          Nový recept
        </Link>
        <Link href="/stitky" className={linkClass}>
          Štítky
        </Link>
        {isAdmin && (
          <Link href="/admin/uzivatele" className={linkClass}>
            Uživatelé
          </Link>
        )}
        <Link href="/ucet" className={linkClass}>
          {userName}
        </Link>
        <ThemeToggle />
        <form action={signOutAction}>
          <Button type="submit" variant="outline" size="sm">
            Odhlásit
          </Button>
        </form>
      </nav>

      {/* Mobile: a few shortcuts + menu */}
      <nav className="flex items-center gap-0.5 text-sm md:hidden">
        <Link
          href="/recepty/novy"
          className={cn(linkClass, "px-2")}
          aria-label="Nový recept"
        >
          Nový
        </Link>
        <ThemeToggle className="size-8 px-0 [&_span]:hidden" />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="size-8 px-0"
          aria-expanded={open}
          aria-label={open ? "Zavřít menu" : "Otevřít menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="size-4" /> : <Menu className="size-4" />}
        </Button>
      </nav>

      {open && (
        <div className="absolute top-full left-1/2 z-50 w-screen -translate-x-1/2 border-b border-border bg-card px-4 py-3 shadow-md md:hidden">
          <div className="mx-auto flex max-w-5xl flex-col gap-1 text-sm">
            <Link
              href="/recepty/novy"
              className={linkClass}
              onClick={() => setOpen(false)}
            >
              Nový recept
            </Link>
            <Link
              href="/stitky"
              className={linkClass}
              onClick={() => setOpen(false)}
            >
              Štítky
            </Link>
            {isAdmin && (
              <Link
                href="/admin/uzivatele"
                className={linkClass}
                onClick={() => setOpen(false)}
              >
                Uživatelé
              </Link>
            )}
            <Link
              href="/ucet"
              className={linkClass}
              onClick={() => setOpen(false)}
            >
              Účet · {userName}
            </Link>
            <form action={signOutAction} className="pt-1">
              <Button type="submit" variant="outline" size="sm" className="w-full">
                <LogOut className="size-3.5" />
                Odhlásit
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
