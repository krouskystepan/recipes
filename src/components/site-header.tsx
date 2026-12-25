import Link from "next/link";
import { auth, signOut } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { SiteNav } from "@/components/site-nav";

export async function SiteHeader() {
  const session = await auth();

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <header className="relative border-b border-border/80 bg-card/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <Link
          href="/"
          className="shrink-0 font-display text-xl tracking-tight text-foreground"
        >
          Recepty
        </Link>
        {session?.user ? (
          <SiteNav
            userName={session.user.name}
            isAdmin={session.user.role === "ADMIN"}
            signOutAction={signOutAction}
          />
        ) : (
          <div className="flex items-center gap-2">
            <Link
              href="/slozky"
              className="rounded-md px-2.5 py-2 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              Složky
            </Link>
            <ThemeToggle />
            <Button asChild variant="outline" size="sm">
              <Link href="/login">Přihlásit se</Link>
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}
