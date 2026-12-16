import { diagnostic, type Diagnostic } from "./diagnostics.js";
import type { ApiModel, Endpoint, EnumDef, Field, SchemaDef } from "./model.js";
import type { LayoutFolders } from "./settings.js";
import type { Constraints, TypeRef } from "./types.js";

const ERROR_SCHEMAS = new Set(["ErrorResponse", "ErrorDetail"]);
const CODE_STYLE = /^[A-Z][A-Z0-9_]*$/;
/** At most this many sample problems are reported per sample, so one wrong sample doesn't flood the output. */
const MAX_SAMPLE_PROBLEMS = 5;

/** The schemas one endpoint can see: its own, then the shared ones. */
class Scope {
  readonly schemas = new Map<string, SchemaDef>();
  constructor(
    shared: SchemaDef[],
    own: SchemaDef[],
    readonly enums: Map<string, EnumDef>,
  ) {
    for (const s of shared) this.schemas.set(s.name, s);
    for (const s of own) this.schemas.set(s.name, s);
  }

  /** A schema's fields with its bases' fields first (Extends), each base once. */
  fields(schema: SchemaDef, seen = new Set<string>()): Field[] {
    if (seen.has(schema.name)) return [];
    seen.add(schema.name);
    const out: Field[] = [];
    for (const base of schema.extends) {
      const b = this.schemas.get(base.name);
      if (b) out.push(...this.fields(b, seen));
    }
    out.push(...schema.fields);
    return out;
  }
}

/**
 * The checks across files and within an endpoint (docs/format-spec.md section 7):
 * tags (CS320–CS322), duplicates (CS330, CS331), path parameters (CS340, CS341), body (CS350–CS352),
 * responses (CS360, CS361), schema names (CS370, CS371), Shared References (CS380, CS381),
 * validation errors (CS390, CS391) and samples (CS401, CS410, CS420).
 * `wholeApi` is false when only part of the API was read; checks that need every endpoint are then skipped.
 */
export function checkApi(model: ApiModel, folders: LayoutFolders, wholeApi: boolean, out: Diagnostic[]): void {
  const conv = model.conventions;
  const shared = [...model.schemas, ...model.errors];
  const sharedNames = new Set(shared.map((s) => s.name));
  const enums = new Map(model.enums.map((e) => [e.name, e]));
  const tags = new Set(conv.tags.map((t) => t.name));
  const err = (code: string, file: string, line: number, message: string) => out.push(diagnostic(code, "error", file, line, message));
  const warn = (code: string, file: string, line: number, message: string) => out.push(diagnostic(code, "warning", file, line, message));

  // Tags (CS320–CS322).
  const folderTags = new Set<string>();
  for (const ep of model.endpoints) {
    const folder = ep.file.slice(folders.endpoints.length).split("/")[0] ?? "";
    folderTags.add(folder);
    if (!tags.has(folder)) err("CS320", ep.file, ep.lines.tag, `The tag folder "${folder}" is not listed under Tags in ${conv.file}. Add it there with a description.`);
    if (ep.tag && ep.tag !== folder) err("CS321", ep.file, ep.lines.tag, `Tag "${ep.tag}" does not match the folder "${folder}" this file is in. Change the Tag row or move the file.`);
  }
  if (wholeApi) {
    for (const t of conv.tags) {
      if (!folderTags.has(t.name)) warn("CS322", conv.file, 0, `The tag "${t.name}" has no folder under ${folders.endpoints}. Remove it from Tags, or add its endpoints.`);
    }
  }

  // Duplicates across endpoints (CS330, CS331) and local schema names (CS370, CS371).
  const byRoute = new Map<string, Endpoint>();
  const byOperation = new Map<string, Endpoint>();
  const localOwner = new Map<string, Endpoint>();
  for (const ep of model.endpoints) {
    if (ep.verb && ep.url) {
      const route = `${ep.verb} ${ep.url.replace(/\{[^}]*\}/g, "{}")}`;
      const first = byRoute.get(route);
      if (first) err("CS330", ep.file, ep.lines.url, `${ep.verb} ${ep.url} is also used by ${first.file}. Each Verb and URL is used once.`);
      else byRoute.set(route, ep);
    }
    if (ep.operationId) {
      const name = ep.file.slice(ep.file.lastIndexOf("/") + 1).replace(/\.md$/i, "");
      if (ep.operationId !== name) err("CS101", ep.file, ep.lines.operationId, `OperationId "${ep.operationId}" does not match the file name "${name}.md". Both must be the operationId.`);
      const first = byOperation.get(ep.operationId);
      if (first) err("CS331", ep.file, ep.lines.operationId, `OperationId "${ep.operationId}" is also used by ${first.file}.`);
      else byOperation.set(ep.operationId, ep);
    }
    for (const s of [ep.requestWrapper, ep.responseWrapper, ...ep.localSchemas]) {
      if (!s) continue;
      if (sharedNames.has(s.name) || enums.has(s.name)) {
        err("CS370", ep.file, s.line, `Schema ${s.name} has the same name as a shared ${enums.has(s.name) ? "enum" : "schema"}. Rename it, or use the shared one.`);
      }
      const owner = localOwner.get(s.name);
      if (owner && owner !== ep) err("CS371", ep.file, s.line, `Schema ${s.name} is also defined in ${owner.file}. Local schema names are unique across the API; if both are the same, move it to the shared schemas.`);
      else localOwner.set(s.name, ep);
    }
  }

  for (const ep of model.endpoints) {
    const own = [ep.requestWrapper, ep.responseWrapper, ...ep.localSchemas].filter((s): s is SchemaDef => s !== undefined);
    const scope = new Scope(shared, own, enums);
    checkRequest(ep, err);
    checkResponses(ep, model, err);
    checkSharedReferences(ep, own, shared, sharedNames, enums, err, warn);
    checkValidationErrors(ep, scope, err);
    checkSamples(ep, scope, conv.standardErrors, err);
  }
}

