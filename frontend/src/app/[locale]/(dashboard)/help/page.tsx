import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/dashboard/page-header";
import { UserGuide } from "@/components/help/user-guide";
import type { Locale } from "@/i18n";
import { guideEdition, splitGuide } from "@/lib/user-guide";

/**
 * The user guide, for every signed-in member. The text lives in
 * `src/content/help/<edition>.md` and its screenshots in `public/help/guide/`;
 * `outputFileTracingIncludes` in `next.config.ts` ships the markdown with the
 * standalone build.
 */
export default async function HelpPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const t = await getTranslations("help");
  const markdown = await readFile(
    join(process.cwd(), "src", "content", "help", `${guideEdition(locale)}.md`),
    "utf8",
  );

  return (
    <div className="flex w-full flex-1 flex-col gap-6">
      <PageHeader title={t("title")} description={t("description")} />
      <UserGuide sections={splitGuide(markdown)} />
    </div>
  );
}
