import { type Lang, LOCALES } from "./config";
import type { MessageTree } from "./define";
import { namespaces } from "./messages";

type Namespaces = typeof namespaces;
type Dict = { [N in keyof Namespaces]: Namespaces[N]["en"] };

/** Every dotted path that ends in a string, e.g. "shop.title". */
type Leaves<T, Prefix extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${Prefix}${K}` : Leaves<T[K], `${Prefix}${K}.`>;
}[keyof T & string];

export type MessageKey = Leaves<Dict>;
export type Vars = Record<string, string | number>;

const pluralRules: Partial<Record<Lang, Intl.PluralRules>> = {};

function lookup(lang: Lang, key: string): string | undefined {
  const [ns, ...path] = key.split(".");
  let node: string | MessageTree | undefined = (namespaces as Record<string, { en: MessageTree; am: MessageTree }>)[ns]?.[
    lang
  ];
  for (const part of path) {
    if (node === undefined || typeof node === "string") return undefined;
    node = node[part];
  }
  return typeof node === "string" ? node : undefined;
}

export function translate(lang: Lang, key: MessageKey, vars?: Vars): string {
  let text = lookup(lang, key) ?? lookup("en", key) ?? key;

  if (text.includes("|") && vars && typeof vars.count === "number") {
    const forms = text.split("|");
    const rules = (pluralRules[lang] ??= new Intl.PluralRules(LOCALES[lang]));
    text = rules.select(vars.count) === "one" ? forms[0] : (forms[1] ?? forms[0]);
  }
  if (vars) {
    text = text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
  }
  return text;
}
