import { isBlank, MarkdownFile, readKeyValues, readTable, type Body, type Cell, type Row } from "./blocks.js";
import { diagnostic, type Diagnostic } from "./diagnostics.js";
import type { Heading } from "./markdown.js";
import { constraintProblems, parseConstraints, parseType, typedValue, type Constraints, type TypeRef } from "./types.js";

/** A field of a schema table. */
export interface Field {
  name: string;
  type: TypeRef;
  required: boolean;
  constraints: Constraints;
  description: string;
  /** The Example cell converted to the field's type; absent when not given. */
  example?: unknown;
  line: number;
}

export interface SchemaDef {
  name: string;
  /** Schemas this one builds on, from an `**Extends:** Base` line: their fields come first (OpenAPI allOf). */
  extends: { name: string; line: number }[];
  fields: Field[];
  file: string;
  line: number;
}

export interface EnumDef {
  name: string;
  values: { value: string; description: string }[];
  file: string;
  line: number;
}

export interface Param {
  name: string;
  type: TypeRef;
  required: boolean;
  constraints: Constraints;
  description: string;
  line: number;
}

export interface SecurityScheme {
  name: string;
  type: "http" | "apiKey";
  scheme?: string;
  /** For http bearer: the token format, such as JWT, from a Scheme cell like `bearer JWT`. */
  bearerFormat?: string;
  header?: string;
  description: string;
}

export interface Conventions {
  /** Path of the conventions file. */
  file: string;
  title: string;
  version: string;
  basePath: string;
  servers: string[];
  description?: string;
  contact?: string;
  tags: { name: string; description: string }[];
  security: SecurityScheme[];
  standardHeaders: Param[];
  standardErrors: { status: string; schema: string; description: string }[];
  paging: Param[];
}

export interface ValidationError {
  status: string;
  code: string;
  field: string;
  message: string;
  condition: string;
  line: number;
}

export interface Endpoint {
  file: string;
  tag: string;
  operationId: string;
  verb: string;
  url: string;
  summary: string;
  description: string;
  access?: string;
  pathParams: Param[];
  queryParams: Param[];
  headers: Param[];
  body?: { schema: string; contentType: string; required: boolean; line: number };
  successes: { status: string; schema?: string; description: string; line: number }[];
  standardErrors: string[];
  requestWrapper?: SchemaDef;
  responseWrapper?: SchemaDef;
  localSchemas: SchemaDef[];
  sharedRefs: string[];
  validationErrors: ValidationError[];
  requestExample?: unknown;
  successExample?: unknown;
  validationErrorExample?: unknown;
  /** Lines for diagnostics: the General rows, section headings and sample blocks. 0 when absent. */
  lines: EndpointLines;
  /** What each Sample Data section holds: "none" for None., "json" for a json block, "other" for neither. */
  samples: { request: SampleState; success: SampleState; validationError: SampleState };
}

export type SampleState = "none" | "json" | "other";

export interface EndpointLines {
  general: number;
  tag: number;
  operationId: number;
  verb: number;
  url: number;
  pathParams: number;
  body: number;
  successes: number;
  standardErrors: Record<string, number>;
  requestWrapper: number;
  sharedRefs: Record<string, number>;
  validationErrors: number;
  requestExample: number;
  successExample: number;
  validationErrorExample: number;
}

export interface ApiModel {
  conventions: Conventions;
  /** Shared schemas from schemas.md, in file order. */
  schemas: SchemaDef[];
  /** ErrorResponse, ErrorDetail and any other schema in errors.md. */
  errors: SchemaDef[];
  enums: EnumDef[];
  endpoints: Endpoint[];
}

const PARAM_COLUMNS = ["Name", "Type", "Required", "Constraints", "Description"] as const;
const FIELD_COLUMNS = ["Field", "Type", "Required", "Constraints", "Description", "Example"] as const;
export const VERBS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

/** Reads the parts of one file, collecting problems into one list. */
class Reader {
  readonly md: MarkdownFile;
  constructor(
    readonly file: string,
    text: string,
    readonly out: Diagnostic[],
  ) {
    this.md = new MarkdownFile(file, text);
  }

