import * as Lucide from "lucide-react";
import type { ComponentType } from "react";
import type { LucideProps } from "lucide-react";

type IconProps = Omit<LucideProps, "name"> & {
  name: string | null | undefined;
};

/**
 * lucide-react のアイコン名（例: "Train"）を受け取り、
 * 対応するアイコンコンポーネントを描画する。
 * 未知の名前が渡された場合はフォールバックとして Circle を表示する。
 */
export function Icon({ name, ...props }: IconProps) {
  const key = name && name in Lucide ? name : "Circle";
  const Cmp = (Lucide as unknown as Record<string, ComponentType<LucideProps>>)[key];
  return <Cmp {...props} />;
}
