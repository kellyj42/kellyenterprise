import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Boxes,
  Factory,
  Truck,
  Receipt,
  Wallet,
  BookOpen,
  GraduationCap,
  BarChart3,
  Settings,
  Users,
  LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  available: boolean;
  ownerOnly?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, available: true },
  { label: "Point of Sale", href: "/pos", icon: ShoppingBag, available: true },
  { label: "Products", href: "/products", icon: Package, available: true },
  { label: "Inventory", href: "/inventory", icon: Boxes, available: true },
  { label: "Production", href: "/production", icon: Factory, available: true },
  { label: "Purchasing", href: "/purchases", icon: Truck, available: true },
  { label: "Expenses", href: "/expenses", icon: Receipt, available: true },
  { label: "Cash & Shifts", href: "/cash", icon: Wallet, available: true },
  { label: "Accounting", href: "/accounting", icon: BookOpen, available: true },
  { label: "Reports", href: "/reports", icon: BarChart3, available: true },
  { label: "Owner's Knowledge Centre", href: "/knowledge", icon: GraduationCap, available: true, ownerOnly: true },
  { label: "Users", href: "/users", icon: Users, available: true },
  { label: "Settings", href: "/settings", icon: Settings, available: true },
];
