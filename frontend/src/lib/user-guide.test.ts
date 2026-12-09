import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { guideEdition, splitGuide } from "./user-guide";

const ROOT = join(import.meta.dirname, "..", "..");
const read = (edition: string) =>
  readFileSync(join(ROOT, "src", "content", "help", `${edition}.md`), "utf8");

describe("guideEdition", () => {
  it("reads the Vietnamese guide in Vietnamese and the English one everywhere else", () => {
    expect(guideEdition("vi")).toBe("vi");
    expect(guideEdition("en")).toBe("en");
    expect(guideEdition("de")).toBe("en");
    expect(guideEdition("pl")).toBe("en");
  });
});

describe("splitGuide", () => {
  it("cuts at level-two headings, drops the title and keeps a fenced ## as code", () => {
    const sections = splitGuide(
      "# Title\n\nIntro\n\n## 1. One\n\nBody\n\n```\n## not a heading\n```\n\n## 2. Two\n\nMore\n",
    );
    expect(sections.map((s) => [s.id, s.heading])).toEqual([
      ["section-1", "1. One"],
      ["section-2", "2. Two"],
    ]);
    expect(sections[0]?.markdown).toContain("## not a heading");
    expect(sections[1]?.markdown).toBe("## 2. Two\n\nMore");
  });

  it.each(["en", "vi"])("finds the twelve sections of the %s guide", (edition) => {
    expect(splitGuide(read(edition))).toHaveLength(12);
  });

  it.each(["en", "vi"])("ships every screenshot the %s guide shows", (edition) => {
    const images = [...read(edition).matchAll(/\]\((\/help\/guide\/[^)\s]+)\)/g)].map(
      (m) => m[1] ?? "",
    );
    expect(images.length).toBeGreaterThan(0);
    for (const image of images) expect(existsSync(join(ROOT, "public", image))).toBe(true);
  });
});
