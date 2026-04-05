import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import {
  deleteDeduction,
  insertDeduction,
  listDeductions,
} from "@/lib/db";
import type { Deduction, DeductionType } from "@/types";

const yen = (n: number) => `¥${n.toLocaleString("ja-JP")}`;

const DEDUCTION_TYPES: {
  key: DeductionType;
  label: string;
  hint: string;
}[] = [
  {
    key: "social_insurance",
    label: "社会保険料",
    hint: "国民健康保険・国民年金の支払い",
  },
  { key: "life_insurance", label: "生命保険料", hint: "上限 12 万円" },
  {
    key: "earthquake_insurance",
    label: "地震保険料",
    hint: "上限 5 万円",
  },
  { key: "ideco", label: "iDeCo", hint: "個人型確定拠出年金の掛け金" },
  {
    key: "small_biz_mutual",
    label: "小規模企業共済",
    hint: "掛け金は全額控除対象",
  },
  { key: "medical", label: "医療費", hint: "年間 10 万円を超えた分" },
  { key: "donation", label: "寄付金", hint: "ふるさと納税など" },
  { key: "spouse", label: "配偶者控除", hint: "38 万円 / 48 万円" },
  { key: "dependent", label: "扶養控除", hint: "38 万円 / 人" },
];

export function DeductionInput({ year }: { year: number }) {
  const [items, setItems] = useState<Deduction[]>([]);
  const [adding, setAdding] = useState<DeductionType | null>(null);
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");

  async function refresh() {
    setItems(await listDeductions(year));
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year]);

  async function handleAdd() {
    if (!adding) return;
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) return;
    await insertDeduction({
      fiscal_year: year,
      type: adding,
      amount: n,
      memo: memo.trim() || null,
    });
    setAdding(null);
    setAmount("");
    setMemo("");
    await refresh();
  }

  async function handleDelete(id: number) {
    await deleteDeduction(id);
    await refresh();
  }

  const totalByType = new Map<string, number>();
  for (const it of items) {
    totalByType.set(it.type, (totalByType.get(it.type) ?? 0) + it.amount);
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="font-semibold text-text">控除（税金の割引）の入力</div>
        <p className="text-sm text-text-muted mt-1">
          該当するものがあれば入力してください。控除が多いほど税金が安くなります。
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {DEDUCTION_TYPES.map((dt) => {
          const total = totalByType.get(dt.key) ?? 0;
          const itemsOfType = items.filter((i) => i.type === dt.key);
          const isAdding = adding === dt.key;
          return (
            <Card key={dt.key}>
              <CardBody className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-text">{dt.label}</div>
                    <div className="text-xs text-text-muted mt-0.5">
                      {dt.hint}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold tabular text-text">
                      {yen(total)}
                    </div>
                  </div>
                </div>
                {itemsOfType.length > 0 && (
                  <ul className="space-y-1">
                    {itemsOfType.map((it) => (
                      <li
                        key={it.id}
                        className="flex items-center gap-2 text-xs text-text-muted"
                      >
                        <span className="tabular">{yen(it.amount)}</span>
                        {it.memo && <span>・ {it.memo}</span>}
                        <button
                          type="button"
                          onClick={() => handleDelete(it.id)}
                          className="ml-auto flex h-6 w-6 items-center justify-center rounded hover:bg-negative-soft hover:text-negative"
                          aria-label="削除"
                        >
                          <Trash2 size={12} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {isAdding ? (
                  <div className="space-y-2 pt-2 border-t border-border">
                    <div className="space-y-1">
                      <Label htmlFor={`amt_${dt.key}`}>金額</Label>
                      <Input
                        id={`amt_${dt.key}`}
                        type="number"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className="tabular"
                        placeholder="例: 240000"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`memo_${dt.key}`}>メモ（任意）</Label>
                      <Input
                        id={`memo_${dt.key}`}
                        value={memo}
                        onChange={(e) => setMemo(e.target.value)}
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setAdding(null)}
                      >
                        キャンセル
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleAdd}
                        disabled={!amount}
                      >
                        追加
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setAdding(dt.key)}
                  >
                    <Plus size={14} />
                    追加する
                  </Button>
                )}
              </CardBody>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