  error(code: string, line: number, message: string): void {
    this.out.push(diagnostic(code, "error", this.file, line, message));
  }

  section(level: number, text: string, after?: Heading): { heading: Heading; body: Body } | undefined {
    const heading = this.md.find(level, text, after);
    return heading ? { heading, body: this.md.body(heading) } : undefined;
  }

  required(row: Row, column: string, what: string): string | null {
    const cell = row[column];
    if (isBlank(cell)) {
      this.error("CS202", cell?.line ?? 0, `${what}: the ${column} cell is empty.`);
      return null;
    }
    return cell?.value ?? null;
  }

  yesNo(cell: Cell | undefined, what: string): boolean | null {
    if (cell?.value === "Y") return true;
    if (cell?.value === "N") return false;
    this.error("CS203", cell?.line ?? 0, `${what}: Required must be Y or N, not "${cell?.value ?? ""}".`);
    return null;
  }

  type(cell: Cell | undefined, what: string): TypeRef | null {
    const t = parseType(cell?.value ?? "");
    if (!t) {
      this.error(
        "CS220",
        cell?.line ?? 0,
        `${what}: unknown type "${cell?.value ?? ""}". Use string, integer, number, boolean, a SchemaName, $ref:EnumName, or one of these followed by [].`,
      );
    }
    return t;
  }

  constraints(cell: Cell | undefined, t: TypeRef | null, where: "field" | "parameter", what: string): Constraints {
    const { constraints, problems } = parseConstraints(cell?.value ?? "");
    for (const p of problems) this.error("CS210", cell?.line ?? 0, `${what}: ${p}`);
    if (t) for (const p of constraintProblems(t, constraints, where)) this.error("CS211", cell?.line ?? 0, `${what}: ${p}`);
    return constraints;
  }

  /**
   * Reads a parameter table; "None." gives an empty list. Rows named in `lenient` (security headers,
   * which become security schemes rather than parameters) only need a name.
   */
  params(body: Body | undefined, what: string, lenient: ReadonlySet<string> = new Set()): Param[] {
    if (!body || body.none) return [];
    const rows = readTable(this.file, body, PARAM_COLUMNS, what, this.out);
    if (!rows) return [];
    const out: Param[] = [];
    const seen = new Set<string>();
    for (const row of rows) {
      const name = this.required(row, "Name", what);
      const label = `${what}, "${name ?? "?"}"`;
      if (name && lenient.has(name.toLowerCase())) {
        if (seen.has(name)) this.error("CS205", row.Name?.line ?? 0, `${what}: "${name}" is listed twice.`);
        seen.add(name);
        out.push({ name, type: { kind: "plain", name: "string", array: false }, required: row.Required?.value !== "N", constraints: {}, description: row.Description?.value ?? "", line: row.Name?.line ?? 0 });
        continue;
      }
      const t = this.type(row.Type, label);
      const required = this.yesNo(row.Required, label);
      const constraints = this.constraints(row.Constraints, t, "parameter", label);
      if (name && seen.has(name)) this.error("CS205", row.Name?.line ?? 0, `${what}: "${name}" is listed twice.`);
      if (name) seen.add(name);
      if (name && t && required !== null) {
        out.push({ name, type: t, required, constraints, description: row.Description?.value ?? "", line: row.Name?.line ?? 0 });
      }
    }
    return out;
  }

