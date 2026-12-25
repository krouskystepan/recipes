"use client";

import {
  Apple,
  Beef,
  BookOpen,
  Cake,
  Carrot,
  ChefHat,
  Cherry,
  Coffee,
  Cookie,
  Croissant,
  Egg,
  Fish,
  Flame,
  Folder,
  Gift,
  Heart,
  Home,
  IceCreamCone,
  Leaf,
  Milk,
  Moon,
  PartyPopper,
  Pizza,
  Salad,
  Sandwich,
  Snowflake,
  Soup,
  Star,
  Sun,
  Timer,
  Users,
  Utensils,
  Wheat,
  Wine,
  type LucideIcon,
} from "lucide-react";
import {
  DEFAULT_FOLDER_ICON,
  isFolderIcon,
  type FolderIconName,
} from "@/lib/folder-icons";
import { cn } from "@/lib/utils";

const ICONS: Record<FolderIconName, LucideIcon> = {
  folder: Folder,
  utensils: Utensils,
  "chef-hat": ChefHat,
  soup: Soup,
  salad: Salad,
  pizza: Pizza,
  sandwich: Sandwich,
  croissant: Croissant,
  cake: Cake,
  cookie: Cookie,
  "ice-cream": IceCreamCone,
  cherry: Cherry,
  apple: Apple,
  carrot: Carrot,
  beef: Beef,
  fish: Fish,
  egg: Egg,
  wheat: Wheat,
  coffee: Coffee,
  wine: Wine,
  milk: Milk,
  leaf: Leaf,
  flame: Flame,
  snowflake: Snowflake,
  heart: Heart,
  star: Star,
  gift: Gift,
  party: PartyPopper,
  home: Home,
  sun: Sun,
  moon: Moon,
  timer: Timer,
  book: BookOpen,
  users: Users,
};

export function FolderGlyph({
  icon,
  className,
}: {
  icon: string;
  className?: string;
}) {
  const name = isFolderIcon(icon) ? icon : DEFAULT_FOLDER_ICON;
  const Icon = ICONS[name];
  return <Icon className={cn("size-5", className)} />;
}

export { ICONS as FOLDER_ICON_COMPONENTS };
