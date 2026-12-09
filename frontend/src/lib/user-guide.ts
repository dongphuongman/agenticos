/**
 * The in-app user guide: which edition a locale reads, and the guide cut into
 * its `##` sections so the page can draw a table of contents that links to them.
 */

/** The editions written so far. Every other locale reads the English one. */
export type GuideEdition = "en" | "vi";

export interface GuideSection {
  /** Anchor the table of contents links to: `section-1`, `section-2`, … */
  id: string;
  /** The `##` heading's text, as the table of contents shows it. */
  heading: string;
  /** The section's markdown, its own `##` heading included. */
  markdown: string;
}

export function guideEdition(locale: string): GuideEdition {
  return locale === "vi" ? "vi" : "en";
}

/**
 * Split the guide at its `##` headings. The leading `#` title and anything
 * before the first section are dropped - the page header carries the title. A
 * `##` inside a fenced code block is code, not a heading.
 */
export function splitGuide(markdown: string): GuideSection[] {
  const parts: { heading: string; lines: string[] }[] = [];
  let fenced = false;
  for (const line of markdown.split("\n")) {
    if (line.startsWith("```")) fenced = !fenced;
    if (!fenced && line.startsWith("## ")) {
      parts.push({ heading: line.slice(3).trim(), lines: [line] });
    } else {
      parts.at(-1)?.lines.push(line);
    }
  }
  return parts.map(({ heading, lines }, index) => ({
    id: `section-${index + 1}`,
    heading,
    markdown: lines.join("\n").trim(),
  }));
}
