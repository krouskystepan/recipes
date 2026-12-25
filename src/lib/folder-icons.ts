export const FOLDER_ICONS = [
  "folder",
  "utensils",
  "chef-hat",
  "soup",
  "salad",
  "pizza",
  "sandwich",
  "croissant",
  "cake",
  "cookie",
  "ice-cream",
  "cherry",
  "apple",
  "carrot",
  "beef",
  "fish",
  "egg",
  "wheat",
  "coffee",
  "wine",
  "milk",
  "leaf",
  "flame",
  "snowflake",
  "heart",
  "star",
  "gift",
  "party",
  "home",
  "sun",
  "moon",
  "timer",
  "book",
  "users",
] as const;

export type FolderIconName = (typeof FOLDER_ICONS)[number];

export const DEFAULT_FOLDER_ICON: FolderIconName = "folder";

export function isFolderIcon(value: string): value is FolderIconName {
  return (FOLDER_ICONS as readonly string[]).includes(value);
}

export function parseFolderIcon(value: unknown): FolderIconName {
  return typeof value === "string" && isFolderIcon(value)
    ? value
    : DEFAULT_FOLDER_ICON;
}

export function normalizeFolderName(name: string) {
  return name.trim().replace(/\s+/g, " ");
}

export function folderNameKey(name: string) {
  return normalizeFolderName(name).toLocaleLowerCase("cs");
}
