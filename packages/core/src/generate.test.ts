import { describe, expect, it } from "vitest";
import { generateProject, validateProject, type SourceFile } from "./project.js";
import { parseConstraints } from "./types.js";

const CONVENTIONS = `# Conventions

## API

|  |  |
| --- | --- |
| **Title** | \`Things API\` |
| **Version** | \`1.2.0\` |
| **Base Path** | \`/v1\` |
| **Servers** | \`https://api.contoso.example\` |

## Tags

| Name | Description |
| --- | --- |
| things | Things |

## Security

| Name | Type | Scheme | In | Header | Description |
| --- | --- | --- | --- | --- | --- |
| bearerAuth | http | bearer | - | - | Access token |
| subscriptionKey | apiKey | - | header | Ocp-Apim-Subscription-Key | Gateway key |

## Standard Headers

| Name | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| Idempotency-Key | string | N | 1..64 | Same on every retry |

## Standard Error Responses

| Status | Schema | Description |
| --- | --- | --- |
| 404 | ErrorResponse | Not found |
| 422 | ErrorResponse | Breaks a business rule |

## Paging

| Name | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| page | integer | N | min:1, default:1 | Page number |
`;

const ERRORS = `# Errors

## Schemas

#### ErrorResponse

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| status | integer | Y | 400..599 | Status | 422 |
| errors | ErrorDetail[] | N |  | Problems | |

#### ErrorDetail

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| code | string | Y | pattern:/^[A-Z]{1,3}[A-Z0-9_]*$/ | Code | NAME_TAKEN |
`;

const ENUMS = `# Enums

#### Colour

| Value | Description |
| --- | --- |
| RED | Red |
| BLUE | Blue |
`;

/** A complete POST endpoint; `edit` changes its text for one test. */
function createThing(edit: (t: string) => string = (t) => t): string {
  return edit(`# createThing

## General

|  |  |
| --- | --- |
| **Tag** | \`things\` |
| **OperationId** | \`createThing\` |
| **Verb** | \`POST\` |
| **URL** | \`/things/{groupId}\` |
| **Summary** | \`Create a thing\` |
| **Description** | \`Creates a thing in a group.\` |

## Access Restrictions

Members of the group.

## Request

### Path Parameters

| Name | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| groupId | string | Y | format:uuid | The group |

### Query Parameters

| Name | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| page | integer | N | min:1, default:1 | Page number |
| tag | string[] | N | max:5 | Tags |

### Headers

| Name | Type | Required | Constraints | Description |
| --- | --- | --- | --- | --- |
| Authorization | string | Y |  | Bearer token |
| Idempotency-Key | string | Y | 1..64 | Same on every retry |

### Body

- schema: \`createThingRequest\`
- contentType: \`application/json\`
- required: \`Y\`

## Response

### Success Responses

| Status | Schema | Description |
| --- | --- | --- |
| 201 | createThingResponse | The new thing |

### Standard Error Responses

- 404 Not Found

## Contract Schemas

### Request Wrapper

#### createThingRequest

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| name | string | Y | 1..50 | Name | Widget |
| colour | $ref:Colour | N | nullable | Colour | RED |

### Response Wrapper

#### createThingResponse

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| thing | Thing | Y |  | The thing | |

### Endpoint-Local Schemas

#### Thing

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| thingId | string | Y | readOnly | Id | T-1 |
| sizes | integer[] | N |  | Sizes | 1; 2 |
| active | boolean | Y |  | Active | true |

### Shared References

- ErrorResponse
- ErrorDetail
- Colour

## Validation Errors

| Status | Code | Field | Message | Condition |
| --- | --- | --- | --- | --- |
| 422 | NAME_TAKEN | name | That name is taken. | Another thing in the group has it |

## Sample Data

### Request Example

\`\`\`json
{ "name": "Widget", "colour": "RED" }
\`\`\`

### Success Response Example

\`\`\`json
{ "thing": { "thingId": "T-1", "active": true } }
\`\`\`

### Validation Error Example

\`\`\`json
{ "status": 422, "errors": [{ "code": "NAME_TAKEN" }] }
\`\`\`
`);
}

