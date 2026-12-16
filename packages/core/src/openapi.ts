import type { ApiModel, Endpoint, EnumDef, Field, Param, SchemaDef, SecurityScheme } from "./model.js";
import { VERBS } from "./model.js";
import type { OpenApiVersion } from "./settings.js";
import { typedValue, type Constraints, type TypeRef } from "./types.js";

/** A JSON object whose keys keep the order they were added in, so output diffs stay clean. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

const ref = (kind: "schemas" | "parameters" | "responses", name: string): Obj => ({ $ref: `#/components/${kind}/${name}` });

/** Adds a key only when the value is given, so optional parts leave no empty keys. */
function put(o: Obj, key: string, value: Json | undefined): void {
  if (value === undefined) return;
  if (typeof value === "string" && value === "") return;
  if (Array.isArray(value) && value.length === 0) return;
  o[key] = value;
}

class Builder {
  readonly v31: boolean;
  constructor(
    readonly model: ApiModel,
    version: OpenApiVersion,
  ) {
    this.v31 = version === "3.1";
  }

  /** The schema for a type and its constraints, with an optional description and example. */
  typeSchema(t: TypeRef, c: Constraints, description?: string, example?: unknown): Obj {
    const one = (item: TypeRef): Obj => {
      if (item.kind === "plain") return { type: item.name };
      return ref("schemas", item.name);
    };
    let base: Obj;
    if (t.array) {
      base = { type: "array", items: one({ ...t, array: false }) };
      put(base, "minItems", c.min);
      put(base, "maxItems", c.max);
    } else {
      base = one(t);
      if (t.kind === "plain") {
        put(base, "format", c.format);
        put(base, "pattern", c.pattern);
        put(base, "enum", c.enum);
        if (t.name === "string") {
          put(base, "minLength", c.min);
          put(base, "maxLength", c.max);
        } else if (t.name !== "boolean") {
          put(base, "minimum", c.min);
          put(base, "maximum", c.max);
        }
      }
    }
    if (c.default !== undefined) put(base, "default", typedValue({ ...t, array: false }, c.default) as Json);

    const isRef = !t.array && t.kind !== "plain";
    const hasExtras = c.nullable || c.readOnly || (description !== undefined && description !== "");
    let out: Obj = base;
    if (isRef && hasExtras && !this.v31) {
      // OpenAPI 3.0 ignores keys beside $ref, so wrap it.
      out = { allOf: [base] };
    }
    if (c.nullable) {
      if (!this.v31) out.nullable = true;
      else if (isRef) out = { anyOf: [base, { type: "null" }] };
      else out.type = [out.type as string, "null"];
    }
    if (c.readOnly) out.readOnly = true;
    put(out, "description", description);
    if (example !== undefined) {
      if (this.v31) out.examples = [example as Json];
      else out.example = example as Json;
    }
    return out;
  }

  objectSchema(s: SchemaDef): Obj {
    const own: Obj = { type: "object" };
    put(own, "required", s.fields.filter((f) => f.required).map((f) => f.name));
    const props: Obj = {};
    for (const f of s.fields) props[f.name] = this.field(f);
    own.properties = props;
    if (s.extends.length === 0) return own;
    // Extends: the bases, then this schema's own fields when it has any.
    const parts: Json[] = s.extends.map((b) => ref("schemas", b.name));
    if (s.fields.length > 0) parts.push(own);
    return { allOf: parts };
  }

  field(f: Field): Obj {
    return this.typeSchema(f.type, f.constraints, f.description, f.example);
  }

  enumSchema(e: EnumDef): Obj {
    const out: Obj = { type: "string" };
    put(out, "description", e.values.map((v) => `- \`${v.value}\`: ${v.description}`).join("\n"));
    out.enum = e.values.map((v) => v.value);
    const descriptions: Obj = {};
    for (const v of e.values) descriptions[v.value] = v.description;
    out["x-enum-descriptions"] = descriptions;
    return out;
  }

