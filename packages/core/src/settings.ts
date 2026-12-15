import { diagnostic, type Diagnostic } from "./diagnostics.js";

/** OpenAPI versions `generate` will emit. The first is the default. */
export const OPENAPI_VERSIONS = ["3.0.3", "3.1"] as const;
export type OpenApiVersion = (typeof OPENAPI_VERSIONS)[number];

export const LAYOUTS = ["numbered", "plain"] as const;
export type Layout = (typeof LAYOUTS)[number];

export const ENUM_SUFFIX_MODES = ["off", "warn", "error"] as const;
export type EnumSuffixMode = (typeof ENUM_SUFFIX_MODES)[number];

/** Settings from `combspec.json`, overridable from the command line. See docs/roadmap.md, Settings. */
export interface Settings {
  layout: Layout;
  enumSuffix: EnumSuffixMode;
  openapi: OpenApiVersion;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = { layout: "numbered", enumSuffix: "warn", openapi: "3.0.3" };

/** The optional settings file at the API's root. */
export const SETTINGS_FILE = "combspec.json";

const ALLOWED: { [K in keyof Settings]: readonly string[] } = {
  layout: LAYOUTS,
  enumSuffix: ENUM_SUFFIX_MODES,
  openapi: OPENAPI_VERSIONS,
};

function isKey(key: string): key is keyof Settings {
  return Object.prototype.hasOwnProperty.call(ALLOWED, key);
}

/** The 1-based line on which `"key"` first appears, for diagnostics; 1 when not found. */
function lineOf(text: string, key: string): number {
  const index = text.indexOf(`"${key}"`);
  return index < 0 ? 1 : text.slice(0, index).split("\n").length;
}

export interface SettingsResult {
  /** Only the settings the file sets; merge over DEFAULT_SETTINGS. */
  settings: Partial<Settings>;
  diagnostics: Diagnostic[];
}

/** Reads `combspec.json`. Codes CS102 (invalid file or value) and CS104 (unknown setting). */
export function parseSettings(text: string, file = SETTINGS_FILE): SettingsResult {
  const diagnostics: Diagnostic[] = [];
  const settings: Partial<Settings> = {};
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (err) {
    diagnostics.push(diagnostic("CS102", "error", file, 1, `${file} is not valid JSON (${(err as Error).message}). Fix the file or delete it to use the defaults.`));
    return { settings, diagnostics };
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    diagnostics.push(diagnostic("CS102", "error", file, 1, `${file} must hold one JSON object, for example { "layout": "numbered" }.`));
    return { settings, diagnostics };
  }
  for (const [key, value] of Object.entries(data)) {
    if (key === "$schema") continue;
    if (!isKey(key)) {
      diagnostics.push(diagnostic("CS104", "warning", file, lineOf(text, key), `"${key}" is not a Combspec setting and is ignored.`));
      continue;
    }
    const allowed = ALLOWED[key];
    if (typeof value !== "string" || !allowed.includes(value)) {
      diagnostics.push(
        diagnostic("CS102", "error", file, lineOf(text, key), `"${key}" must be one of ${allowed.map((v) => `"${v}"`).join(", ")}.`),
      );
      continue;
    }
    (settings as Record<string, string>)[key] = value;
  }
  return { settings, diagnostics };
}

/** Checks one setting given on the command line; returns an error message or null. */
export function checkSetting(key: string, value: string): string | null {
  if (!isKey(key)) return `"${key}" is not a Combspec setting.`;
  const allowed = ALLOWED[key];
  return allowed.includes(value) ? null : `--${key} must be one of ${allowed.join(", ")}.`;
}

/** The folders of each layout, with trailing slashes. */
export interface LayoutFolders {
  templates: string;
  shared: string;
  endpoints: string;
}

export function layoutFolders(layout: Layout): LayoutFolders {
  return layout === "plain"
    ? { templates: "templates/", shared: "shared/", endpoints: "endpoints/" }
    : { templates: "1-templates/", shared: "2-shared/", endpoints: "3-endpoints/" };
}

/** Files every API folder must have, for the given layout (docs/format-spec.md section 1). */
export function requiredFiles(layout: Layout): string[] {
  const { shared } = layoutFolders(layout);
  return [`${shared}conventions.md`, `${shared}errors.md`];
}
