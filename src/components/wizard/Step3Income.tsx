import { useState } from "react";
import { Building2, Plus, Trash2 } from "lucide-react";
import { WizardLayout } from "./WizardLayout";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Button } from "@/components/ui/Button";
import { useWizardStore } from "@/stores/wizardStore";

export function Step3Income() {
  const { contacts, addContact, removeContact, next, prev } = useWizardStore();
  const [name, setName] = useState("");
  const [estimate, setEstimate] = useState("");

  function handleAdd() {
    if (!name.trim()) return;
    addContact({ name: name.trim(), monthly_estimate: estimate });
    setName("");
    setEstimate("");
  }

  return (
    <WizardLayout
      step={3}
      total={6}
      title="お金が入ってくるところ"
      subtitle="主な取引先を登録します。あとから追加できるので、今わかるものだけで大丈夫です。"
      onBack={prev}
      onNext={next}
    >
      <div className="space-y-6">
        <div className="rounded-lg border border-border bg-surface p-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="contact_name">取引先の名前</Label>
              <Input
                id="contact_name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例: 株式会社〇〇"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact_estimate">だいたいの月収（任意）</Label>
              <Input
                id="contact_estimate"
                value={estimate}
                onChange={(e) => setEstimate(e.target.value)}
                placeholder="例: 300000"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <Button variant="secondary" onClick={handleAdd} disabled={!name.trim()}>
              <Plus size={16} />
              追加する
            </Button>
          </div>
        </div>

        {contacts.length > 0 && (
          <div>
            <div className="text-sm font-medium text-text mb-2">登録済み</div>
            <ul className="space-y-2">
              {contacts.map((c, i) => (
                <li
                  key={i}
                  className="flex items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <Building2 size={16} />
                  </div>
                  <div className="flex-1">
                    <div className="font-medium text-text">{c.name}</div>
                    {c.monthly_estimate && (
                      <div className="text-xs text-text-muted tabular">
                        月収の目安: ¥
                        {Number(c.monthly_estimate).toLocaleString("ja-JP")}
                      </div>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeContact(i)}
                    aria-label="削除"
                  >
                    <Trash2 size={16} />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </WizardLayout>
  );
}
