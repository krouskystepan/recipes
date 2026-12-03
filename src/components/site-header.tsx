import Link from "next/link";
import { auth, signOut } from "@/lib/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { SiteNav } from "@/components/site-nav";

export async function SiteHeader() {
  const session = await auth();

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/login" });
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
          <ThemeToggle />
        )}
      </div>
    </header>
  );
}
