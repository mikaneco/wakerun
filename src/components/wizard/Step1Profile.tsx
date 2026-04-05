import { WizardLayout } from "./WizardLayout";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { useWizardStore } from "@/stores/wizardStore";

export function Step1Profile() {
  const { user_name, business_type, setProfile, next } = useWizardStore();

  const canProceed = user_name.trim().length > 0;

  return (
    <WizardLayout
      step={1}
      total={6}
      title="はじめまして！"
      subtitle="まずは、あなたのことを少し教えてください。"
      hideBack
      onNext={next}
      nextDisabled={!canProceed}
    >
      <div className="space-y-5 max-w-md">
        <div className="space-y-2">
          <Label htmlFor="user_name">お名前</Label>
          <Input
            id="user_name"
            value={user_name}
            onChange={(e) => setProfile(e.target.value, business_type)}
            placeholder="例: 田中 太郎"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="business_type">お仕事の内容</Label>
          <Input
            id="business_type"
            value={business_type}
            onChange={(e) => setProfile(user_name, e.target.value)}
            placeholder="例: Webデザイナー、プログラマー、ライター"
          />
          <p className="text-xs text-text-muted">
            あとから設定画面で変更できます。
          </p>
        </div>
      </div>
    </WizardLayout>
  );
}
