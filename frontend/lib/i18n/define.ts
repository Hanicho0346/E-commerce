export type MessageTree = { [key: string]: string | MessageTree };

/**
 * Declare one namespace of UI text in both languages. The Amharic object must
 * have exactly the same keys as the English one, so a missing or misspelled
 * translation fails the type check instead of showing up blank in the UI.
 *
 * Conventions:
 * - `{name}` placeholders are filled from the `vars` passed to `t()`.
 * - "one form|other form" picks a plural form by `vars.count`
 *   (Amharic usually needs just one form, with no `|`).
 */
export function defineMessages<T extends MessageTree>(messages: { en: T; am: NoInfer<T> }) {
  return messages;
}
