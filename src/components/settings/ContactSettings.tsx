import { useEffect, useState } from "react";
import { Building2, Pencil, Plus, Store, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { cn } from "@/lib/cn";
import { toast } from "@/stores/toastStore";
import {
  deleteContact,
  insertContact,
  isContactInUse,
  listContacts,
  updateContact,
} from "@/lib/db";
import type { Contact, ContactType } from "@/types";

interface FormState {
  id?: number;
  name: string;
  type: ContactType;
  memo: string;
}

const emptyForm: FormState = { name: "", type: "client", memo: "" };

export function ContactSettings() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [form, setForm] = useState<FormState | null>(null);

  async function refresh() {
    setContacts(await listContacts());
  }

  useEffect(() => {
    refresh();
  }, []);

  function startAdd() {
    setForm({ ...emptyForm });
  }

  function startEdit(c: Contact) {
    setForm({
      id: c.id,
      name: c.name,
      type: c.type,
      memo: c.memo ?? "",
    });
  }

  async function handleSave() {
    if (!form || !form.name.trim()) return;
    if (form.id) {
      await updateContact({
        id: form.id,
        name: form.name.trim(),
        type: form.type,
        memo: form.memo.trim() || null,
      });
    } else {
      await insertContact({
        name: form.name.trim(),
        type: form.type,
        memo: form.memo.trim() || undefined,
      });
    }
    setForm(null);
    await refresh();
  }

  async function handleDelete(c: Contact) {
    const inUse = await isContactInUse(c.id);
    if (inUse) {
      toast("この取引先は使用中です", {
        tone: "info",
        description: "過去の記録で使われているため削除できません。",
      });
      return;
    }
    const ok = await confirmDialog({
      title: `「${c.name}」を削除しますか？`,
      confirmLabel: "削除する",
      tone: "danger",
    });
    if (!ok) return;
    await deleteContact(c.id);
    await refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="text-sm text-text-muted">
          お客さんや支払い先を登録しておくと、記帳がスムーズになります。
        </div>
        {!form && (
          <Button variant="secondary" onClick={startAdd}>
            <Plus size={16} />
            取引先を追加
          </Button>
        )}
      </div>

      {form && (
        <Card>
          <CardBody className="space-y-4 max-w-xl">
            <div className="space-y-2">
              <Label htmlFor="ct_name">名前</Label>
              <Input
                id="ct_name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="例: 株式会社〇〇"
              />
            </div>
            <div className="space-y-2">
              <Label>種類</Label>
              <div className="grid grid-cols-2 gap-2 max-w-sm">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, type: "client" })}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-3 py-2.5",
                    form.type === "client"
                      ? "border-primary bg-primary-soft text-primary"
                      : "border-border bg-surface text-text hover:bg-sidebar-hover",
                  )}
                >
                  <Building2 size={16} />
                  <span className="text-sm font-medium">お客さん</span>
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, type: "vendor" })}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-3 py-2.5",
                    form.type === "vendor"
                      ? "border-primary bg-primary-soft text-primary"
                      : "border-border bg-surface text-text hover:bg-sidebar-hover",
                  )}
                >
                  <Store size={16} />
                  <span className="text-sm font-medium">支払い先</span>
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ct_memo">メモ（任意）</Label>
              <Input
                id="ct_memo"
                value={form.memo}
                onChange={(e) => setForm({ ...form, memo: e.target.value })}
                placeholder="例: 月末締め翌月末払い"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setForm(null)}>
                キャンセル
              </Button>
              <Button onClick={handleSave} disabled={!form.name.trim()}>
                {form.id ? "変更を保存" : "追加する"}
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardBody className="p-0">
          {contacts.length === 0 ? (
            <div className="py-10 text-center text-sm text-text-muted">
              まだ取引先が登録されていません。
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {contacts.map((c) => {
                const Icon = c.type === "client" ? Building2 : Store;
                return (
                  <li key={c.id} className="flex items-center gap-3 px-5 py-3.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                      <Icon size={16} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-text truncate">{c.name}</div>
                      <div className="text-xs text-text-muted truncate">
                        {c.type === "client" ? "お客さん" : "支払い先"}
                        {c.memo ? ` ・ ${c.memo}` : ""}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => startEdit(c)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-sidebar-hover"
                      aria-label="編集"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(c)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-negative-soft hover:text-negative"
                      aria-label="削除"
                    >
                      <Trash2 size={16} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
