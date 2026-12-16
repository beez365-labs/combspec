import { describe, expect, it } from "vitest";
import { checkEndpointStructure } from "./structure.js";
import { validateProject } from "./project.js";
import { parseSettings } from "./settings.js";

/** The smallest conventions file that reads cleanly. */
const CONVENTIONS =
  "# Conventions\n\n## API\n\n|  |  |\n| --- | --- |\n| **Title** | `Things API` |\n| **Version** | `1.0.0` |\n| **Base Path** | `/v1` |\n\n## Tags\n\n| Name | Description |\n| --- | --- |\n| things | Things |\n";

/** The smallest errors file that reads cleanly. */
const ERRORS = [ "ErrorResponse", "ErrorDetail" ]
  .map((n) => `#### ${n}\n\n| Field | Type | Required | Constraints | Description | Example |\n| --- | --- | --- | --- | --- | --- |\n| code | string | Y |  | Code | X |\n`)
  .join("\n");

/** A minimal endpoint file with every template heading, each with content. */
function endpoint(name = "getThing", replace: (text: string) => string = (t) => t): string {
  const text = `# ${name}

## General

| | |
| --- | --- |
| **Tag** | \`things\` |
| **OperationId** | \`${name}\` |
| **Verb** | \`GET\` |
| **URL** | \`/things\` |
| **Summary** | \`Get a thing\` |
| **Description** | \`Gets a thing.\` |

## Access Restrictions

Anyone.

## Request

### Path Parameters

None.

### Query Parameters

None.

### Headers

None.

### Body

None.

## Response

### Success Responses

| Status | Schema | Description |
| --- | --- | --- |
| 200 | ${name}Response | The thing |

### Standard Error Responses

- 500

## Contract Schemas

### Request Wrapper

None.

### Response Wrapper

#### ${name}Response

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| id | string | Y | | Id | T-1 |

### Endpoint-Local Schemas

None.

### Shared References

- ErrorResponse
- ErrorDetail

## Validation Errors

None.

## Sample Data

### Request Example

None.

### Success Response Example

\`\`\`json
{ "id": "T-1" }
\`\`\`

### Validation Error Example

None.
`;
  return replace(text);
}

const codes = (text: string, file = "3-endpoints/things/getThing.md") => checkEndpointStructure(file, text).map((d) => d.code);

describe("checkEndpointStructure", () => {
  it("accepts a complete file", () => {
    expect(checkEndpointStructure("3-endpoints/things/getThing.md", endpoint())).toEqual([]);
  });

  it("accepts CRLF line endings and a byte-order mark", () => {
    expect(codes("﻿" + endpoint().replace(/\n/g, "\r\n"))).toEqual([]);
  });

  it("reports a missing section (CS110) with its parent", () => {
    const result = checkEndpointStructure("3-endpoints/things/getThing.md", endpoint(undefined, (t) => t.replace("### Headers\n\nNone.\n\n", "")));
    expect(result.map((d) => d.code)).toEqual(["CS110"]);
    expect(result[0]?.message).toContain('"### Headers" heading under "## Request"');
  });

  it("reports a section out of order (CS111)", () => {
    const swapped = endpoint(undefined, (t) =>
      t.replace("## Access Restrictions\n\nAnyone.\n\n", "").replace("## Validation Errors", "## Access Restrictions\n\nAnyone.\n\n## Validation Errors"),
    );
    expect(codes(swapped)).toContain("CS111");
  });

  it("reports a duplicated section (CS112)", () => {
    expect(codes(endpoint(undefined, (t) => t + "\n## General\n\nAgain.\n"))).toContain("CS112");
  });

  it("warns about an unknown heading (CS113) and suggests the right level", () => {
    const result = checkEndpointStructure("3-endpoints/things/getThing.md", endpoint(undefined, (t) => t.replace("### Body", "## Body")));
    const unknown = result.find((d) => d.code === "CS113");
    expect(unknown?.severity).toBe("warning");
    expect(unknown?.message).toContain('"### Body"');
  });

  it("warns about a schema heading outside the schema sections (CS113)", () => {
    expect(codes(endpoint(undefined, (t) => t.replace("Anyone.", "Anyone.\n\n#### Stray\n\nText.")))).toContain("CS113");
  });

  it("reports an empty section (CS120)", () => {
    const result = checkEndpointStructure("3-endpoints/things/getThing.md", endpoint(undefined, (t) => t.replace("### Query Parameters\n\nNone.", "### Query Parameters\n")));
    expect(result.map((d) => d.code)).toEqual(["CS120"]);
  });

  it("reports a title that does not match the file name (CS101)", () => {
    expect(codes(endpoint("getOther"))).toEqual(expect.arrayContaining(["CS101"]));
  });

  it("ignores headings inside fenced code blocks", () => {
    const withFence = endpoint(undefined, (t) => t.replace("{ \"id\": \"T-1\" }", "# not a heading\n## General"));
    expect(codes(withFence)).toEqual([]);
  });
});