type Report = (code: string, file: string, line: number, message: string) => void;

function checkRequest(ep: Endpoint, err: Report): void {
  // Path parameters against the URL (CS340, CS341).
  const placeholders = [...ep.url.matchAll(/\{([^}]+)\}/g)].map((m) => m[1] ?? "");
  const params = new Set(ep.pathParams.map((p) => p.name));
  for (const name of placeholders) {
    if (!params.has(name)) err("CS340", ep.file, ep.lines.url, `The URL has {${name}}, but Path Parameters has no "${name}" row. Add the row, or change the URL.`);
  }
  for (const p of ep.pathParams) {
    if (!placeholders.includes(p.name)) err("CS340", ep.file, p.line, `Path parameter "${p.name}" is not in the URL "${ep.url}". Add {${p.name}} to the URL or remove the row.`);
    if (!p.required) err("CS341", ep.file, p.line, `Path parameter "${p.name}" must be Required Y: a path parameter is always sent.`);
  }

  // Body against the Request Wrapper (CS350–CS352).
  const wrapper = ep.requestWrapper;
  if (ep.body && (ep.verb === "GET" || ep.verb === "DELETE")) {
    err("CS351", ep.file, ep.lines.body, `A ${ep.verb} has no body. Write "None." under Body and Request Wrapper.`);
  }
  if (ep.body && wrapper && ep.body.schema !== wrapper.name) {
    err("CS350", ep.file, ep.body.line, `Body schema "${ep.body.schema}" must be the Request Wrapper, "${wrapper.name}".`);
  }
  if (ep.body && !wrapper) err("CS352", ep.file, ep.lines.body, `Body names a schema, but Request Wrapper is "None.". Add "#### ${ep.operationId}Request" under Request Wrapper, or write "None." under Body.`);
  if (!ep.body && wrapper) err("CS352", ep.file, wrapper.line, `${wrapper.name} is the Request Wrapper, but Body is "None.". Describe the body under Body, or write "None." under Request Wrapper.`);
}

function checkResponses(ep: Endpoint, model: ApiModel, err: Report): void {
  if (ep.successes.length === 0) err("CS361", ep.file, ep.lines.successes, `There is no 2xx success response. Add a row to Success Responses.`);
  const known = new Set(model.conventions.standardErrors.map((e) => e.status));
  if (known.size === 0) return;
  for (const status of ep.standardErrors) {
    if (!known.has(status)) {
      err("CS360", ep.file, ep.lines.standardErrors[status] ?? 0, `Status ${status} is not under Standard Error Responses in ${model.conventions.file}. Add it there, or remove it here.`);
    }
  }
}

function typeNames(t: TypeRef): string[] {
  return t.kind === "plain" ? [] : [t.name];
}

