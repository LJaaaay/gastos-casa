import {
  Droplet,
  Zap,
  Flame,
  Wifi,
  CupSoda,
  SprayCan,
  Home,
  Package,
  ShoppingCart,
  Wrench,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  droplet: Droplet,
  zap: Zap,
  flame: Flame,
  wifi: Wifi,
  "cup-soda": CupSoda,
  "spray-can": SprayCan,
  home: Home,
  package: Package,
  "shopping-cart": ShoppingCart,
  wrench: Wrench,
};

export const ICON_NAMES = Object.keys(ICONS);

export function CategoryIcon({
  name,
  className = "h-4 w-4",
}: {
  name?: string | null;
  className?: string;
}) {
  const Icon = ICONS[name ?? "package"] ?? Package;
  return <Icon className={className} aria-hidden />;
}