  parameter(p: Param, where: "path" | "query" | "header", required = p.required): Obj {
    const out: Obj = { name: p.name, in: where };
    put(out, "description", p.description);
    out.required = where === "path" ? true : required;
    out.schema = this.typeSchema(p.type, p.constraints);
    if (where === "query" && p.type.array) {
      out.style = "form";
      out.explode = true;
    }
    return out;
  }

  /** The header name a security scheme reads. */
  static schemeHeader(s: SecurityScheme): string {
    return s.type === "http" ? "Authorization" : (s.header ?? "");
  }

  operation(ep: Endpoint): Obj {
    const conv = this.model.conventions;
    const op: Obj = { tags: [ep.tag] };
    put(op, "summary", ep.summary);
    put(op, "description", ep.access ? `${ep.description}\n\n### Access restrictions\n\n${ep.access}` : ep.description);
    op.operationId = ep.operationId;

    const parameters: Json[] = [];
    for (const p of ep.pathParams) parameters.push(this.parameter(p, "path"));
    for (const p of ep.queryParams) {
      const shared = conv.paging.find((s) => s.name === p.name);
      parameters.push(shared && sameParam(shared, p) ? ref("parameters", p.name) : this.parameter(p, "query"));
    }
    const schemeHeaders = new Map(conv.security.map((s) => [Builder.schemeHeader(s).toLowerCase(), s.name]));
    const usedSchemes = new Set<string>();
    for (const h of ep.headers) {
      const scheme = schemeHeaders.get(h.name.toLowerCase());
      if (scheme) {
        usedSchemes.add(scheme);
        continue;
      }
      const standard = conv.standardHeaders.find((s) => s.name.toLowerCase() === h.name.toLowerCase());
      if (standard && standard.required === h.required) parameters.push(ref("parameters", standard.name));
      else if (standard) parameters.push(this.parameter(standard, "header", h.required));
      else parameters.push(this.parameter(h, "header"));
    }
    put(op, "parameters", parameters);

    if (ep.body) {
      const media: Obj = { schema: ref("schemas", ep.body.schema) };
      if (ep.requestExample !== undefined) media.example = ep.requestExample as Json;
      op.requestBody = { required: ep.body.required, content: { [ep.body.contentType]: media } };
    }

    op.responses = this.responses(ep);

    if (conv.security.length > 0 && usedSchemes.size < conv.security.length) {
      const requirement: Obj = {};
      for (const s of conv.security) if (usedSchemes.has(s.name)) requirement[s.name] = [];
      op.security = usedSchemes.size === 0 ? [] : [requirement];
    }
    return op;
  }

  responses(ep: Endpoint): Obj {
    const conv = this.model.conventions;
    const entries = new Map<string, Json>();
    ep.successes.forEach((s, i) => {
      const r: Obj = { description: s.description || "Success" };
      if (s.schema) {
        const media: Obj = { schema: ref("schemas", s.schema) };
        if (i === 0 && ep.successExample !== undefined) media.example = ep.successExample as Json;
        r.content = { "application/json": media };
      }
      entries.set(s.status, r);
    });

    const byStatus = new Map<string, Endpoint["validationErrors"]>();
    for (const v of ep.validationErrors) byStatus.set(v.status, [...(byStatus.get(v.status) ?? []), v]);
    const statuses = new Set([...ep.standardErrors, ...byStatus.keys()]);
    const exampleStatus = (ep.validationErrorExample as { status?: unknown } | undefined)?.status;

    for (const status of [...statuses].sort()) {
      const shared = conv.standardErrors.find((e) => e.status === status);
      const errors = byStatus.get(status);
      if (!errors) {
        entries.set(status, shared ? ref("responses", status) : { description: "Error", content: { "application/json": { schema: ref("schemas", "ErrorResponse") } } });
        continue;
      }
      const lines = errors.map((e) => `- \`${e.code}\`${e.field ? ` (${e.field})` : ""}: ${e.message}`);
      const description = `${shared?.description ? `${shared.description}\n\n` : ""}Validation errors:\n\n${lines.join("\n")}`;
      const media: Obj = { schema: ref("schemas", shared?.schema || "ErrorResponse") };
      if (ep.validationErrorExample !== undefined && (exampleStatus === undefined || String(exampleStatus) === status)) {
        media.example = ep.validationErrorExample as Json;
      }
      entries.set(status, {
        description,
        content: { "application/json": media },
        "x-validation-errors": errors.map((e) => {
          const o: Obj = { code: e.code };
          put(o, "field", e.field);
          o.message = e.message;
          put(o, "condition", e.condition);
          return o;
        }),
      });
    }

    const out: Obj = {};
    for (const key of [...entries.keys()].sort()) out[key] = entries.get(key) ?? null;
    return out;
  }

