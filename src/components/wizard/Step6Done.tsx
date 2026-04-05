import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, FileText, NotebookPen, PlusCircle } from "lucide-react";
import { WizardLayout } from "./WizardLayout";
import { Button } from "@/components/ui/Button";
import { useWizardStore } from "@/stores/wizardStore";
import { useSessionStore } from "@/stores/sessionStore";
import {
  getSettings,
  insertAccount,
  insertContact,
  listCategories,
  setCategoryVisibility,
  updateSettings,
} from "@/lib/db";

export function Step6Done() {
  const navigate = useNavigate();
  const wizard = useWizardStore();
  const setSettings = useSessionStore((s) => s.setSettings);
  const [committing, setCommitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function finish() {
    setCommitting(true);
    setError(null);
    try {
      // カテゴリの可視性差分は書き込み前に計算しておく
      // （tauri-plugin-sql は内部でコネクションプールを使うため、
      //   BEGIN 中に別コネクションから SELECT すると "database is locked" になる）
      const all = await listCategories();
      const expenseCategories = all.filter((c) => c.type === "expense");
      const visibilityChanges: Array<{ id: number; visible: boolean }> = [];
      for (const c of expenseCategories) {
        const visible = wizard.selectedCategoryIds.has(c.id);
        if ((c.is_visible === 1) !== visible) {
          visibilityChanges.push({ id: c.id, visible });
        }
      }

      const thisYear = new Date().getFullYear();

      // 1. settings
      await updateSettings({
        user_name: wizard.user_name,
        business_type: wizard.business_type,
        tax_filing_type: wizard.tax_filing_type,
        fiscal_year: thisYear,
      });

      // 2. contacts
      for (const c of wizard.contacts) {
        await insertContact({ name: c.name, type: "client" });
      }

      // 3. accounts
      for (const a of wizard.accounts) {
        await insertAccount({ name: a.name, type: a.type });
      }

      // 4. カテゴリ可視性の更新
      for (const ch of visibilityChanges) {
        await setCategoryVisibility(ch.id, ch.visible);
      }

      // セッションに最新 settings を反映
      const fresh = await getSettings();
      setSettings(fresh);
      wizard.reset();
      navigate("/", { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setCommitting(false);
    }
  }

  return (
    <WizardLayout
      step={6}
      total={6}
      title="準備完了です"
      subtitle="あとはお金を受け取ったり使ったりしたときに、記録するだけです。"
      onBack={wizard.prev}
      hideNext
    >
      <div className="space-y-6">
        <div className="rounded-lg border border-positive/30 bg-positive-soft p-5 flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-positive text-white">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <div className="font-semibold text-text">セットアップ完了！</div>
            <div className="text-sm text-text-muted mt-1">
              Wakerunの使い方はとてもシンプルです。
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <StepCard
            n={1}
            icon={<PlusCircle size={18} />}
            title="受け取ったら記録"
            description="お客さんから報酬が入ったら「受け取ったお金」で記録します。"
          />
          <StepCard
            n={2}
            icon={<NotebookPen size={18} />}
            title="使ったら記録"
            description="仕事のために使ったお金は「使ったお金」で記録します。"
          />
          <StepCard
            n={3}
            icon={<FileText size={18} />}
            title="年末に申告"
            description="年末になったら確定申告メニューから書類を作成できます。"
          />
        </div>

        <div className="rounded-lg bg-primary-soft p-4 text-sm text-text">
          毎日じゃなくても大丈夫。週に1回まとめて記録しても問題ありません。
        </div>

        {error && (
          <div className="rounded-lg border border-negative/30 bg-negative-soft p-4 text-sm text-negative">
            うまくいきませんでした。もう一度お試しください。({error})
          </div>
        )}

        <div className="flex justify-end">
          <Button size="lg" onClick={finish} disabled={committing}>
            {committing ? "保存中..." : "Wakerunを始める"}
            <ArrowRight size={16} />
          </Button>
        </div>
      </div>
    </WizardLayout>
  );
}

function StepCard({
  n,
  icon,
  title,
  description,
}: {
  n: number;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <div className="flex items-center gap-2 text-primary">
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-soft text-xs font-bold">
          {n}
        </div>
        {icon}
      </div>
      <div className="mt-3 font-semibold text-text">{title}</div>
      <div className="mt-1 text-xs text-text-muted">{description}</div>
    </div>
  );
}
