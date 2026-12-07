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
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, available: true },
  { label: "Point of Sale", href: "/pos", icon: ShoppingBag, available: true },
  { label: "Products", href: "/products", icon: Package, available: true },
  { label: "Inventory", href: "/inventory", icon: Boxes, available: true },
  { label: "Production", href: "/production", icon: Factory, available: true },
  { label: "Purchasing", href: "/purchases", icon: Truck, available: true },
  { label: "Expenses", href: "/expenses", icon: Receipt, available: false },
  { label: "Cash & Shifts", href: "/cash", icon: Wallet, available: true },
  { label: "Accounting", href: "/accounting", icon: BookOpen, available: false },
  { label: "Reports", href: "/reports", icon: BarChart3, available: false },
  { label: "Users", href: "/users", icon: Users, available: true },
  { label: "Settings", href: "/settings", icon: Settings, available: false },
];