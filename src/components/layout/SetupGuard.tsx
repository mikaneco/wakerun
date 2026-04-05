import { Navigate } from "react-router-dom";
import { type ReactNode } from "react";
import { useSessionStore } from "@/stores/sessionStore";

export function SetupGuard({ children }: { children: ReactNode }) {
  const isCompleted = useSessionStore((s) => s.isSetupCompleted());
  if (!isCompleted) {
    return <Navigate to="/setup" replace />;
  }
  return <>{children}</>;
}
