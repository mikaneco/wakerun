import { useEffect, useState } from "react";
import { Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Icon } from "@/lib/icon";
import { cn } from "@/lib/cn";
import { toast } from "@/stores/toastStore";
import {
  deleteCategory,
  insertCategory,
  isCategoryInUse,
  listCategories,
  setCategoryVisibility,
} from "@/lib/db";
import type { Category } from "@/types";

// 追加時に選べる lucide アイコン候補
const ICON_CHOICES = [
  "Train",
  "Smartphone",
  "Building2",
  "Zap",
  "Package",
  "BookOpen",
  "Utensils",
  "Users",
  "Mail",
  "HeartHandshake",
  "Megaphone",
  "Car",
  "Plane",
  "Hammer",
  "Briefcase",
  "ShoppingBag",
  "Coffee",
  "Globe",
  "MoreHorizontal",
];

export function CategorySettings() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newIcon, setNewIcon] = useState("Package");

  async function refresh() {
    const all = await listCategories();
    setCategories(all);
  }

  useEffect(() => {
    refresh();
  }, []);

  const filtered = categories.filter((c) => c.type === kind);

  async function toggleVisibility(c: Category) {
    await setCategoryVisibility(c.id, c.is_visible !== 1);
    await refresh();
  }

  async function handleAdd() {
    if (!newName.trim()) return;
    const code = `custom_${Date.now()}`;
    await insertCategory({
      code,
      official_name: newName.trim(),
      friendly_name: newName.trim(),
      description: newDesc.trim() || null,
      type: kind,
      icon: newIcon,
    });
    setNewName("");
    setNewDesc("");
    setNewIcon("Package");
    setShowAdd(false);
    await refresh();
  }

  async function handleDelete(c: Category) {
    if (c.is_default === 1) {
      toast("デフォルトのカテゴリは削除できません", {
        tone: "info",
        description: "表示 / 非表示で切り替えてください。",
      });
      return;
    }
    const inUse = await isCategoryInUse(c.id);
    if (inUse) {
      toast("このカテゴリは使用中です", {
        tone: "info",
        description: "過去の記録で使われているため削除できません。非表示に変更してください。",
      });
      return;
    }
    const ok = await confirmDialog({
      title: `「${c.friendly_name}」を削除しますか？`,
      confirmLabel: "削除する",
      tone: "danger",
    });
    if (!ok) return;
    await deleteCategory(c.id);
    toast("カテゴリを削除しました", { tone: "success" });
    await refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex gap-1 rounded-lg border border-border bg-surface p-1">
          <button
            type="button"
            onClick={() => setKind("expense")}
            className={cn(
              "px-3 py-1.5 rounded-md text-xs font-medium",
              kind === "expense"
                ? "bg-primary-soft text-primary"
                : "text-text-muted",
            )}
          >
            使ったお金
          </button>
          <button
            type="button"
            onClick={() => setKind("income")}
            className={cn(
              "px-3 py-1.5 rounded-md text-xs font-medium",
              kind === "income"
                ? "bg-primary-soft text-primary"
                : "text-text-muted",
            )}
          >
            受け取ったお金
          </button>
        </div>
        <Button variant="secondary" onClick={() => setShowAdd((v) => !v)}>
          <Plus size={16} />
          カテゴリを追加
        </Button>
      </div>

      {showAdd && (
        <Card>
          <CardBody className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new_name">カテゴリの名前</Label>
              <Input
                id="new_name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="例: サブスク費用"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new_desc">説明（任意）</Label>
              <Input
                id="new_desc"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="例: 動画・音楽・ソフトウェアの月額料金"
              />
            </div>
            <div className="space-y-2">
              <Label>アイコン</Label>
              <div className="grid grid-cols-8 md:grid-cols-10 gap-2">
                {ICON_CHOICES.map((name) => {
                  const selected = newIcon === name;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setNewIcon(name)}
                      className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-lg border transition-colors",
                        selected
                          ? "border-primary bg-primary-soft text-primary"
                          : "border-border text-text-muted hover:bg-sidebar-hover",
                      )}
                      aria-label={name}
                    >
                      <Icon name={name} size={18} />
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setShowAdd(false)}>
                キャンセル
              </Button>
              <Button onClick={handleAdd} disabled={!newName.trim()}>
                追加する
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardBody className="p-0">
          <ul className="divide-y divide-border">
            {filtered.map((c) => {
              const visible = c.is_visible === 1;
              return (
                <li
                  key={c.id}
                  className={cn(
                    "flex items-center gap-3 px-5 py-3",
                    !visible && "opacity-60",
                  )}
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface border border-border text-primary">
                    <Icon name={c.icon} size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-text truncate">
                      {c.friendly_name}
                    </div>
                    {c.description && (
                      <div className="text-xs text-text-muted truncate">
                        {c.description}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleVisibility(c)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-sidebar-hover"
                    aria-label={visible ? "非表示にする" : "表示する"}
                    title={visible ? "非表示にする" : "表示する"}
                  >
                    {visible ? <Eye size={16} /> : <EyeOff size={16} />}
                  </button>
                  {c.is_default === 0 && (
                    <button
                      type="button"
                      onClick={() => handleDelete(c)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-negative-soft hover:text-negative"
                      aria-label="削除"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </CardBody>
      </Card>
    </div>
  );
}
