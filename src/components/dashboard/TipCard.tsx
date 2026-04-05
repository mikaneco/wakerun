import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Lightbulb, X } from "lucide-react";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import {
  buildAdviceContext,
  dismissAdvice,
  evaluateAdvice,
  type Advice,
} from "@/lib/advice";
import { useSessionStore } from "@/stores/sessionStore";

export function TipCard() {
  const settings = useSessionStore((s) => s.settings);
  const [tips, setTips] = useState<Advice[] | null>(null);

  async function load() {
    if (!settings) return;
    const ctx = await buildAdviceContext(settings);
    setTips(evaluateAdvice(ctx).slice(0, 3));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings]);

  async function handleDismiss(key: string) {
    await dismissAdvice(key);
    setTips((prev) => prev?.filter((t) => t.key !== key) ?? null);
  }

  if (tips === null) return null;
  if (tips.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <Lightbulb size={18} className="text-primary" />
        <CardTitle>今日のヒント</CardTitle>
      </CardHeader>
      <CardBody className="pt-0 space-y-3">
        {tips.map((tip) => (
          <div
            key={tip.key}
            className="group rounded-lg bg-primary-soft p-3 text-sm text-text relative"
          >
            <button
              type="button"
              onClick={() => handleDismiss(tip.key)}
              className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-md text-text-muted opacity-0 group-hover:opacity-100 hover:bg-white transition-opacity"
              aria-label="閉じる"
              title="もう表示しない"
            >
              <X size={14} />
            </button>
            <div className="pr-6">{tip.message}</div>
            {tip.action && (
              <Link
                to={tip.action.link}
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                {tip.action.label}
                <ArrowRight size={12} />
              </Link>
            )}
          </div>
        ))}
      </CardBody>
    </Card>
  );
}
