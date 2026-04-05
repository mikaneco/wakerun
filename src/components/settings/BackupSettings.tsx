import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Clock,
  Download,
  FileJson,
  FileSpreadsheet,
  HardDrive,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import {
  exportTransactionsCsv,
  exportWakerunFile,
  importWakerunFile,
} from "@/lib/export";
import { getSettings, resetAllData } from "@/lib/db";
import {
  createManualBackup,
  listBackupFiles,
  type BackupFileInfo,
} from "@/lib/autoBackup";
import { useSessionStore } from "@/stores/sessionStore";
import { useWizardStore } from "@/stores/wizardStore";
import { toast } from "@/stores/toastStore";

export function BackupSettings() {
  const setSettings = useSessionStore((s) => s.setSettings);
  const loadSettings = useSessionStore((s) => s.loadSettings);
  const resetWizard = useWizardStore((s) => s.reset);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [showReset, setShowReset] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [backupFiles, setBackupFiles] = useState<BackupFileInfo[]>([]);
  const CONFIRM_PHRASE = "初期化します";

  async function refreshBackupList() {
    const files = await listBackupFiles();
    setBackupFiles(files);
  }

  useEffect(() => {
    refreshBackupList();
  }, []);

  async function handleManualBackup() {
    setBusy(true);
    try {
      const { filename } = await createManualBackup();
      toast("バックアップを作成しました", {
        tone: "success",
        description: filename,
      });
      await refreshBackupList();
    } catch (e) {
      toast("バックアップに失敗しました", {
        tone: "error",
        description: e instanceof Error ? e.message : String(e),
      });
    }
    setBusy(false);
  }

  async function handleReset() {
    if (confirmText !== CONFIRM_PHRASE) return;
    setBusy(true);
    try {
      await resetAllData();
      resetWizard();
      await loadSettings();
      setMessage(null);
      setShowReset(false);
      setConfirmText("");
      navigate("/setup", { replace: true });
    } catch (e) {
      setMessage(
        "初期化に失敗しました。" + (e instanceof Error ? e.message : ""),
      );
      setBusy(false);
    }
  }

  async function handleCsv() {
    setBusy(true);
    try {
      await exportTransactionsCsv();
      toast("CSV をダウンロードしました", {
        tone: "success",
        description: "ダウンロードフォルダを確認してください",
      });
    } catch (e) {
      toast("書き出しに失敗しました", {
        tone: "error",
        description: e instanceof Error ? e.message : String(e),
      });
    }
    setBusy(false);
  }

  async function handleWakerunExport() {
    setBusy(true);
    try {
      await exportWakerunFile();
      toast(".wakerun ファイルをダウンロードしました", {
        tone: "success",
        description: "大切に保管してください",
      });
    } catch (e) {
      toast("書き出しに失敗しました", {
        tone: "error",
        description: e instanceof Error ? e.message : String(e),
      });
    }
    setBusy(false);
  }

  async function handleImport(file: File) {
    const ok = await confirmDialog({
      title: "バックアップを取り込みますか？",
      description: "今のデータはすべて上書きされます。元に戻せません。",
      confirmLabel: "取り込む",
      tone: "danger",
    });
    if (!ok) return;
    setBusy(true);
    try {
      const text = await file.text();
      await importWakerunFile(text);
      const fresh = await getSettings();
      setSettings(fresh);
      toast("バックアップを取り込みました", { tone: "success" });
    } catch (e) {
      toast("取り込みに失敗しました", {
        tone: "error",
        description: e instanceof Error ? e.message : String(e),
      });
    }
    setBusy(false);
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardBody className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary shrink-0">
            <AlertTriangle size={18} />
          </div>
          <div className="text-sm text-text">
            <div className="font-semibold">データを安全に保管しましょう</div>
            <p className="text-text-muted mt-1">
              Wakerunのデータはこの PC の中だけに保存されています。PC が壊れたり買い替えたりする時に備えて、定期的にバックアップを取りましょう。
            </p>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-4">
          <div>
            <div className="font-semibold text-text">書き出す（エクスポート）</div>
            <p className="text-sm text-text-muted mt-1">
              外付けハードディスクやクラウドストレージに保管しておくと安心です。
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleWakerunExport}
              disabled={busy}
              className="flex items-start gap-3 rounded-lg border border-border bg-surface p-4 text-left hover:border-primary hover:shadow-card transition-all disabled:opacity-50"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary shrink-0">
                <FileJson size={20} />
              </div>
              <div>
                <div className="font-semibold text-text">.wakerun で書き出す</div>
                <div className="text-xs text-text-muted mt-1">
                  すべてのデータを丸ごと保存します。別の PC への引っ越しにも使えます。
                </div>
              </div>
              <Download
                size={16}
                className="ml-auto shrink-0 text-text-muted"
              />
            </button>

            <button
              type="button"
              onClick={handleCsv}
              disabled={busy}
              className="flex items-start gap-3 rounded-lg border border-border bg-surface p-4 text-left hover:border-primary hover:shadow-card transition-all disabled:opacity-50"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-positive-soft text-positive shrink-0">
                <FileSpreadsheet size={20} />
              </div>
              <div>
                <div className="font-semibold text-text">CSV で書き出す</div>
                <div className="text-xs text-text-muted mt-1">
                  Excel や他の会計ソフトで開ける形式です。取引の一覧のみを書き出します。
                </div>
              </div>
              <Download
                size={16}
                className="ml-auto shrink-0 text-text-muted"
              />
            </button>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-4">
          <div>
            <div className="font-semibold text-text">取り込む（インポート）</div>
            <p className="text-sm text-text-muted mt-1">
              以前書き出した .wakerun ファイルからデータを復元できます。今のデータは上書きされます。
            </p>
          </div>
          <label className="block">
            <input
              type="file"
              accept=".wakerun,application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImport(f);
                e.target.value = "";
              }}
            />
            <span
              className={
                "inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-text cursor-pointer hover:bg-sidebar-hover" +
                (busy ? " opacity-50" : "")
              }
            >
              <Upload size={16} />
              バックアップを選ぶ
            </span>
          </label>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-3">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary shrink-0">
              <HardDrive size={18} />
            </div>
            <div className="flex-1">
              <div className="font-semibold text-text">
                自動バックアップ（アプリ内保存）
              </div>
              <div className="text-xs text-text-muted mt-1">
                アプリ起動時に 1 日 1 回、Wakerun のデータをアプリ内のフォルダに自動保存します。最新 3 世代まで保持。
              </div>
            </div>
            <button
              type="button"
              onClick={handleManualBackup}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text hover:bg-sidebar-hover disabled:opacity-50"
            >
              <Clock size={12} />
              今すぐ
            </button>
          </div>

          {backupFiles.length === 0 ? (
            <div className="rounded-lg bg-bg p-3 text-xs text-text-muted text-center">
              まだバックアップはありません
            </div>
          ) : (
            <ul className="space-y-1 text-xs">
              {backupFiles.map((f) => (
                <li
                  key={f.name}
                  className="flex items-center gap-2 rounded bg-bg px-3 py-2"
                >
                  <HardDrive size={12} className="text-text-muted shrink-0" />
                  <span className="font-mono text-text truncate flex-1">
                    {f.name}
                  </span>
                  {f.isAuto && (
                    <span className="text-[10px] text-primary bg-primary-soft px-1.5 py-0.5 rounded">
                      自動
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}

          <div className="text-[10px] text-text-muted">
            ※ このバックアップはアプリ内に保存されるもので、PC
            が壊れた場合には使えません。PC 買い替えや壊れた時に備えて、上の「.wakerun
            で書き出す」で外付けストレージやクラウドに定期的にコピーしておきましょう。
          </div>
        </CardBody>
      </Card>

      {message && (
        <div className="rounded-lg bg-primary-soft p-3 text-sm text-text">
          {message}
        </div>
      )}

      <div className="pt-6 border-t border-border" />

      <Card className="border-negative/30">
        <CardBody className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-negative-soft text-negative shrink-0">
              <AlertTriangle size={18} />
            </div>
            <div className="text-sm text-text">
              <div className="font-semibold">危険な操作</div>
              <p className="text-text-muted mt-1">
                データを完全に初期化すると、記録・口座・取引先・カテゴリの変更内容・固定資産・控除・AI 設定などがすべて消えます。元に戻すことはできません。実行する前に必ず .wakerun ファイルとしてバックアップを取ってください。
              </p>
            </div>
          </div>

          {!showReset ? (
            <div className="flex justify-end">
              <Button variant="danger" onClick={() => setShowReset(true)}>
                <Trash2 size={16} />
                データを完全に初期化する
              </Button>
            </div>
          ) : (
            <div className="rounded-lg border border-negative/40 bg-negative-soft p-4 space-y-3">
              <div className="text-sm text-text">
                本当に初期化しますか？ 続行する場合は下のボックスに
                <strong className="mx-1 font-bold text-negative">
                  {CONFIRM_PHRASE}
                </strong>
                と入力してください。
              </div>
              <div className="space-y-2">
                <Label htmlFor="reset_confirm" className="sr-only">
                  確認
                </Label>
                <Input
                  id="reset_confirm"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder={CONFIRM_PHRASE}
                  autoFocus
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setShowReset(false);
                    setConfirmText("");
                  }}
                >
                  キャンセル
                </Button>
                <Button
                  variant="danger"
                  onClick={handleReset}
                  disabled={busy || confirmText !== CONFIRM_PHRASE}
                >
                  <Trash2 size={16} />
                  {busy ? "初期化中..." : "本当に初期化する"}
                </Button>
              </div>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
