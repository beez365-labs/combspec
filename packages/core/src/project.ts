import { diagnostic, sortDiagnostics, type Diagnostic } from "./diagnostics.js";
import { DEFAULT_SETTINGS, layoutFolders, parseSettings, requiredFiles, SETTINGS_FILE, type Settings } from "./settings.js";
import { checkApi } from "./checks.js";
import { checkReferences, readConventions, readEndpoint, readEnums, readSharedSchemas, type ApiModel, type Endpoint } from "./model.js";
import { buildOpenApi, type Json } from "./openapi.js";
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
 * Checks so far: settings (CS102, CS104), required files (CS100), tag folders (CS103),
 * endpoint structure (CS101, CS110–CS113, CS120), tables and types (CS200–CS232),
 * references (CS300), the checks across files (CS320–CS391, checks.ts) and samples (CS400–CS420).
 */
export function validateProject(files: readonly SourceFile[], options: ValidateOptions = {}): ValidationResult {
  const { model: _model, ...result } = analyseProject(files, options);
  return result;
}

export interface GenerateResult {
  diagnostics: Diagnostic[];
  settings: Settings;
  /** The OpenAPI document, or absent when there are errors. Keys are in a stable order. */
  document?: { [key: string]: Json };
}

/**
 * Generates the OpenAPI document for a whole API. Errors stop it (docs/format-spec.md section 7);
 * warnings do not. The output version comes from the settings (3.0.3 unless set to 3.1).
 */
export function generateProject(files: readonly SourceFile[], options: { settings?: Partial<Settings> } = {}): GenerateResult {
  const { diagnostics, settings, model } = analyseProject(files, options);
  const result: GenerateResult = { diagnostics, settings };
  if (!diagnostics.some((d) => d.severity === "error") && model) result.document = buildOpenApi(model, settings.openapi);
  return result;
}

function analyseProject(files: readonly SourceFile[], options: ValidateOptions): ValidationResult & { model?: ApiModel } {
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

  // Read the shared files and the endpoints for tables, types and references.
  const byPath = new Map(normalised.map((f) => [f.path, f.text]));
  const conventionsPath = `${folders.shared}conventions.md`;
  const shared = (name: string) => `${folders.shared}${name}`;
  // A missing conventions file is already reported (CS100); don't report its sections too.
  const conventions = readConventions(conventionsPath, byPath.get(conventionsPath) ?? "", byPath.has(conventionsPath) ? diagnostics : []);
  const model: ApiModel = {
    conventions,
    schemas: byPath.has(shared("schemas.md")) ? readSharedSchemas(shared("schemas.md"), byPath.get(shared("schemas.md")) ?? "", diagnostics) : [],
    errors: byPath.has(shared("errors.md")) ? readSharedSchemas(shared("errors.md"), byPath.get(shared("errors.md")) ?? "", diagnostics) : [],
    enums: byPath.has(shared("enums.md")) ? readEnums(shared("enums.md"), byPath.get(shared("enums.md")) ?? "", diagnostics) : [],
    endpoints: [],
  };
  // `endpoints` is already limited to the scope; generate passes none, so it reads the whole API.
  const endpointDiagnostics: Diagnostic[] = [];
  model.endpoints = endpoints.map((f): Endpoint => readEndpoint(f.path, f.text, endpointDiagnostics, conventions));

  // errors.md may be left out when schemas.md defines both error schemas.
  if (!byPath.has(shared("errors.md"))) {
    const names = new Set(model.schemas.map((s) => s.name));
    const index = diagnostics.findIndex((d) => d.code === "CS100" && d.file === shared("errors.md"));
    if (names.has("ErrorResponse") && names.has("ErrorDetail")) {
      if (index >= 0) diagnostics.splice(index, 1);
    } else if (index >= 0) {
      const d = diagnostics[index];
      if (d) d.message = `Required file "${shared("errors.md")}" is missing. Add it with the ErrorResponse and ErrorDetail schemas, or define both in ${shared("schemas.md")}.`;
    }
  }
  // ErrorResponse and ErrorDetail are required (format-spec 5.2); report a missing one once.
  const errorsFile = byPath.has(shared("errors.md")) ? shared("errors.md") : null;
  if (errorsFile) {
    const defined = new Set([...model.errors, ...model.schemas].map((s) => s.name));
    for (const name of ["ErrorResponse", "ErrorDetail"]) {
      if (!defined.has(name)) diagnostics.push(diagnostic("CS110", "error", errorsFile, 0, `Missing the "#### ${name}" schema. Every API defines ErrorResponse and ErrorDetail.`));
    }
  }
  checkReferences(model, endpointDiagnostics);
  checkApi(model, folders, scope === "" || scope === folders.endpoints, endpointDiagnostics);
  diagnostics.push(...endpointDiagnostics);

  return { diagnostics: sortDiagnostics(dedupe(diagnostics)), endpointFiles: endpoints.map((f) => f.path).sort(), settings, model };
}

/** Drops repeated diagnostics (same code, file, line and message), which overlapping checks can produce. */
function dedupe(list: Diagnostic[]): Diagnostic[] {
  const seen = new Set<string>();
  return list.filter((d) => {
    const key = `${d.code}|${d.file}|${d.line}|${d.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
