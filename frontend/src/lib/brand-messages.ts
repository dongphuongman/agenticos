/**
 * The catalog with the product's name replaced by this deployment's.
 *
 * About a hundred sentences name the product - "Welcome to AgenticOS", "Install
 * AgenticOS as an app" - in every locale. Threading the name through each of them
 * as an argument would touch every call site and every translation, and the next
 * sentence written would forget it. So the catalog is rewritten once, on the server,
 * when it is loaded for a request: a deployment renamed under Settings → Identity
 * reads its own name everywhere, and one that never set a name reads the catalog
 * as written.
 *
 * Only the whole word is replaced, so an identifier that starts with it -
 * `window.AgenticOSContext` - is left alone. The name is escaped for ICU, because
 * an apostrophe or a brace in it would otherwise be read as syntax.
 */

import { APP_NAME } from "@/lib/constants";

export type Messages = { [key: string]: string | Messages };

const PRODUCT = /\bAgenticOS\b/g;

/** `name` as literal text inside an ICU message. */
export function icuLiteral(name: string): string {
  return name.replace(/'/g, "''").replace(/[{}<>]/g, (special) => `'${special}'`);
}

/** `messages` naming `appName` instead of the product, or untouched when it is the built-in. */
export function brandMessages(messages: Messages, appName: string): Messages {
  if (appName === APP_NAME) return messages;
  const literal = icuLiteral(appName);
  const rename = (node: Messages): Messages =>
    Object.fromEntries(
      Object.entries(node).map(([key, value]) => [
        key,
        typeof value === "string" ? value.replace(PRODUCT, () => literal) : rename(value),
      ]),
    );
  return rename(messages);
}
