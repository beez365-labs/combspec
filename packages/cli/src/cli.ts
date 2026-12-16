import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import {
  checkSetting,
  DEFAULT_SETTINGS,
  ENDPOINT_TEMPLATE,
  fillTemplate,
  formatDiagnostic,
  generateProject,
  hasErrors,
  layoutFolders,
  parseSettings,
  SETTINGS_FILE,
  starterFiles,
  validateProject,
  type Diagnostic,
  type Layout,
  type OpenApiVersion,
  type Settings,
} from "@combspec/core";
import { OUTPUT_FILES, serialise } from "./output.js";
import { findApiRoot, readProject } from "./readProject.js";

/** The version from this package's package.json, so the tag, npm and --version always agree. */
const VERSION = (JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string }).version;

const HELP = `combspec ${VERSION}: generate OpenAPI from Markdown endpoint files

Usage:
  combspec validate [folder]          Check the API, or only the endpoints in one of its folders
  combspec generate [folder]          Write openapi.yaml and openapi.json at the API's root
  combspec check [folder]             Fail if openapi.yaml or openapi.json is out of date (for CI)
  combspec init <folder>              Create a new API folder: template, shared files, a sample endpoint
  combspec add <tag>/<operationId> [folder]
                                      Create an endpoint file from the API's own template
  combspec template [file]            Print the endpoint template, or write it to a new file

The folder defaults to the current one. It can be the API's root or any folder
inside it: Combspec walks up to the root, reads the shared files there, and
checks the endpoints under the folder you gave.

Options:
  --openapi <v> OpenAPI version to write: 3.0.3 (default) or 3.1
  --strict      Treat warnings as errors
  -h, --help    Show this help
  -v, --version Show the version

Exit codes: 0 no errors, 1 errors found, 2 usage problem.
Docs: https://github.com/beez365-labs/combspec/tree/main/docs

Combspec is free and open source under the MIT licence. It is provided as is,
without warranty of any kind. Use it at your own risk, and check its output
before relying on it.
`;

/** Exit codes. */
const OK = 0;
const FOUND_ERRORS = 1;
const USAGE = 2;

export async function main(argv: string[]): Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        strict: { type: "boolean", default: false },
        // Under review: not in --help or the user docs (docs/features-under-review.md).
        layout: { type: "string" },
        openapi: { type: "string" },
        help: { type: "boolean", short: "h", default: false },
        version: { type: "boolean", short: "v", default: false },
      },
    });
  } catch (err) {
    process.stderr.write(`${(err as Error).message}\n\n${HELP}`);
    return USAGE;
  }

  const { values, positionals } = parsed;
  if (values.version) {
    process.stdout.write(`${VERSION}\n`);
    return OK;
  }
  const [command, target] = positionals;
  if (values.help || !command) {
    process.stdout.write(HELP);
    return values.help ? OK : USAGE;
  }

  const overrides: Partial<Settings> = {};
  if (values.layout !== undefined) {
    const problem = checkSetting("layout", values.layout);
    if (problem) {
      process.stderr.write(`${problem}\n`);
      return USAGE;
    }
    overrides.layout = values.layout as Layout;
  }
  if (values.openapi !== undefined) {
    const problem = checkSetting("openapi", values.openapi);
    if (problem) {
      process.stderr.write(`${problem}\n`);
      return USAGE;
    }
    overrides.openapi = values.openapi as OpenApiVersion;
  }

  switch (command) {
    case "validate":
      return validate(target ?? ".", values.strict, overrides);
    case "template":
      return template(target);
    case "generate":
      return generate(target ?? ".", values.strict, overrides);
    case "check":
      return check(target ?? ".", values.strict, overrides);
    case "init":
      return init(target, overrides);
    case "add":
      return add(target, positionals[2] ?? ".");
    default:
      process.stderr.write(`Unknown command "${command}".\n\n${HELP}`);
      return USAGE;
  }
}

/** Prints the built-in endpoint template, or writes it to a file that does not exist yet. */
async function template(file: string | undefined): Promise<number> {
  if (file === undefined) {
    process.stdout.write(ENDPOINT_TEMPLATE);
    return OK;
  }
  try {
    await writeFile(file, ENDPOINT_TEMPLATE, { flag: "wx" });
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    process.stderr.write(code === "EEXIST" ? `"${file}" already exists. Choose another name or delete it first.\n` : `Could not write "${file}": ${(err as Error).message}\n`);
    return USAGE;
  }
  process.stdout.write(`Wrote the endpoint template to "${file}". Fill in {tag} and {operationId}, then rename the file to <operationId>.md.\n`);
  return OK;
}

