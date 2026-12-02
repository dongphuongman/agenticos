import { locales, offeredLocales, defaultLocale, type Locale } from "./lib/locales";

// Imported and re-exported rather than declared here: `next.config.ts` needs the
// same list. Fifty modules import these from `@/i18n`, so the name stays. The
// request configuration next-intl loads is `src/i18n-request.ts`.
export { locales, offeredLocales, defaultLocale, type Locale };

export function getLocaleLabel(locale: Locale): string {
  const labels: Record<Locale, string> = {
    en: "English",
    pl: "Polski",
    de: "Deutsch",
    tr: "Türkçe",
    fr: "Français",
    nl: "Nederlands",
    pt: "Português",
    uk: "Українська",
    // i18n-exempt: invariant native language autonym, as with the other language names.
    vi: "Tiếng Việt",
  };
  return labels[locale];
}

export function getLocaleFlag(locale: Locale): string {
  const flags: Record<Locale, string> = {
    en: "🇬🇧",
    pl: "🇵🇱",
    de: "🇩🇪",
    tr: "🇹🇷",
    fr: "🇫🇷",
    nl: "🇳🇱",
    pt: "🇧🇷",
    uk: "🇺🇦",
    vi: "🇻🇳",
  };
  return flags[locale];
}
