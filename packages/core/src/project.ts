import { diagnostic, sortDiagnostics, type Diagnostic } from "./diagnostics.js";
import { DEFAULT_SETTINGS, layoutFolders, parseSettings, requiredFiles, SETTINGS_FILE, type Settings } from "./settings.js";
import { checkEndpointStructure } from "./structure.js";

/** One file of an API folder, as text. The caller reads it; core never touches disk. */
export interface SourceFile {
  /** Path relative to the API's root folder, with forward slashes, for example "3-endpoints/rooms/getRoom.md". */
  path: string;
  text: string;
}

export interface ValidateOptions {
  /** Settings that override combspec.json, for example from the command line. */
  settings?: Partial<Settings>;
  /**
   * Check only the endpoint files under this path, relative to the root (for example "3-endpoints/rooms").
   * Shared files are always read. Empty or absent: the whole API.
   */
  scope?: string;
}

export interface ValidationResult {
  diagnostics: Diagnostic[];
  /** The endpoint files that were checked. */
  endpointFiles: string[];
  /** The settings in force: defaults, then combspec.json, then the overrides. */
  settings: Settings;
}

/** Normalises a path to forward slashes with no leading "./" or "/". */
export function normalisePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\.?\//, "");
}

function normaliseScope(scope: string | undefined): string {
  const s = normalisePath(scope ?? "").replace(/\/+$/, "");
  return s === "" || s === "." ? "" : `${s}/`;
}

/**
 * Validates an API folder given as a list of files.
 * Checks so far: settings (CS102, CS104), required files (CS100), tag folders (CS103)
 * and endpoint structure (CS101, CS110–CS113, CS120).
 */
export function validateProject(files: readonly SourceFile[], options: ValidateOptions = {}): ValidationResult {
  const normalised = files.map((f) => ({ path: normalisePath(f.path), text: f.text }));
  const paths = new Set(normalised.map((f) => f.path));
  const diagnostics: Diagnostic[] = [];

  const settingsFile = normalised.find((f) => f.path === SETTINGS_FILE);
  const parsed = settingsFile ? parseSettings(settingsFile.text) : { settings: {}, diagnostics: [] };
  diagnostics.push(...parsed.diagnostics);
  const settings: Settings = { ...DEFAULT_SETTINGS, ...parsed.settings, ...options.settings };
  const folders = layoutFolders(settings.layout);

  for (const required of requiredFiles(settings.layout)) {
    if (!paths.has(required)) {
      diagnostics.push(diagnostic("CS100", "error", required, 0, `Required file "${required}" is missing from the API folder.`));
    }
  }

  const scope = normaliseScope(options.scope);
  const endpoints = normalised.filter(
    (f) => f.path.startsWith(folders.endpoints) && f.path.toLowerCase().endsWith(".md") && f.path.startsWith(scope),
  );
  if (endpoints.length === 0) {
    const where = scope && scope !== folders.endpoints ? scope : folders.endpoints;
    diagnostics.push(diagnostic("CS100", "error", where, 0, `No endpoint files found. Add one Markdown file per operation under "${folders.endpoints}<tag>/".`));
  }

  for (const f of endpoints) {
    const depth = f.path.slice(folders.endpoints.length).split("/").length;
    if (depth !== 2) {
      const name = f.path.slice(f.path.lastIndexOf("/") + 1);
      diagnostics.push(
        diagnostic(
          "CS103",
          "error",
          f.path,
          0,
          depth < 2
            ? `Endpoint files sit in a tag folder. Move this file to "${folders.endpoints}<tag>/${name}".`
            : `Endpoint files sit directly in a tag folder, one level down. Move this file to "${folders.endpoints}<tag>/${name}".`,
        ),
      );
    }
    diagnostics.push(...checkEndpointStructure(f.path, f.text));
  }

  return { diagnostics: sortDiagnostics(diagnostics), endpointFiles: endpoints.map((f) => f.path).sort(), settings };
}
