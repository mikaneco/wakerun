import { NavLink } from "react-router-dom";
import {
  BarChart3,
  FileText,
  Home,
  NotebookPen,
  Receipt,
  Settings,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { useSessionStore } from "@/stores/sessionStore";

interface MenuItem {
  label: string;
  to: string;
  icon: LucideIcon;
}

const MENU: MenuItem[] = [
  { label: "ホーム", to: "/", icon: Home },
  { label: "お金の記録", to: "/entries", icon: NotebookPen },
  { label: "請求書", to: "/invoices", icon: Receipt },
  { label: "レポート", to: "/reports", icon: BarChart3 },
  { label: "確定申告", to: "/tax-return", icon: FileText },
  { label: "設定", to: "/settings", icon: Settings },
];

export function Sidebar() {
  const settings = useSessionStore((s) => s.settings);

  return (
    <aside className="w-60 shrink-0 border-r border-border bg-sidebar-bg flex flex-col">
      <div className="flex items-center gap-2 px-5 py-5 border-b border-border">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-fg">
          <Wallet size={18} strokeWidth={2.25} />
        </div>
        <div>
          <div className="text-base font-bold text-text leading-none">Wakerun</div>
          <div className="text-xs text-text-muted mt-1">
            {settings?.user_name ? `${settings.user_name} さん` : "フリーランスの会計"}
          </div>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-1">
        {MENU.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-sidebar-active text-primary"
                    : "text-text hover:bg-sidebar-hover",
                )
              }
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-border px-5 py-3 text-xs text-text-muted">
        v0.1.0
      </div>
    </aside>
  );
}