function checkSharedReferences(
  ep: Endpoint,
  own: SchemaDef[],
  allShared: SchemaDef[],
  sharedNames: Set<string>,
  enums: Map<string, EnumDef>,
  err: Report,
  warn: Report,
): void {
  const ownNames = new Set(own.map((s) => s.name));
  const isShared = (n: string) => !ownNames.has(n) && (sharedNames.has(n) || enums.has(n));
  // Where each shared name is first used, for the message.
  const used = new Map<string, number>();
  const use = (name: string, line: number) => {
    if (isShared(name) && !used.has(name)) used.set(name, line);
  };
  for (const s of own) {
    for (const b of s.extends) use(b.name, b.line);
    for (const f of s.fields) for (const n of typeNames(f.type)) use(n, f.line);
  }
  for (const p of [...ep.pathParams, ...ep.queryParams, ...ep.headers]) for (const n of typeNames(p.type)) use(n, p.line);

  // For CS381, a name also counts as used when it is reached through another shared schema or a base,
  // since authors often list what an endpoint depends on, not only what its own tables name.
  const reached = new Set<string>();
  const sharedByName = new Map<string, SchemaDef>();
  for (const s of allShared) sharedByName.set(s.name, s);
  const visit = (name: string) => {
    if (reached.has(name)) return;
    reached.add(name);
    const s = sharedByName.get(name) ?? own.find((o) => o.name === name);
    if (!s) return;
    for (const b of s.extends) visit(b.name);
    for (const f of s.fields) for (const n of typeNames(f.type)) visit(n);
  };
  for (const s of own) visit(s.name);
  for (const p of [...ep.pathParams, ...ep.queryParams, ...ep.headers]) for (const n of typeNames(p.type)) visit(n);

  const listed = new Set(ep.sharedRefs);
  for (const [name, line] of used) {
    if (!listed.has(name)) err("CS380", ep.file, line, `Shared ${enums.has(name) ? "enum" : "schema"} ${name} is used here but not listed under Shared References. Add "- ${name}" there.`);
  }
  for (const name of ep.sharedRefs) {
    const line = ep.lines.sharedRefs[name] ?? 0;
    if (!sharedNames.has(name) && !enums.has(name)) {
      // Missing error schemas are reported once, on the errors file, not in every endpoint.
      if (ERROR_SCHEMAS.has(name)) continue;
      err("CS300", ep.file, line, `Shared References lists "${name}", which is not a shared schema or enum.`);
    } else if (!reached.has(name) && !ERROR_SCHEMAS.has(name)) {
      warn("CS381", ep.file, line, `Shared References lists ${name}, but no table in this file uses it. Remove it, or use it.`);
    }
  }
}

/** Splits a field path such as "items[2].sorCode" into ["items", "sorCode"]. Null when it is not a path. */
function pathSegments(path: string): string[] | null {
  if (!/^[A-Za-z_][A-Za-z0-9_]*(\[\d*\])?(\.[A-Za-z_][A-Za-z0-9_]*(\[\d*\])?)*$/.test(path)) return null;
  return path.split(".").map((s) => s.replace(/\[\d*\]$/, ""));
}

function checkValidationErrors(ep: Endpoint, scope: Scope, err: Report): void {
  const seen = new Set<string>();
  const roots = new Set([...ep.pathParams, ...ep.queryParams, ...ep.headers].map((p) => p.name));
  for (const v of ep.validationErrors) {
    if (!CODE_STYLE.test(v.code)) err("CS390", ep.file, v.line, `Validation error code "${v.code}" must be SCREAMING_SNAKE_CASE.`);
    if (seen.has(v.code)) err("CS390", ep.file, v.line, `Validation error code "${v.code}" is listed twice. Each code appears once per endpoint.`);
    seen.add(v.code);

    if (v.field === "") continue;
    // A parameter or header, named as written (it may contain hyphens, such as "planned-inspection-id").
    if (roots.has(v.field)) continue;
    const segments = pathSegments(v.field);
    if (!segments) {
      err("CS391", ep.file, v.line, `Field "${v.field}" is not a field path. Give one path, such as "items[0].code", or "-" when the error is not about one field.`);
      continue;
    }
    let fields = ep.requestWrapper ? scope.fields(ep.requestWrapper) : [];
    let ok = true;
    for (const name of segments) {
      const f = fields.find((x) => x.name === name);
      if (!f) {
        ok = false;
        break;
      }
      // $ref:Name may name a schema too, so look the name up whatever its kind.
      const nested = f.type.kind !== "plain" ? scope.schemas.get(f.type.name) : undefined;
      fields = nested ? scope.fields(nested) : [];
    }
    if (!ok) {
      err("CS391", ep.file, v.line, `Field "${v.field}" is not a field of the request (${ep.requestWrapper?.name ?? "no Request Wrapper"}) or a parameter. Check the spelling, or use "-".`);
    }
  }
}