const shared = [
  { path: "2-shared/conventions.md", text: CONVENTIONS },
  { path: "2-shared/errors.md", text: ERRORS },
];

describe("validateProject", () => {
  it("reports missing required files and an empty endpoints folder (CS100)", () => {
    const { diagnostics } = validateProject([]);
    expect(diagnostics.map((d) => d.file)).toEqual(["2-shared/conventions.md", "2-shared/errors.md", "3-endpoints/"]);
    expect(diagnostics.every((d) => d.code === "CS100")).toBe(true);
  });

  it("checks files under 3-endpoints/ only, with Windows paths normalised", () => {
    const { diagnostics, endpointFiles, settings } = validateProject([
      ...shared,
      { path: "1-templates\\endpoint-template.md", text: "# {operationId}" },
      { path: "3-endpoints\\things\\getThing.md", text: endpoint() },
    ]);
    expect(diagnostics).toEqual([]);
    expect(endpointFiles).toEqual(["3-endpoints/things/getThing.md"]);
    expect(settings).toEqual({ layout: "numbered", enumSuffix: "warn", openapi: "3.0.3" });
  });

  it("requires endpoint files to sit directly in a tag folder (CS103)", () => {
    const { diagnostics } = validateProject([
      ...shared,
      { path: "3-endpoints/getThing.md", text: endpoint() },
      { path: "3-endpoints/things/old/getThing.md", text: endpoint() },
    ]);
    expect(diagnostics.filter((d) => d.code === "CS103").map((d) => d.file)).toEqual([
      "3-endpoints/getThing.md",
      "3-endpoints/things/old/getThing.md",
    ]);
  });

  it("checks only the endpoints in scope, but still the shared files", () => {
    const { endpointFiles, diagnostics } = validateProject(
      [
        { path: "2-shared/conventions.md", text: CONVENTIONS },
        { path: "3-endpoints/things/getThing.md", text: endpoint() },
        { path: "3-endpoints/other/getOther.md", text: "# getOther" },
      ],
      { scope: "3-endpoints/things/" },
    );
    expect(endpointFiles).toEqual(["3-endpoints/things/getThing.md"]);
    expect(diagnostics.map((d) => `${d.code} ${d.file}`)).toEqual(["CS100 2-shared/errors.md"]);
  });

  it("reads the plain layout from combspec.json", () => {
    const { diagnostics, endpointFiles } = validateProject([
      { path: "combspec.json", text: '{ "layout": "plain" }' },
      { path: "shared/conventions.md", text: CONVENTIONS },
      { path: "shared/errors.md", text: ERRORS },
      { path: "endpoints/things/getThing.md", text: endpoint() },
    ]);
    expect(diagnostics).toEqual([]);
    expect(endpointFiles).toEqual(["endpoints/things/getThing.md"]);
  });

  it("lets an override beat combspec.json", () => {
    const { settings } = validateProject([{ path: "combspec.json", text: '{ "layout": "plain" }' }], { settings: { layout: "numbered" } });
    expect(settings.layout).toBe("numbered");
  });
});

describe("parseSettings", () => {
  it("reads known settings", () => {
    expect(parseSettings('{ "layout": "plain", "enumSuffix": "error", "openapi": "3.1" }')).toEqual({
      settings: { layout: "plain", enumSuffix: "error", openapi: "3.1" },
      diagnostics: [],
    });
  });

  it("reports invalid JSON and invalid values (CS102) on their line", () => {
    expect(parseSettings("{ layout: plain }").diagnostics.map((d) => d.code)).toEqual(["CS102"]);
    const bad = parseSettings('{\n  "layout": "flat"\n}');
    expect(bad.diagnostics.map((d) => [d.code, d.line])).toEqual([["CS102", 2]]);
    expect(bad.settings).toEqual({});
  });

  it("warns about unknown settings (CS104) and ignores $schema", () => {
    const result = parseSettings('{ "$schema": "x", "colour": "blue" }');
    expect(result.diagnostics.map((d) => [d.code, d.severity])).toEqual([["CS104", "warning"]]);
  });
});
