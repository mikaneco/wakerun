import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Breadcrumb } from "./Breadcrumb";

export function AppLayout() {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-bg">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        <div className="border-b border-border bg-surface px-8 py-4">
          <Breadcrumb />
        </div>
        <div className="px-8 py-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
