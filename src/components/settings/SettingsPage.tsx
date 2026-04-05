import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import {
  Boxes,
  FileSpreadsheet,
  HardDriveDownload,
  Landmark,
  Percent,
  Receipt,
  Repeat,
  Sparkles,
  Tags,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { ProfileSettings } from "./ProfileSettings";
import { CategorySettings } from "./CategorySettings";
import { AccountSettings } from "./AccountSettings";
import { ContactSettings } from "./ContactSettings";
import { AllocationSettings } from "./AllocationSettings";
import { FixedAssetSettings } from "./FixedAssetSettings";
import { RecurringSettings } from "./RecurringSettings";
import { CsvImportSettings } from "./CsvImportSettings";
import { InvoiceIssuerSettings } from "./InvoiceIssuerSettings";
import { AiSettings } from "./AiSettings";
import { BackupSettings } from "./BackupSettings";

interface SettingsMenuItem {
  to: string;
  label: string;
  description: string;
  icon: LucideIcon;
}

const MENU: SettingsMenuItem[] = [
  {
    to: "profile",
    label: "基本情報",
    description: "氏名・住所・申告タイプなど",
    icon: User,
  },
  {
    to: "categories",
    label: "カテゴリの編集",
    description: "経費・収入の分類",
    icon: Tags,
  },
  {
    to: "accounts",
    label: "口座の管理",
    description: "銀行・カード・現金",
    icon: Landmark,
  },
  {
    to: "contacts",
    label: "取引先",
    description: "お客さん・支払い先",
    icon: Users,
  },
  {
    to: "allocation",
    label: "プライベートと仕事の分け方",
    description: "家事按分ルール",
    icon: Percent,
  },
  {
    to: "fixed-assets",
    label: "固定資産",
    description: "減価償却する資産の台帳",
    icon: Boxes,
  },
  {
    to: "recurring",
    label: "定期取引",
    description: "毎月の固定費・固定収入を自動化",
    icon: Repeat,
  },
  {
    to: "csv-import",
    label: "CSV インポート",
    description: "銀行・カード明細の一括取込",
    icon: FileSpreadsheet,
  },
  {
    to: "invoice-issuer",
    label: "請求書 発行者情報",
    description: "インボイス登録番号・振込先",
    icon: Receipt,
  },
  {
    to: "ai",
    label: "AI アシスタント",
    description: "API 連携の設定",
    icon: Sparkles,
  },
  {
    to: "backup",
    label: "データのバックアップ",
    description: "エクスポートと初期化",
    icon: HardDriveDownload,
  },
];

export function SettingsPage() {
  return (
    <div className="max-w-6xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-text">設定</h1>
        <p className="text-sm text-text-muted mt-1">
          Wakerunの使い方に合わせて、各種情報を変更できます。
        </p>
      </div>

      <div className="flex gap-6 items-start">
        <aside className="w-64 shrink-0">
          <nav className="space-y-1">
            {MENU.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      "flex items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
                      isActive
                        ? "bg-primary-soft text-primary"
                        : "text-text hover:bg-sidebar-hover",
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <div
                        className={cn(
                          "flex h-8 w-8 items-center justify-center rounded-md shrink-0",
                          isActive
                            ? "bg-primary text-white"
                            : "bg-sidebar-hover text-text-muted",
                        )}
                      >
                        <Icon size={16} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold truncate">
                          {item.label}
                        </div>
                        <div
                          className={cn(
                            "text-xs truncate",
                            isActive ? "text-primary/70" : "text-text-muted",
                          )}
                        >
                          {item.description}
                        </div>
                      </div>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </aside>

        <main className="flex-1 min-w-0">
          <Routes>
            <Route index element={<Navigate to="profile" replace />} />
            <Route path="profile" element={<ProfileSettings />} />
            <Route path="categories" element={<CategorySettings />} />
            <Route path="accounts" element={<AccountSettings />} />
            <Route path="contacts" element={<ContactSettings />} />
            <Route path="allocation" element={<AllocationSettings />} />
            <Route path="fixed-assets" element={<FixedAssetSettings />} />
            <Route path="recurring" element={<RecurringSettings />} />
            <Route path="csv-import" element={<CsvImportSettings />} />
            <Route
              path="invoice-issuer"
              element={<InvoiceIssuerSettings />}
            />
            <Route path="ai" element={<AiSettings />} />
            <Route path="backup" element={<BackupSettings />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
