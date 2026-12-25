import en from "../i18n/en.json";

// Display strings (requirements.md 7, 8.5). The Domain Core returns codes; this file holds the text.
export type Messages = Readonly<Record<string, string>>;

export const messages: Messages = en as Messages;

export function message(dictionary: Messages, key: string, params: Readonly<Record<string, string>> = {}): string {
  const template = dictionary[key];
  if (template === undefined) return key;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => params[name] ?? match);
}
