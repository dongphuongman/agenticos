import { getRequestConfig } from "next-intl/server";

import { defaultLocale, locales, type Locale } from "@/lib/locales";
import { brandMessages, type Messages } from "@/lib/brand-messages";
import { readBranding } from "@/lib/branding-server";

import en from "../messages/en.json";

/*
 * The request configuration `next.config.ts` hands to next-intl. Kept apart from
 * `src/i18n.ts`, which client components import for the locale list: this file
 * reads the deployment's branding from the backend, and that must never reach a
 * browser bundle.
 */

/**
 * One locale's catalog, with English underneath it.
 *
 * English is the source language: every string in the product is written there
 * first, and a translation arrives later or not at all. Without a fallback that gap
 * is a hard failure - `next-intl` renders the key itself and reports an error for a
 * message the locale is missing - so shipping a feature in English would break the
 * Polish UI until somebody translated it, which is exactly the wrong incentive.
 *
 * Merged rather than duplicated. A locale's catalog holds the strings that have
 * actually been translated and nothing else, so there is no second copy of nine
 * hundred English sentences to keep in step - and `frontend/scripts/check-i18n.ts`
 * only has to hold one catalog complete.
 */
export function withEnglishUnderneath(messages: Messages): Messages {
  const merge = (base: Messages, over: Messages): Messages => {
    const merged: Messages = { ...base };
    for (const [key, value] of Object.entries(over)) {
      const beneath = merged[key];
      if (typeof value === "object" && typeof beneath === "object") {
        merged[key] = merge(beneath, value);
      } else {
        merged[key] = value;
      }
    }
    return merged;
  };
  return merge(en as Messages, messages);
}

export default getRequestConfig(async ({ requestLocale }) => {
  let locale = await requestLocale;

  if (!locale || !locales.includes(locale as Locale)) {
    locale = defaultLocale;
  }

  const messages = (await import(`../messages/${locale}.json`)).default as Messages;
  const { appName } = await readBranding();
  return { locale, messages: brandMessages(withEnglishUnderneath(messages), appName) };
});
