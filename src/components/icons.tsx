import {
  Backpack,
  Bath,
  BookOpen,
  Camera,
  Dumbbell,
  Footprints,
  GraduationCap,
  Headphones,
  House,
  Laptop,
  MapPin,
  Package,
  PlugZap,
  Shirt,
  ShoppingCart,
  Sparkles,
  Trash2,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import type { NodeKind } from "../types";

export const NODE_ICONS: Record<NodeKind, LucideIcon> = {
  home: House,
  grocery: ShoppingCart,
  college: GraduationCap,
  gym: Dumbbell,
  library: BookOpen,
  custom: MapPin,
};

const ITEM_ICONS: Record<string, LucideIcon> = {
  laptop: Laptop,
  charger: PlugZap,
  shirt: Shirt,
  shoes: Footprints,
  headphones: Headphones,
  camera: Camera,
  books: BookOpen,
  bag: Backpack,
};

export function ItemIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ITEM_ICONS[name] ?? Package;
  return <Icon className={className} />;
}

const CHORE_ICONS: Record<string, LucideIcon> = {
  utensils: Utensils,
  trash: Trash2,
  bath: Bath,
  sparkles: Sparkles,
  cart: ShoppingCart,
};

export function ChoreIcon({ name, className }: { name: string; className?: string }) {
  const Icon = CHORE_ICONS[name] ?? Sparkles;
  return <Icon className={className} />;
}
