import { stat, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { parseArgs } from "node:util";
import { stringify } from "yaml";
import { checkSetting, ENDPOINT_TEMPLATE, formatDiagnostic, generateProject, hasErrors, validateProject, type Diagnostic, type Layout, type OpenApiVersion, type Settings } from "@combspec/core";
import { findApiRoot, readProject } from "./readProject.js";

const VERSION = "0.0.0";

const HELP = `combspec ${VERSION}: generate OpenAPI from Markdown endpoint files

Usage:
  combspec validate [folder]          Check the API, or only the endpoints in one of its folders
  combspec generate [folder]          Write openapi.yaml and openapi.json at the API's root
  combspec check [folder]             Fail if the committed OpenAPI is stale  (Stage 1, not built yet)
  combspec init <folder>              Create a new API folder                  (Stage 1, not built yet)
  combspec add <tag>/<operationId>    Create an endpoint file from the template (Stage 1, not built yet)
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
Format: https://github.com/beez365-labs/combspec/blob/main/docs/format-spec.md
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
    case "init":
    case "add":
      process.stderr.write(`"${command}" is planned for Stage 1 and is not built yet.\n`);
      return USAGE;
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

  await writeFile(join(location.root, "openapi.yaml"), stringify(document, { lineWidth: 0, aliasDuplicateObjects: false }));
  await writeFile(join(location.root, "openapi.json"), `${JSON.stringify(document, null, 2)}\n`);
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
