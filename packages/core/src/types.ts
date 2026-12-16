/** A value in a Type column (docs/format-spec.md section 2.1). */
export type TypeRef =
  | { kind: "plain"; name: "string" | "integer" | "number" | "boolean"; array: boolean }
  | { kind: "schema"; name: string; array: boolean }
  | { kind: "enum"; name: string; array: boolean };

const PLAIN = new Set(["string", "integer", "number", "boolean"]);
/** Schema and enum names are PascalCase, so a lower-case word that is not a plain type is a typo (CS220). */
const SCHEMA_NAME = /^[A-Z][A-Za-z0-9]*$/;

/** Reads a Type cell. Returns null when it is not a known form (CS220). */
export function parseType(value: string): TypeRef | null {
  let v = value.trim();
  const array = v.endsWith("[]");
  if (array) v = v.slice(0, -2);
  if (PLAIN.has(v)) return { kind: "plain", name: v as "string" | "integer" | "number" | "boolean", array };
  if (v.startsWith("$ref:")) {
    const name = v.slice(5);
    return SCHEMA_NAME.test(name) ? { kind: "enum", name, array } : null;
  }
  return SCHEMA_NAME.test(v) ? { kind: "schema", name: v, array } : null;
}

export function formatType(t: TypeRef): string {
  const base = t.kind === "enum" ? `$ref:${t.name}` : t.name;
  return t.array ? `${base}[]` : base;
}

/** The tokens of a Constraints cell (docs/format-spec.md section 2.2). */
export interface Constraints {
  min?: number;
  max?: number;
  format?: string;
  pattern?: string;
  /** Allowed values of a string, from `enum:A|B|C`. */
  enum?: string[];
  default?: string;
  nullable?: boolean;
  readOnly?: boolean;
}

/** Splits a Constraints cell on commas, keeping a `pattern:/…/` whole even when it holds commas. */
function tokens(value: string): string[] {
  const out: string[] = [];
  let rest = value.trim();
  while (rest !== "") {
    if (rest.startsWith("pattern:") && !rest.startsWith("pattern:/")) {
      // A pattern without slashes runs to the end of the cell, so it can hold commas.
      out.push(rest.trim());
      break;
    }
    if (rest.startsWith("pattern:/")) {
      const close = lastSlashBeforeCommaOrEnd(rest);
      const end = close === -1 ? rest.length : close + 1;
      out.push(rest.slice(0, end).trim());
      rest = rest.slice(end).replace(/^\s*,/, "").trim();
      continue;
    }
    const comma = rest.indexOf(",");
    out.push((comma === -1 ? rest : rest.slice(0, comma)).trim());
    rest = comma === -1 ? "" : rest.slice(comma + 1).trim();
  }
  return out.filter((t) => t !== "");
}

/** Position of the slash that closes a pattern: the first "/" after "pattern:/" followed by a comma or the end. */
function lastSlashBeforeCommaOrEnd(s: string): number {
  for (let i = "pattern:/".length; i < s.length; i++) {
    if (s[i] === "/" && s[i - 1] !== "\\" && /^\s*(,|$)/.test(s.slice(i + 1))) return i;
  }
  return -1;
}

const NUMBER = "-?\\d+(?:\\.\\d+)?";

/** Reads a Constraints cell. Each problem is a message for CS210 (unknown or malformed token). */
export function parseConstraints(value: string): { constraints: Constraints; problems: string[] } {
  const constraints: Constraints = {};
  const problems: string[] = [];
  for (const token of tokens(value)) {
    let m: RegExpExecArray | null;
    if ((m = new RegExp(`^min:(${NUMBER})$`).exec(token))) constraints.min = Number(m[1]);
    else if ((m = new RegExp(`^max:(${NUMBER})$`).exec(token))) constraints.max = Number(m[1]);
    else if ((m = new RegExp(`^(${NUMBER})\\.\\.(${NUMBER})$`).exec(token))) {
      constraints.min = Number(m[1]);
      constraints.max = Number(m[2]);
    } else if ((m = /^format:([A-Za-z0-9-]+)$/.exec(token))) constraints.format = m[1] ?? "";
    else if ((m = /^pattern:\/(.+)\/$/.exec(token))) constraints.pattern = m[1] ?? "";
    else if ((m = /^pattern:([^/].*)$/.exec(token))) constraints.pattern = (m[1] ?? "").trim();
    else if ((m = /^enum:(.+)$/.exec(token))) {
      const values = (m[1] ?? "").split("|").map((v) => v.trim());
      if (values.some((v) => v === "")) problems.push(`"${token}" has an empty value. Write enum:A|B|C.`);
      else constraints.enum = values;
    }
    else if ((m = /^default:(.+)$/.exec(token))) constraints.default = (m[1] ?? "").trim();
    else if (token === "nullable") constraints.nullable = true;
    else if (token === "readOnly") constraints.readOnly = true;
    else problems.push(`Unknown or malformed constraint "${token}". Use min:N, max:N, N..M, format:F, pattern:/regex/, enum:A|B|C, default:V, nullable or readOnly.`);
  }
  if (constraints.min !== undefined && constraints.max !== undefined && constraints.min > constraints.max) {
    problems.push(`The minimum ${constraints.min} is greater than the maximum ${constraints.max}.`);
  }
  return { constraints, problems };
}

/**
 * Checks that each constraint applies to the type (CS211). `where` is "field" or "parameter":
 * readOnly applies to fields only.
 */
export function constraintProblems(t: TypeRef, c: Constraints, where: "field" | "parameter"): string[] {
  const problems: string[] = [];
  const named = t.kind === "plain" ? t.name : formatType({ ...t, array: false });
  const isString = t.kind === "plain" && t.name === "string" && !t.array;
  if ((c.min !== undefined || c.max !== undefined) && !t.array && t.kind !== "plain") {
    problems.push(`min and max do not apply to ${named}; they apply to strings, numbers and arrays.`);
  }
  if ((c.min !== undefined || c.max !== undefined) && !t.array && t.kind === "plain" && t.name === "boolean") {
    problems.push(`min and max do not apply to boolean.`);
  }
  if (c.format !== undefined && !isString) problems.push(`format applies to string only, not ${formatType(t)}.`);
  if (c.pattern !== undefined && !isString) problems.push(`pattern applies to string only, not ${formatType(t)}.`);
  if (c.enum !== undefined && !isString) problems.push(`enum:… applies to string only, not ${formatType(t)}. For a shared list, use $ref:EnumName.`);
  if (c.default !== undefined && (t.array || t.kind === "schema")) problems.push(`default applies to plain types and enums only, not ${formatType(t)}.`);
  if (c.readOnly && where === "parameter") problems.push(`readOnly applies to schema fields, not parameters.`);
  return problems;
}

/** Converts an Example or default cell to a JSON value of the type; undefined for schema types. */
export function typedValue(t: TypeRef, value: string): unknown {
  const one = (v: string): unknown => {
    if (t.kind === "schema") return undefined;
    if (t.kind === "plain" && (t.name === "integer" || t.name === "number")) {
      const n = Number(v);
      return v !== "" && Number.isFinite(n) ? n : v;
    }
    if (t.kind === "plain" && t.name === "boolean") return v === "true" ? true : v === "false" ? false : v;
    return v;
  };
  if (t.array) {
    const items = value
      .split(";")
      .map((s) => s.trim())
      .filter((s) => s !== "");
    if (t.kind === "schema") return undefined;
    return items.map(one);
  }
  return one(value);
}