/** Finds the API's root from a folder, or reports why not and returns null. */
async function locate(folder: string): Promise<{ root: string; scope: string } | null> {
  try {
    if (!(await stat(folder)).isDirectory()) throw new Error();
  } catch {
    process.stderr.write(`"${folder}" is not a folder.\n`);
    return null;
  }
  const location = await findApiRoot(folder);
  if (!location) {
    process.stderr.write(
      `No API folder found at "${folder}" or above it. An API folder has a combspec.json file or a 2-shared/conventions.md file.\n`,
    );
  }
  return location;
}

/** Prints diagnostics with paths relative to where the command was run, so terminals and editors can open them. */
function report(root: string, diagnostics: Diagnostic[]): { errors: number; warnings: number } {
  const shown = (file: string) => relative(process.cwd(), join(root, file)).split(sep).join("/") || ".";
  for (const d of diagnostics) {
    (d.severity === "error" ? process.stderr : process.stdout).write(`${formatDiagnostic({ ...d, file: shown(d.file) })}\n`);
  }
  const errors = diagnostics.filter((d) => d.severity === "error").length;
  return { errors, warnings: diagnostics.length - errors };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Writes openapi.yaml and openapi.json at the API's root. Always reads the whole API, even from a subfolder. */
async function generate(folder: string, strict: boolean, overrides: Partial<Settings>): Promise<number> {
  const location = await locate(folder);
  if (!location) return USAGE;

  const files = await readProject(location.root);
  const { diagnostics, document, settings } = generateProject(files, { settings: overrides });
  const { errors, warnings } = report(location.root, diagnostics);
  if (!document || (strict && warnings > 0)) {
    process.stdout.write(`Nothing written: ${plural(errors, "error")}, ${plural(warnings, "warning")}.\n`);
    return FOUND_ERRORS;
  }

  const text = serialise(document);
  await writeFile(join(location.root, OUTPUT_FILES.yaml), text.yaml);
  await writeFile(join(location.root, OUTPUT_FILES.json), text.json);
  const where = relative(process.cwd(), location.root).split(sep).join("/") || ".";
  const operations = Object.values(document.paths as Record<string, object>).reduce((n, item) => n + Object.keys(item).length, 0);
  process.stdout.write(
    `Wrote ${where}/openapi.yaml and ${where}/openapi.json: OpenAPI ${settings.openapi === "3.1" ? "3.1.0" : "3.0.3"}, ${plural(operations, "operation")}, ${plural(warnings, "warning")}.\n`,
  );
  return OK;
}

async function validate(folder: string, strict: boolean, overrides: Partial<Settings>): Promise<number> {
  const location = await locate(folder);
  if (!location) return USAGE;

  const files = await readProject(location.root);
  const { diagnostics, endpointFiles } = validateProject(files, { settings: overrides, scope: location.scope });
  const { errors, warnings } = report(location.root, diagnostics);
  process.stdout.write(
    `Checked ${endpointFiles.length} endpoint file${endpointFiles.length === 1 ? "" : "s"}: ${errors} error${errors === 1 ? "" : "s"}, ${warnings} warning${warnings === 1 ? "" : "s"}.\n`,
  );

  return hasErrors(diagnostics) || (strict && warnings > 0) ? FOUND_ERRORS : OK;
}

/** Reads a file, or returns null when it is not there. Line endings are normalised, so a CRLF checkout still matches. */
async function readText(path: string): Promise<string | null> {
  try {
    return (await readFile(path, "utf8")).replace(/\r\n/g, "\n");
  } catch {
    return null;
  }
}

/** Fails when the committed openapi.yaml or openapi.json differs from what generate would write. Writes nothing. */
async function check(folder: string, strict: boolean, overrides: Partial<Settings>): Promise<number> {
  const location = await locate(folder);
  if (!location) return USAGE;

  const files = await readProject(location.root);
  const { diagnostics, document } = generateProject(files, { settings: overrides });
  const { errors, warnings } = report(location.root, diagnostics);
  if (!document || (strict && warnings > 0)) {
    process.stdout.write(`Not checked: ${plural(errors, "error")}, ${plural(warnings, "warning")}. Fix them first.\n`);
    return FOUND_ERRORS;
  }

  const expected = serialise(document);
  const where = relative(process.cwd(), location.root).split(sep).join("/") || ".";
  const stale: string[] = [];
  for (const kind of ["yaml", "json"] as const) {
    const actual = await readText(join(location.root, OUTPUT_FILES[kind]));
    if (actual === null) stale.push(`${where}/${OUTPUT_FILES[kind]} is missing.`);
    else if (actual !== expected[kind]) stale.push(`${where}/${OUTPUT_FILES[kind]} is out of date.`);
  }
  if (stale.length > 0) {
    for (const line of stale) process.stderr.write(`${line}\n`);
    process.stderr.write(`Run "combspec generate ${where}" and commit the result.\n`);
    return FOUND_ERRORS;
  }
  process.stdout.write(`${where}/${OUTPUT_FILES.yaml} and ${OUTPUT_FILES.json} are up to date.\n`);
  return OK;
}

/** Creates a new API folder that validates and generates straight away. Never writes into a folder that has files. */
async function init(folder: string | undefined, overrides: Partial<Settings>): Promise<number> {
  if (!folder) {
    process.stderr.write(`Give the new API's folder, for example "combspec init my-api".\n`);
    return USAGE;
  }
  const root = resolve(folder);
  try {
    if ((await readdir(root)).length > 0) {
      process.stderr.write(`"${folder}" already has files in it. Choose a new or empty folder.\n`);
      return USAGE;
    }
  } catch {
    // The folder does not exist yet: it is created below.
  }

  const name = basename(root);
  // "my-orders-api" becomes "My orders API".
  const words = name.replace(/[-_]+/g, " ").replace(/\s*\bapi$/i, "").trim() || "My";
  const title = `${words.replace(/^./, (c) => c.toUpperCase())} API`;
  const layout = overrides.layout ?? DEFAULT_SETTINGS.layout;
  const files = starterFiles(title, layout);
  if (layout !== DEFAULT_SETTINGS.layout) files.push({ path: SETTINGS_FILE, text: `${JSON.stringify({ layout }, null, 2)}\n` });
  for (const f of files) {
    await mkdir(dirname(join(root, f.path)), { recursive: true });
    await writeFile(join(root, f.path), f.text);
  }

  const where = relative(process.cwd(), root).split(sep).join("/") || ".";
  const f = layoutFolders(layout);
  process.stdout.write(
    `Created ${where}/ with the endpoint template, the shared files and a sample endpoint (${f.endpoints}items/getItem.md).\n` +
      `Next: edit ${f.shared}conventions.md, then run "combspec add <tag>/<operationId>" in ${where} for each operation.\n`,
  );
  return OK;
}

/** Creates an endpoint file from the API's own template, in its tag folder. Never overwrites a file. */
async function add(name: string | undefined, folder: string): Promise<number> {
  const m = /^([a-z][a-z0-9-]*)\/([a-z][A-Za-z0-9]*)$/.exec(name ?? "");
  if (!m?.[1] || !m[2]) {
    process.stderr.write(
      `Give the tag and the operationId as <tag>/<operationId>, for example "combspec add bookings/createBooking". ` +
        `The tag is lower case (hyphens allowed); the operationId is camelCase.\n`,
    );
    return USAGE;
  }
  const [, tag, operationId] = m;
  const location = await locate(folder);
  if (!location) return USAGE;

  const settingsText = await readText(join(location.root, SETTINGS_FILE));
  const layout = settingsText === null ? DEFAULT_SETTINGS.layout : (parseSettings(settingsText).settings.layout ?? DEFAULT_SETTINGS.layout);
  const f = layoutFolders(layout);

  const existing = (await readProject(location.root)).filter((file) => file.path.startsWith(f.endpoints));
  const clash = existing.find((file) => basename(file.path, ".md") === operationId);
  if (clash) {
    process.stderr.write(`"${operationId}" is already used by ${clash.path}. Each operationId is used once.\n`);
    return USAGE;
  }

  const ownTemplate = await readText(join(location.root, f.templates, "endpoint-template.md"));
  if (ownTemplate === null) process.stdout.write(`No ${f.templates}endpoint-template.md in this API, so the built-in template is used.\n`);
  const target = join(location.root, f.endpoints, tag, `${operationId}.md`);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, fillTemplate(ownTemplate ?? ENDPOINT_TEMPLATE, { tag, operationId }), { flag: "wx" });

  const shown = relative(process.cwd(), target).split(sep).join("/");
  const conventions = (await readText(join(location.root, f.shared, "conventions.md"))) ?? "";
  const listed = new RegExp(`^\\|\\s*${tag}\\s*\\|`, "m").test(conventions);
  process.stdout.write(`Created ${shown}. Fill it in, then run "combspec validate".\n`);
  if (!listed) process.stdout.write(`The tag "${tag}" is not listed under Tags in ${f.shared}conventions.md yet; add it there.\n`);
  return OK;
}