  document(): Obj {
    const m = this.model;
    const conv = m.conventions;
    const info: Obj = { title: conv.title, version: conv.version };
    put(info, "description", conv.description);
    if (conv.contact) {
      info.contact = conv.contact.includes("@") ? { email: conv.contact } : /^https?:/.test(conv.contact) ? { url: conv.contact } : { name: conv.contact };
    }

    const doc: Obj = { openapi: this.v31 ? "3.1.0" : "3.0.3", info };
    doc.servers = (conv.servers.length > 0 ? conv.servers : [""]).map((s) => ({ url: `${s}${conv.basePath}` || "/" }));
    if (conv.security.length > 0) {
      const all: Obj = {};
      for (const s of conv.security) all[s.name] = [];
      doc.security = [all];
    }
    put(
      doc,
      "tags",
      conv.tags.map((t) => {
        const o: Obj = { name: t.name };
        put(o, "description", t.description);
        return o;
      }),
    );

    const endpoints = [...m.endpoints].sort((a, b) => (a.file < b.file ? -1 : 1));
    const paths: Obj = {};
    for (const url of [...new Set(endpoints.map((e) => e.url))].sort()) {
      const item: Obj = {};
      for (const verb of VERBS) {
        const ep = endpoints.find((e) => e.url === url && e.verb === verb);
        if (ep) item[verb.toLowerCase()] = this.operation(ep);
      }
      paths[url] = item;
    }
    doc.paths = paths;

    const schemas: Obj = {};
    for (const s of m.schemas) schemas[s.name] = this.objectSchema(s);
    for (const e of m.enums) schemas[e.name] = this.enumSchema(e);
    for (const s of m.errors) schemas[s.name] = this.objectSchema(s);
    for (const ep of endpoints) for (const s of [ep.requestWrapper, ep.responseWrapper]) if (s) schemas[s.name] = this.objectSchema(s);
    for (const ep of endpoints) for (const s of ep.localSchemas) schemas[s.name] = this.objectSchema(s);

    const parameters: Obj = {};
    for (const p of conv.standardHeaders) parameters[p.name] = this.parameter(p, "header");
    for (const p of conv.paging) parameters[p.name] = this.parameter(p, "query");

    const responses: Obj = {};
    for (const e of conv.standardErrors) {
      responses[e.status] = { description: e.description || "Error", content: { "application/json": { schema: ref("schemas", e.schema || "ErrorResponse") } } };
    }

    const securitySchemes: Obj = {};
    for (const s of conv.security) {
      const o: Obj = s.type === "http" ? { type: "http", scheme: s.scheme ?? "bearer" } : { type: "apiKey", in: "header", name: s.header ?? "" };
      put(o, "bearerFormat", s.bearerFormat);
      put(o, "description", s.description);
      securitySchemes[s.name] = o;
    }

    const components: Obj = { schemas };
    if (Object.keys(parameters).length > 0) components.parameters = parameters;
    if (Object.keys(responses).length > 0) components.responses = responses;
    if (Object.keys(securitySchemes).length > 0) components.securitySchemes = securitySchemes;
    doc.components = components;
    return doc;
  }
}

/** True when an endpoint's parameter row is the same as the shared one, so it can be a $ref. */
function sameParam(a: Param, b: Param): boolean {
  return (
    a.required === b.required &&
    JSON.stringify(a.type) === JSON.stringify(b.type) &&
    JSON.stringify(a.constraints) === JSON.stringify(b.constraints)
  );
}

/** Builds the OpenAPI document from a model that has no errors. */
export function buildOpenApi(model: ApiModel, version: OpenApiVersion): Obj {
  return new Builder(model, version).document();
}
