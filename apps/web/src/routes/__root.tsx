import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Link, Outlet } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: RootLayout,
});

function RootLayout() {
  const { t } = useTranslation();
  return (
    <div className="min-h-dvh">
      <header className="flex items-center gap-6 border-b px-6 py-3">
        <span className="font-semibold">{t("app.name")}</span>
        <nav aria-label="Main" className="flex gap-4 text-sm">
          <Link to="/">{t("nav.library")}</Link>
        </nav>
      </header>
      <main className="p-6">
        <Outlet />
      </main>
    </div>
  );
}
