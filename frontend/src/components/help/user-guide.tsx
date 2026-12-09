"use client";

import { useTranslations } from "next-intl";

import { MarkdownContent } from "@/components/chat/markdown-content";
import type { GuideSection } from "@/lib/user-guide";

/**
 * The guide's body: a table of contents and the sections it links to. On a
 * wide screen the contents stay beside the text; on a narrow one they sit
 * above it, so the guide never needs a second column the phone does not have.
 */
export function UserGuide({ sections }: { sections: GuideSection[] }) {
  const t = useTranslations("help");

  return (
    <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
      <nav
        aria-label={t("contents")}
        className="bg-card shrink-0 rounded-lg border p-4 lg:sticky lg:top-4 lg:w-64"
      >
        <p className="text-muted-foreground mb-2 text-xs font-medium tracking-wide uppercase">
          {t("contents")}
        </p>
        <ol className="space-y-1 text-sm">
          {sections.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className="hover:bg-control-hover block rounded-md px-2 py-1 transition-colors"
              >
                {section.heading}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="max-w-3xl min-w-0 flex-1 space-y-10">
        {sections.map((section) => (
          <section key={section.id} id={section.id} className="scroll-mt-4">
            <MarkdownContent content={section.markdown} />
          </section>
        ))}
      </div>
    </div>
  );
}
