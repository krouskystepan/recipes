import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl text-foreground">Stránka nenalezena</h1>
      <p className="text-muted-foreground">
        Tahle stránka neexistuje, nebo už byla smazána.
      </p>
      <Button asChild variant="outline">
        <Link href="/">Zpět na recepty</Link>
      </Button>
    </div>
  );
}
