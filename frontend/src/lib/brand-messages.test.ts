import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";

import { brandMessages, icuLiteral } from "./brand-messages";
import { APP_NAME } from "@/lib/constants";

const catalog = {
  welcome: { title: "Welcome to AgenticOS" },
  widget: "Set window.AgenticOSContext before AgenticOS loads",
  madeWith: "Made with <name>AgenticOS</name>",
};

describe("brandMessages", () => {
  it("leaves the catalog as written when the deployment set no name", () => {
    expect(brandMessages(catalog, APP_NAME)).toBe(catalog);
  });

  it("names the deployment in every nested sentence, but not inside an identifier", () => {
    const branded = brandMessages(catalog, "Nexa");
    expect(branded).toEqual({
      welcome: { title: "Welcome to Nexa" },
      widget: "Set window.AgenticOSContext before Nexa loads",
      madeWith: "Made with <name>Nexa</name>",
    });
  });

  it("keeps a name with ICU syntax in it literal", () => {
    const name = "Bob's {AI} <Hub> #1";
    const messages = brandMessages(catalog, name) as typeof catalog;
    const t = createTranslator({ locale: "en", messages });
    expect(t("welcome.title")).toBe(`Welcome to ${name}`);
    expect(icuLiteral("a'b")).toBe("a''b");
  });
});