/** Checks a JSON value against a type and its constraints; returns the problems found, as plain sentences. */
function valueProblems(value: unknown, t: TypeRef, c: Constraints, path: string, scope: Scope, out: string[]): void {
  if (out.length > MAX_SAMPLE_PROBLEMS) return;
  if (value === undefined) return;
  const at = path === "" ? "The sample" : `"${path}"`;
  if (value === null) {
    if (!c.nullable) out.push(`${at} is null, but the field is not nullable.`);
    return;
  }
  if (t.array) {
    if (!Array.isArray(value)) {
      out.push(`${at} should be an array.`);
      return;
    }
    value.forEach((item, i) => valueProblems(item, { ...t, array: false }, {}, `${path}[${i}]`, scope, out));
    return;
  }
  if (t.kind === "plain") {
    const actual = Array.isArray(value) ? "array" : typeof value;
    const okType =
      (t.name === "string" && actual === "string") ||
      (t.name === "boolean" && actual === "boolean") ||
      (t.name === "number" && actual === "number") ||
      (t.name === "integer" && Number.isInteger(value));
    if (!okType) out.push(`${at} should be ${t.name === "integer" ? "an integer" : `a ${t.name}`}, not ${JSON.stringify(value)}.`);
    else if (c.enum && !c.enum.includes(value as string)) out.push(`${at} is "${String(value)}", which is not one of ${c.enum.join(", ")}.`);
    return;
  }
  const e = scope.enums.get(t.name);
  if (e) {
    if (!e.values.some((v) => v.value === value)) out.push(`${at} is ${JSON.stringify(value)}, which is not a value of ${e.name}.`);
    return;
  }
  const schema = scope.schemas.get(t.name);
  if (schema) objectProblems(value, schema, path, scope, out);
}

function objectProblems(value: unknown, schema: SchemaDef, path: string, scope: Scope, out: string[]): void {
  const at = path === "" ? "The sample" : `"${path}"`;
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    out.push(`${at} should be an object (${schema.name}).`);
    return;
  }
  const fields = scope.fields(schema);
  const obj = value as Record<string, unknown>;
  const prefix = path === "" ? "" : `${path}.`;
  for (const f of fields) {
    if (f.required && !(f.name in obj)) out.push(`Required field "${prefix}${f.name}" is missing.`);
  }
  for (const [key, v] of Object.entries(obj)) {
    const f = fields.find((x) => x.name === key);
    if (!f) out.push(`"${prefix}${key}" is not a field of ${schema.name}.`);
    else valueProblems(v, f.type, f.constraints, `${prefix}${key}`, scope, out);
  }
}

function checkSamples(ep: Endpoint, scope: Scope, standardErrors: { status: string; schema: string }[], err: Report): void {
  const expect = (what: string, needed: boolean, state: string, line: number, schema: string | undefined) => {
    if (needed && state !== "json") err("CS401", ep.file, line, `${what}: add a json sample${schema ? ` of ${schema}` : ""}.`);
    if (!needed && state === "json") err("CS401", ep.file, line, `${what}: write "None."; there is nothing to show${what === "Request Example" ? " because Body is None." : "."}`);
  };
  const firstSchema = ep.successes[0]?.schema;
  expect("Request Example", ep.body !== undefined, ep.samples.request, ep.lines.requestExample, ep.body?.schema);
  expect("Success Response Example", firstSchema !== undefined, ep.samples.success, ep.lines.successExample, firstSchema);
  expect("Validation Error Example", ep.validationErrors.length > 0, ep.samples.validationError, ep.lines.validationErrorExample, undefined);

  const match = (what: string, value: unknown, schemaName: string | undefined, line: number) => {
    const schema = schemaName ? scope.schemas.get(schemaName) : undefined;
    if (value === undefined || !schema) return;
    const problems: string[] = [];
    objectProblems(value, schema, "", scope, problems);
    for (const p of problems.slice(0, MAX_SAMPLE_PROBLEMS)) err("CS410", ep.file, line, `${what} does not match ${schema.name}: ${p}`);
    if (problems.length > MAX_SAMPLE_PROBLEMS) err("CS410", ep.file, line, `${what}: more problems not shown; fix these first.`);
  };
  match("Request Example", ep.requestExample, ep.body?.schema, ep.lines.requestExample);
  match("Success Response Example", ep.successExample, firstSchema, ep.lines.successExample);

  const bad = ep.validationErrorExample;
  if (bad !== undefined && ep.validationErrors.length > 0) {
    const status = String((bad as { status?: unknown }).status ?? "");
    const statuses = new Set(ep.validationErrors.map((v) => v.status));
    const schema = standardErrors.find((e) => e.status === status)?.schema || "ErrorResponse";
    match("Validation Error Example", bad, schema, ep.lines.validationErrorExample);
    if (status !== "" && !statuses.has(status)) {
      err("CS420", ep.file, ep.lines.validationErrorExample, `Validation Error Example has status ${status}, but no Validation Errors row uses it. Use one of ${[...statuses].join(", ")}.`);
    }
    const codes = new Set(ep.validationErrors.map((v) => v.code));
    const errors = (bad as { errors?: unknown }).errors;
    if (Array.isArray(errors)) {
      for (const e of errors) {
        const code = (e as { code?: unknown } | null)?.code;
        if (typeof code === "string" && !codes.has(code)) {
          err("CS420", ep.file, ep.lines.validationErrorExample, `Validation Error Example uses the code ${code}, which is not in the Validation Errors table.`);
        }
      }
    }
  }
}