function api(endpoint = createThing()): SourceFile[] {
  return [
    { path: "2-shared/conventions.md", text: CONVENTIONS },
    { path: "2-shared/errors.md", text: ERRORS },
    { path: "2-shared/enums.md", text: ENUMS },
    { path: "3-endpoints/things/createThing.md", text: endpoint },
  ];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = any;

describe("generateProject", () => {
  it("builds the document from a clean API", () => {
    const { diagnostics, document } = generateProject(api());
    expect(diagnostics).toEqual([]);
    const doc = document as Doc;
    expect(doc.openapi).toBe("3.0.3");
    expect(doc.info).toEqual({ title: "Things API", version: "1.2.0" });
    expect(doc.servers).toEqual([{ url: "https://api.contoso.example/v1" }]);
    expect(Object.keys(doc.components.schemas)).toEqual(["Colour", "ErrorResponse", "ErrorDetail", "createThingRequest", "createThingResponse", "Thing"]);

    const op = doc.paths["/things/{groupId}"].post;
    expect(op.operationId).toBe("createThing");
    expect(op.description).toBe("Creates a thing in a group.\n\n### Access restrictions\n\nMembers of the group.");
    expect(op.parameters).toEqual([
      { name: "groupId", in: "path", description: "The group", required: true, schema: { type: "string", format: "uuid" } },
      { $ref: "#/components/parameters/page" },
      { name: "tag", in: "query", description: "Tags", required: false, schema: { type: "array", items: { type: "string" }, maxItems: 5 }, style: "form", explode: true },
      // Required differs from the standard header, so it is written out with the endpoint's value.
      { name: "Idempotency-Key", in: "header", description: "Same on every retry", required: true, schema: { type: "string", minLength: 1, maxLength: 64 } },
    ]);
    // Only the bearer header is listed, so the operation carries its own security.
    expect(op.security).toEqual([{ bearerAuth: [] }]);
    expect(op.requestBody.content["application/json"].example).toEqual({ name: "Widget", colour: "RED" });
    expect(Object.keys(op.responses)).toEqual(["201", "404", "422"]);
    expect(op.responses["404"]).toEqual({ $ref: "#/components/responses/404" });
    expect(op.responses["422"]["x-validation-errors"]).toEqual([
      { code: "NAME_TAKEN", field: "name", message: "That name is taken.", condition: "Another thing in the group has it" },
    ]);

    expect(doc.components.schemas.createThingRequest.properties.colour).toEqual({
      allOf: [{ $ref: "#/components/schemas/Colour" }],
      nullable: true,
      description: "Colour",
      example: "RED",
    });
    expect(doc.components.schemas.Thing.properties.sizes.example).toEqual([1, 2]);
    expect(doc.components.schemas.Thing.properties.active.example).toBe(true);
    expect(doc.components.schemas.ErrorDetail.properties.code.pattern).toBe("^[A-Z]{1,3}[A-Z0-9_]*$");
    expect(doc.components.parameters.page.schema).toEqual({ type: "integer", minimum: 1, default: 1 });
    expect(doc.components.securitySchemes.bearerAuth).toEqual({ type: "http", scheme: "bearer", description: "Access token" });
  });

  it("reads the bearer token format from the Scheme cell", () => {
    const files = api().map((f) => (f.path.endsWith("conventions.md") ? { ...f, text: f.text.replace("| bearerAuth | http | bearer |", "| bearerAuth | http | bearer JWT |") } : f));
    const doc = generateProject(files).document as Doc;
    expect(doc.components.securitySchemes.bearerAuth).toEqual({ type: "http", scheme: "bearer", bearerFormat: "JWT", description: "Access token" });
  });

  it("writes OpenAPI 3.1 forms when asked", () => {
    const doc = generateProject(api(), { settings: { openapi: "3.1" } }).document as Doc;
    expect(doc.openapi).toBe("3.1.0");
    expect(doc.components.schemas.createThingRequest.properties.colour).toEqual({
      anyOf: [{ $ref: "#/components/schemas/Colour" }, { type: "null" }],
      description: "Colour",
      examples: ["RED"],
    });
  });

  it("writes nothing when there are errors", () => {
    const result = generateProject(api(createThing((t) => t.replace("| **Verb** | `POST` |", "| **Verb** | `FETCH` |"))));
    expect(result.document).toBeUndefined();
    expect(result.diagnostics.map((d) => d.code)).toContain("CS231");
  });
});

describe("table and type checks", () => {
  const codes = (edit: (t: string) => string) => validateProject(api(createThing(edit))).diagnostics.map((d) => `${d.code}:${d.line}`);

  it.each([
    ["CS200", (t: string) => t.replace("| Name | Type | Required | Constraints | Description |\n| --- | --- | --- | --- | --- |\n| groupId", "| Name | Type | Description |\n| --- | --- | --- |\n| groupId")],
    ["CS201", (t: string) => t.replace("| groupId | string | Y | format:uuid | The group |", "| groupId | string | Y | The group |")],
    ["CS203", (t: string) => t.replace("| groupId | string | Y |", "| groupId | string | Yes |")],
    ["CS210", (t: string) => t.replace("| name | string | Y | 1..50 |", "| name | string | Y | maxlen:50 |")],
    ["CS211", (t: string) => t.replace("| thingId | string | Y | readOnly |", "| thingId | integer | Y | format:uuid |")],
    ["CS220", (t: string) => t.replace("| active | boolean |", "| active | bool |")],
    ["CS230", (t: string) => t.replace("| **Summary** | `Create a thing` |\n", "")],
    ["CS232", (t: string) => t.replace("`/things/{groupId}`", "`things/{groupId}?x=1`")],
    ["CS300", (t: string) => t.replace("| thing | Thing |", "| thing | Gadget |")],
    ["CS400", (t: string) => t.replace('{ "name": "Widget", "colour": "RED" }', '{ "name": "Widget", }')],
  ])("reports %s", (code, edit) => {
    expect(codes(edit).some((c) => c.startsWith(`${code}:`))).toBe(true);
  });

  it("points at the line of the problem", () => {
    const text = createThing((t) => t.replace("| active | boolean |", "| active | bool |"));
    const line = text.split("\n").findIndex((l) => l.startsWith("| active | bool |")) + 1;
    expect(codes((t) => t.replace("| active | boolean |", "| active | bool |"))).toEqual([`CS220:${line}`]);
  });

  it("ignores tables inside comments", () => {
    expect(codes((t) => t.replace("## Validation Errors\n", "## Validation Errors\n\n<!--\n| a | b |\n-->\n"))).toEqual([]);
  });

  it("keeps a pattern with commas whole", () => {
    expect(parseConstraints("pattern:/^[A-Z]{1,3}$/, max:10")).toEqual({ constraints: { pattern: "^[A-Z]{1,3}$", max: 10 }, problems: [] });
    expect(parseConstraints("-5..100").constraints).toEqual({ min: -5, max: 100 });
    expect(parseConstraints("10..1").problems).toHaveLength(1);
  });
});

describe("what real-world specs write", () => {
  const run = (edit: (t: string) => string, files: (f: SourceFile[]) => SourceFile[] = (f) => f) => generateProject(files(api(createThing(edit))));
  const codes = (r: ReturnType<typeof run>) => r.diagnostics.map((d) => `${d.code}:${d.severity}`);

  it("accepts $ref:Name for a schema and a bare name for an enum", () => {
    const r = run((t) => t.replace("| thing | Thing |", "| thing | $ref:Thing |").replace("| colour | $ref:Colour |", "| colour | Colour |"));
    expect(r.diagnostics).toEqual([]);
    expect((r.document as Doc).components.schemas.createThingResponse.properties.thing).toEqual({ allOf: [{ $ref: "#/components/schemas/Thing" }], description: "The thing" });
  });

  it("warns, but still generates, for enum values that are not SCREAMING_SNAKE_CASE", () => {
    const r = run((t) => t, (f) => f.map((x) => (x.path.endsWith("enums.md") ? { ...x, text: x.text.replace("| BLUE |", "| LightBlue |") } : x)));
    expect(codes(r)).toEqual(["CS206:warning"]);
    expect(r.diagnostics[0]?.message).toContain("LIGHT_BLUE");
    expect((r.document as Doc).components.schemas.Colour.enum).toEqual(["RED", "LightBlue"]);
  });

  it("does not check the type or constraints of a security header", () => {
    expect(run((t) => t.replace("| Authorization | string | Y |  | Bearer token |", "| Authorization | text | Y | Bearer JWT | Bearer token |")).diagnostics).toEqual([]);
  });

  it("reads only json blocks as samples", () => {
    const r = run((t) => t.replace('```json\n{ "name": "Widget", "colour": "RED" }\n```', '```http\nPOST /things/1\n```'));
    expect(r.diagnostics).toEqual([]);
    expect((r.document as Doc).paths["/things/{groupId}"].post.requestBody.content["application/json"].example).toBeUndefined();
  });

  it("says to write None. when it finds a sentence instead of a table", () => {
    const r = run((t) => t.replace(/## Validation Errors\n\n\| Status[\s\S]*?\n\n## Sample Data/, "## Validation Errors\n\nNo business rules apply.\n\n## Sample Data"));
    expect(r.diagnostics.map((d) => d.message)).toEqual([
      'Validation Errors needs a table with the columns Status | Code | Field | Message | Condition, or "None.". Found the text "No business rules apply.": if the section does not apply, write "None." instead.',
    ]);
  });

  it("reads None. under a schema heading as an object with no fields", () => {
    const r = run((t) =>
      t
        .replace(/#### createThingResponse\n\n[\s\S]*?\n\n### Endpoint-Local Schemas/, "#### createThingResponse\n\nNone.\n\n### Endpoint-Local Schemas")
        .replace('{ "thing": { "thingId": "T-1", "active": true } }', "{}"),
    );
    expect(r.diagnostics).toEqual([]);
    expect((r.document as Doc).components.schemas.createThingResponse).toEqual({ type: "object", properties: {} });
  });

  it("accepts the error schemas in schemas.md when there is no errors.md", () => {
    const r = run(
      (t) => t,
      (f) => [...f.filter((x) => !x.path.endsWith("errors.md")), { path: "2-shared/schemas.md", text: ERRORS.replace("# Errors", "# Schemas") }],
    );
    expect(r.diagnostics).toEqual([]);
    const missing = generateProject(api().filter((x) => !x.path.endsWith("errors.md")));
    expect(missing.diagnostics.map((d) => d.message)).toContain('Required file "2-shared/errors.md" is missing. Add it with the ErrorResponse and ErrorDetail schemas, or define both in 2-shared/schemas.md.');
  });

  it("accepts a pattern without slashes and an inline enum", () => {
    const r = run((t) => t.replace("| name | string | Y | 1..50 |", "| name | string | Y | max:50, pattern:^[a-z]{1,3}$ |").replace("| thingId | string | Y | readOnly |", "| thingId | string | Y | enum:T-1\\|T-2, readOnly |"));
    expect(r.diagnostics.map((d) => d.message)).toEqual([]);
    const doc = r.document as Doc;
    expect(doc.components.schemas.createThingRequest.properties.name).toMatchObject({ pattern: "^[a-z]{1,3}$", maxLength: 50 });
    expect(doc.components.schemas.Thing.properties.thingId.enum).toEqual(["T-1", "T-2"]);
  });
});

describe("Extends", () => {
  const BASE = "# Schemas\n\n#### Entity\n\n| Field | Type | Required | Constraints | Description | Example |\n| --- | --- | --- | --- | --- | --- |\n| createdAt | string | Y | format:date-time | Created | 2027-01-01T00:00:00Z |\n";
  const run = (edit: (t: string) => string) => generateProject([...api(createThing(edit)), { path: "2-shared/schemas.md", text: BASE }]);

  it("builds a schema on another with allOf, own fields after the base", () => {
    const r = run((t) => t.replace("#### Thing\n\n", "#### Thing\n\n**Extends:** `Entity`\n\n"));
    expect(r.diagnostics).toEqual([]);
    const thing = (r.document as Doc).components.schemas.Thing;
    expect(thing.allOf[0]).toEqual({ $ref: "#/components/schemas/Entity" });
    expect(thing.allOf[1].required).toEqual(["thingId", "active"]);
  });

  it("allows None. for a schema that adds nothing to its base", () => {
    const r = run((t) => t.replace(/#### Thing\n\n[\s\S]*?\n\n### Shared References/, "#### Thing\n\n**Extends:** `Entity`\n\nNone.\n\n### Shared References"));
    expect(r.diagnostics).toEqual([]);
    expect((r.document as Doc).components.schemas.Thing).toEqual({ allOf: [{ $ref: "#/components/schemas/Entity" }] });
  });

  it("reports a base that is missing or is an enum", () => {
    const messages = (base: string) => run((t) => t.replace("#### Thing\n\n", `#### Thing\n\n**Extends:** \`${base}\`\n\n`)).diagnostics.map((d) => `${d.code} ${d.message}`);
    expect(messages("Gadget")).toEqual(['CS300 Schema Thing extends "Gadget", which is not defined as a schema here or in the shared files.']);
    expect(messages("Colour")).toEqual(['CS300 Schema Thing extends "Colour", which is an enum; a schema can only extend another schema.']);
  });
});
