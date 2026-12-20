/** #329: theme preference resolution and application.
 * The stored preference is "light" | "dark" | "system". The resolved theme
 * is always "light" or "dark" — "system" defers to matchMedia.
 * Leaf module: no node:fs, no server-only APIs, so the client can import it.
 * Theme-color values mirror scripts/bica-theme.mjs (kept inline so test
 * compile chains that load progress-store.ts do not need to resolve .mjs). */

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_VALUES: readonly ThemePreference[] = ["light", "dark", "system"];

const THEME_COLOR_LIGHT = "#1E4D73";
const THEME_COLOR_DARK = "#141922";

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === "string" && THEME_VALUES.includes(value as ThemePreference);
}

/** Resolve a preference to a concrete theme. `systemDark` is the result of
 * `matchMedia("(prefers-color-scheme: dark)").matches`. */
export function resolveTheme(preference: ThemePreference, systemDark: boolean): ResolvedTheme {
  if (preference === "system") return systemDark ? "dark" : "light";
  return preference;
}

/** The theme-color meta content for a resolved theme. */
export function themeColorFor(resolved: ResolvedTheme): string {
  return resolved === "dark" ? THEME_COLOR_DARK : THEME_COLOR_LIGHT;
}
