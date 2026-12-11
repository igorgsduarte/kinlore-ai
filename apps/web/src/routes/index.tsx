import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

export const Route = createFileRoute("/")({
  component: LibraryPage,
});

function LibraryPage() {
  const { t } = useTranslation();
  return (
    <section>
      <h1 className="text-2xl font-semibold">{t("nav.library")}</h1>
      <p className="text-neutral-600">{t("app.tagline")}</p>
    </section>
  );
}
