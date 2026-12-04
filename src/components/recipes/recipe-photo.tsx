import { cn, recipeInitials } from "@/lib/utils";

export function RecipePhoto({
  title,
  photoPath,
  className,
  initialsClassName,
}: {
  title: string;
  photoPath: string | null;
  className?: string;
  initialsClassName?: string;
}) {
  if (photoPath) {
    return (
      <div className={cn("relative overflow-hidden bg-muted", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/api/uploads/${photoPath}`}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex items-center justify-center overflow-hidden bg-primary/15 text-primary",
        className,
      )}
      aria-hidden
    >
      <span
        className={cn(
          "font-display font-semibold tracking-wide select-none",
          initialsClassName,
        )}
      >
        {recipeInitials(title)}
      </span>
    </div>
  );
}