  /** Reads a field table under a `####` schema heading. */
  schema(heading: Heading): SchemaDef {
    const body = this.md.body(heading);
    const what = `Schema ${heading.text}`;
    const def: SchemaDef = { name: heading.text, extends: [], fields: [], file: this.file, line: heading.line };
    for (const t of body.text) {
      const m = /^\*\*Extends:\*\*\s*(.+)$/.exec(t.text) ?? /^Extends:\s*(.+)$/.exec(t.text);
      if (!m?.[1]) continue;
      for (const name of m[1].split(",").map((n) => n.replace(/`/g, "").trim()).filter((n) => n !== "")) def.extends.push({ name, line: t.line });
    }
    // "None." under a schema heading: an object with no fields of its own, such as an empty response body.
    if (body.none) return def;
    const rows = readTable(this.file, body, FIELD_COLUMNS, what, this.out);
    if (!rows) return def;
    const seen = new Set<string>();
    for (const row of rows) {
      const name = this.required(row, "Field", what);
      const label = `${what}, field "${name ?? "?"}"`;
      if (name && name.includes(".")) this.error("CS204", row.Field?.line ?? 0, `${label}: field names cannot contain dots; nest with a schema instead.`);
      const t = this.type(row.Type, label);
      const required = this.yesNo(row.Required, label);
      const constraints = this.constraints(row.Constraints, t, "field", label);
      if (name && seen.has(name)) this.error("CS205", row.Field?.line ?? 0, `${what}: field "${name}" is listed twice.`);
      if (name) seen.add(name);
      if (name && t && required !== null) {
        const field: Field = { name, type: t, required, constraints, description: row.Description?.value ?? "", line: row.Field?.line ?? 0 };
        if (!isBlank(row.Example)) {
          const example = typedValue(t, row.Example?.value ?? "");
          if (example !== undefined) field.example = example;
        }
        def.fields.push(field);
      }
    }
    return def;
  }

  /**
   * The section's fenced json block, or undefined for "None.". Reports invalid JSON (CS400).
   * Blocks in other languages (http, text) are illustrations and are not read.
   */
  json(body: Body | undefined, what: string): unknown {
    if (!body || body.none) return undefined;
    const block = body.code.find((c) => c.lang === "json" || c.lang === "");
    if (!block) return undefined;
    try {
      return JSON.parse(block.text) as unknown;
    } catch (err) {
      this.error("CS400", block.line, `${what} is not valid JSON: ${(err as Error).message}.`);
      return undefined;
    }
  }
}

function freeText(body: Body | undefined): string | undefined {
  if (!body || body.none) return undefined;
  const t = body.text.map((l) => l.text).join("\n").trim();
  return t === "" ? undefined : t;
}

/** Reads `2-shared/conventions.md`. */
export function readConventions(file: string, text: string, out: Diagnostic[]): Conventions {
  const r = new Reader(file, text, out);
  const conv: Conventions = {
    file,
    title: "",
    version: "",
    basePath: "",
    servers: [],
    tags: [],
    security: [],
    standardHeaders: [],
    standardErrors: [],
    paging: [],
  };

  const api = r.section(2, "API");
  if (!api) {
    r.error("CS110", 0, `Missing the "## API" section (Title, Version, Base Path).`);
  } else {
    const kv = readKeyValues(file, api.body, "API", out);
    if (kv) {
      const known = new Set(["Title", "Version", "Base Path", "Servers", "Description", "Contact"]);
      for (const [key, cell] of kv) if (!known.has(key)) r.error("CS230", cell.line, `API: unknown key "${key}". Use ${[...known].join(", ")}.`);
      for (const key of ["Title", "Version", "Base Path"]) {
        if (isBlank(kv.get(key))) r.error("CS230", api.heading.line, `API: the "${key}" row is missing or empty.`);
      }
      conv.title = kv.get("Title")?.value ?? "";
      conv.version = kv.get("Version")?.value ?? "";
      conv.basePath = (kv.get("Base Path")?.value ?? "").replace(/\/+$/, "");
      const servers = kv.get("Servers");
      if (!isBlank(servers)) conv.servers = (servers?.value ?? "").split(";").map((s) => s.trim().replace(/\/+$/, "")).filter((s) => s !== "");
      const description = kv.get("Description");
      if (!isBlank(description)) conv.description = description?.value ?? "";
      const contact = kv.get("Contact");
      if (!isBlank(contact)) conv.contact = contact?.value ?? "";
    }
  }

  const tags = r.section(2, "Tags");
  if (tags && !tags.body.none) {
    const rows = readTable(file, tags.body, ["Name", "Description"], "Tags", out) ?? [];
    for (const row of rows) {
      const name = r.required(row, "Name", "Tags");
      if (name) conv.tags.push({ name, description: row.Description?.value ?? "" });
    }
  }

  const security = r.section(2, "Security");
  if (security && !security.body.none) {
    const rows = readTable(file, security.body, ["Name", "Type", "Scheme", "In", "Header", "Description"], "Security", out) ?? [];
    for (const row of rows) {
      const name = r.required(row, "Name", "Security");
      const type = row.Type?.value;
      if (!name) continue;
      if (type === "http") {
        const [scheme = "bearer", ...format] = (isBlank(row.Scheme) ? "bearer" : (row.Scheme?.value ?? "bearer")).split(/\s+/);
        const def: SecurityScheme = { name, type: "http", scheme, description: row.Description?.value ?? "" };
        if (format.length > 0) def.bearerFormat = format.join(" ");
        conv.security.push(def);
      } else if (type === "apiKey") {
        const header = r.required(row, "Header", `Security, "${name}"`);
        if (header) conv.security.push({ name, type: "apiKey", header, description: row.Description?.value ?? "" });
      } else {
        r.error("CS220", row.Type?.line ?? 0, `Security, "${name}": Type must be http or apiKey, not "${type ?? ""}".`);
      }
    }
  }

  conv.standardHeaders = r.params(r.section(2, "Standard Headers")?.body, "Standard Headers");

  const errors = r.section(2, "Standard Error Responses");
  if (errors && !errors.body.none) {
    const rows = readTable(file, errors.body, ["Status", "Schema", "Description"], "Standard Error Responses", out) ?? [];
    for (const row of rows) {
      const status = r.required(row, "Status", "Standard Error Responses");
      if (status && !/^[1-5]\d\d$/.test(status)) r.error("CS220", row.Status?.line ?? 0, `Standard Error Responses: "${status}" is not an HTTP status code.`);
      if (status) conv.standardErrors.push({ status, schema: isBlank(row.Schema) ? "" : (row.Schema?.value ?? ""), description: row.Description?.value ?? "" });
    }
  }

  const paging = r.section(2, "Paging");
  if (paging && paging.body.tables.length > 0) conv.paging = r.params(paging.body, "Paging");

  return conv;
}

/** Reads every `####` schema in a shared file (schemas.md or errors.md). */
export function readSharedSchemas(file: string, text: string, out: Diagnostic[]): SchemaDef[] {
  const r = new Reader(file, text, out);
  return r.md.headings.filter((h) => h.level === 4).map((h) => r.schema(h));
}

/** "FailedAccessAttempt" or "failed access" becomes "FAILED_ACCESS_ATTEMPT" / "FAILED_ACCESS". */
function screamingSnake(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/** Reads `2-shared/enums.md`. */
export function readEnums(file: string, text: string, out: Diagnostic[]): EnumDef[] {
  const r = new Reader(file, text, out);
  const enums: EnumDef[] = [];
  for (const h of r.md.headings.filter((x) => x.level === 4)) {
    const rows = readTable(file, r.md.body(h), ["Value", "Description"], `Enum ${h.text}`, out) ?? [];
    const def: EnumDef = { name: h.text, values: [], file, line: h.line };
    for (const row of rows) {
      const value = r.required(row, "Value", `Enum ${h.text}`);
      if (value && !/^[A-Z][A-Z0-9_]*$/.test(value)) {
        // A warning: existing systems often fix their values, and OpenAPI accepts any string.
        out.push(
          diagnostic("CS206", "warning", file, row.Value?.line ?? 0, `Enum ${h.text}: "${value}" is not SCREAMING_SNAKE_CASE (for example ${screamingSnake(value)}). Keep it if an existing system uses this value.`),
        );
      }
      if (value) def.values.push({ value, description: row.Description?.value ?? "" });
    }
    enums.push(def);
  }
  return enums;
}

/** Reads one endpoint file. Its structure is checked separately (structure.ts). */
export function readEndpoint(file: string, text: string, out: Diagnostic[], conventions?: Conventions): Endpoint {
  const r = new Reader(file, text, out);
  const ep: Endpoint = {
    file,
    tag: "",
    operationId: "",
    verb: "",
    url: "",
    summary: "",
    description: "",
    pathParams: [],
    queryParams: [],
    headers: [],
    successes: [],
    standardErrors: [],
    localSchemas: [],
    sharedRefs: [],
    validationErrors: [],
    lines: {
      general: 0,
      tag: 0,
      operationId: 0,
      verb: 0,
      url: 0,
      pathParams: 0,
      body: 0,
      successes: 0,
      standardErrors: {},
      requestWrapper: 0,
      sharedRefs: {},
      validationErrors: 0,
      requestExample: 0,
      successExample: 0,
      validationErrorExample: 0,
    },
    samples: { request: "none", success: "none", validationError: "none" },
  };

  const general = r.section(2, "General");
  if (general) {
    ep.lines.general = general.heading.line;
    const kv = readKeyValues(file, general.body, "General", out);
    if (kv) {
      const keys = ["Tag", "OperationId", "Verb", "URL", "Summary", "Description"];
      for (const [key, cell] of kv) if (!keys.includes(key)) r.error("CS230", cell.line, `General: unknown key "${key}". Use ${keys.join(", ")}.`);
      for (const key of keys) if (isBlank(kv.get(key))) r.error("CS230", general.heading.line, `General: the "${key}" row is missing or empty.`);
      ep.tag = kv.get("Tag")?.value ?? "";
      ep.operationId = kv.get("OperationId")?.value ?? "";
      ep.verb = kv.get("Verb")?.value ?? "";
      ep.url = kv.get("URL")?.value ?? "";
      ep.summary = kv.get("Summary")?.value ?? "";
      ep.description = kv.get("Description")?.value ?? "";
      ep.lines.tag = kv.get("Tag")?.line ?? general.heading.line;
      ep.lines.operationId = kv.get("OperationId")?.line ?? general.heading.line;
      ep.lines.verb = kv.get("Verb")?.line ?? general.heading.line;
      ep.lines.url = kv.get("URL")?.line ?? general.heading.line;
      const verb = kv.get("Verb");
      if (!isBlank(verb) && !(VERBS as readonly string[]).includes(ep.verb)) {
        r.error("CS231", verb?.line ?? 0, `General: Verb "${ep.verb}" must be one of ${VERBS.join(", ")}.`);
      }
      const url = kv.get("URL");
      if (!isBlank(url) && (!ep.url.startsWith("/") || ep.url.includes("?") || /\s/.test(ep.url))) {
        r.error("CS232", url?.line ?? 0, `General: URL "${ep.url}" must start with "/", without the base path, spaces or a query string.`);
      }
    }
  }

  const access = freeText(r.section(2, "Access Restrictions")?.body);
  if (access !== undefined) ep.access = access;

  const request = r.section(2, "Request");
  const pathSection = r.section(3, "Path Parameters", request?.heading);
  ep.lines.pathParams = pathSection?.heading.line ?? 0;
  ep.pathParams = r.params(pathSection?.body, "Path Parameters");
  ep.queryParams = r.params(r.section(3, "Query Parameters", request?.heading)?.body, "Query Parameters");
  const securityHeaders = new Set((conventions?.security ?? []).map((s) => (s.type === "http" ? "authorization" : (s.header ?? "").toLowerCase())));
  ep.headers = r.params(r.section(3, "Headers", request?.heading)?.body, "Headers", securityHeaders);

  const body = r.section(3, "Body", request?.heading);
  ep.lines.body = body?.heading.line ?? 0;
  if (body && !body.body.none && body.body.list.length > 0) {
    const items = new Map<string, { value: string; line: number }>();
    for (const item of body.body.list) {
      const m = /^([A-Za-z]+)\s*:\s*(.*)$/.exec(item.text);
      if (m?.[1]) items.set(m[1], { value: (m[2] ?? "").replace(/^`|`$/g, "").trim(), line: item.line });
      else r.error("CS201", item.line, `Body: each line is "key: value", with the keys schema, contentType and required.`);
    }
    const schema = items.get("schema");
    if (!schema || schema.value === "") r.error("CS202", body.heading.line, `Body: the "schema" line is missing.`);
    const required = items.get("required");
    if (required && required.value !== "Y" && required.value !== "N") r.error("CS203", required.line, `Body: required must be Y or N, not "${required.value}".`);
    if (schema && schema.value !== "") {
      ep.body = {
        schema: schema.value,
        contentType: items.get("contentType")?.value || "application/json",
        required: (required?.value ?? "Y") === "Y",
        line: schema.line,
      };
    }
  }

  const response = r.section(2, "Response");
  const successes = r.section(3, "Success Responses", response?.heading);
  ep.lines.successes = successes?.heading.line ?? 0;
  if (successes && !successes.body.none) {
    const rows = readTable(file, successes.body, ["Status", "Schema", "Description"], "Success Responses", out) ?? [];
    for (const row of rows) {
      const status = r.required(row, "Status", "Success Responses");
      if (status && !/^2\d\d$/.test(status)) r.error("CS220", row.Status?.line ?? 0, `Success Responses: "${status}" is not a 2xx status code.`);
      if (!status) continue;
      const entry: Endpoint["successes"][number] = { status, description: row.Description?.value ?? "", line: row.Status?.line ?? 0 };
      if (!isBlank(row.Schema)) entry.schema = row.Schema?.value ?? "";
      ep.successes.push(entry);
    }
  }
  const standard = r.section(3, "Standard Error Responses", response?.heading);
  if (standard && !standard.body.none) {
    for (const item of standard.body.list) {
      const m = /^(\d{3})\b/.exec(item.text);
      if (m?.[1]) {
        ep.standardErrors.push(m[1]);
        ep.lines.standardErrors[m[1]] = item.line;
      }
      else r.error("CS220", item.line, `Standard Error Responses: "${item.text}" does not start with a status code, for example "404 Not Found".`);
    }
  }

  const contract = r.section(2, "Contract Schemas");
  const holders: [string, (h: Heading) => void][] = [
    ["Request Wrapper", (h) => (ep.requestWrapper = r.schema(h))],
    ["Response Wrapper", (h) => (ep.responseWrapper = r.schema(h))],
    ["Endpoint-Local Schemas", (h) => ep.localSchemas.push(r.schema(h))],
  ];
  for (const [name, take] of holders) {
    const holder = r.md.find(3, name, contract?.heading);
    if (!holder) continue;
    if (name === "Request Wrapper") ep.lines.requestWrapper = holder.line;
    const schemas = r.md.children(holder, 4);
    if (name !== "Endpoint-Local Schemas" && schemas.length > 1) {
      r.error("CS112", schemas[1]?.line ?? holder.line, `${name} holds one schema; move "${schemas[1]?.text ?? ""}" to Endpoint-Local Schemas.`);
    }
    for (const h of name === "Endpoint-Local Schemas" ? schemas : schemas.slice(0, 1)) take(h);
  }
  const refs = r.section(3, "Shared References", contract?.heading);
  if (refs && !refs.body.none) {
    for (const item of refs.body.list) {
      const name = item.text.replace(/^`|`$/g, "").trim();
      ep.sharedRefs.push(name);
      ep.lines.sharedRefs[name] = item.line;
    }
  }

  const errors = r.section(2, "Validation Errors");
  ep.lines.validationErrors = errors?.heading.line ?? 0;
  if (errors && !errors.body.none) {
    const rows = readTable(file, errors.body, ["Status", "Code", "Field", "Message", "Condition"], "Validation Errors", out) ?? [];
    for (const row of rows) {
      const status = r.required(row, "Status", "Validation Errors");
      const code = r.required(row, "Code", "Validation Errors");
      if (status && !/^4\d\d$/.test(status)) r.error("CS220", row.Status?.line ?? 0, `Validation Errors: "${status}" is not a 4xx status code.`);
      if (status && code) {
        ep.validationErrors.push({
          status,
          code,
          field: isBlank(row.Field) ? "" : (row.Field?.value ?? ""),
          message: row.Message?.value ?? "",
          condition: row.Condition?.value ?? "",
          line: row.Code?.line ?? 0,
        });
      }
    }
  }

  const samples = r.section(2, "Sample Data");
  const sample = (name: string): { body?: Body; state: SampleState; line: number } => {
    const s = r.section(3, name, samples?.heading);
    if (!s) return { state: "none", line: 0 };
    const block = s.body.code.find((c) => c.lang === "json" || c.lang === "");
    const state: SampleState = s.body.none ? "none" : block ? "json" : "other";
    return { body: s.body, state, line: block?.line ?? s.heading.line };
  };
  const reqS = sample("Request Example");
  const okS = sample("Success Response Example");
  const badS = sample("Validation Error Example");
  ep.samples = { request: reqS.state, success: okS.state, validationError: badS.state };
  ep.lines.requestExample = reqS.line;
  ep.lines.successExample = okS.line;
  ep.lines.validationErrorExample = badS.line;
  const req = r.json(reqS.body, "Request Example");
  if (req !== undefined) ep.requestExample = req;
  const ok = r.json(okS.body, "Success Response Example");
  if (ok !== undefined) ep.successExample = ok;
  const bad = r.json(badS.body, "Validation Error Example");
  if (bad !== undefined) ep.validationErrorExample = bad;

  return ep;
}

/**
 * Checks that every schema and enum named in a type resolves (CS300).
 * Shared files see shared names; an endpoint also sees its own wrappers and local schemas.
 */
export function checkReferences(model: ApiModel, out: Diagnostic[]): void {
  const sharedSchemas = new Set([...model.schemas, ...model.errors].map((s) => s.name));
  const enums = new Set(model.enums.map((e) => e.name));

  // Schemas and enums share one set of names, so SchemaName and $ref:Name can point at either.
  const check = (file: string, line: number, t: TypeRef, schemas: Set<string>, what: string) => {
    if (t.kind !== "plain" && !schemas.has(t.name) && !enums.has(t.name)) {
      out.push(diagnostic("CS300", "error", file, line, `${what}: "${t.name}" is not defined as a schema here or in the shared files, or as a shared enum.`));
    }
  };

  const checkExtends = (s: SchemaDef, schemas: Set<string>) => {
    for (const base of s.extends) {
      if (base.name === s.name) out.push(diagnostic("CS300", "error", s.file, base.line, `Schema ${s.name} cannot extend itself.`));
      else if (!schemas.has(base.name)) {
        const why = enums.has(base.name) ? "is an enum; a schema can only extend another schema" : "is not defined as a schema here or in the shared files";
        out.push(diagnostic("CS300", "error", s.file, base.line, `Schema ${s.name} extends "${base.name}", which ${why}.`));
      }
    }
  };

  for (const s of [...model.schemas, ...model.errors]) {
    checkExtends(s, sharedSchemas);
    for (const f of s.fields) check(s.file, f.line, f.type, sharedSchemas, `Schema ${s.name}, field "${f.name}"`);
  }
  for (const p of [...model.conventions.standardHeaders, ...model.conventions.paging]) check(model.conventions.file, p.line, p.type, sharedSchemas, `Parameter "${p.name}"`);

  for (const ep of model.endpoints) {
    const own = [ep.requestWrapper, ep.responseWrapper, ...ep.localSchemas].filter((s): s is SchemaDef => s !== undefined);
    const visible = new Set([...sharedSchemas, ...own.map((s) => s.name)]);
    for (const s of own) {
      checkExtends(s, visible);
      for (const f of s.fields) check(ep.file, f.line, f.type, visible, `Schema ${s.name}, field "${f.name}"`);
    }
    for (const p of [...ep.pathParams, ...ep.queryParams, ...ep.headers]) check(ep.file, p.line, p.type, visible, `Parameter "${p.name}"`);
    if (ep.body && !visible.has(ep.body.schema)) {
      out.push(diagnostic("CS300", "error", ep.file, ep.body.line, `Body: schema "${ep.body.schema}" is not defined. Add it under Request Wrapper.`));
    }
    for (const s of ep.successes) {
      if (s.schema && !visible.has(s.schema)) {
        out.push(diagnostic("CS300", "error", ep.file, s.line, `Success Responses: schema "${s.schema}" is not defined. Add it under Response Wrapper.`));
      }
    }
  }
}
