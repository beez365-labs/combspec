import { cp, mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { validate as validateOpenApi } from "@readme/openapi-parser";
import { ENDPOINT_TEMPLATE, fillTemplate, generateProject, validateProject } from "@combspec/core";
import { stringify } from "yaml";
import { main } from "./cli.js";
import { readProject } from "./readProject.js";

const here = dirname(fileURLToPath(import.meta.url));
const contoso = resolve(here, "../../../examples/contoso");

describe("Contoso sample set", () => {
  it("validates with no errors or warnings", async () => {
    const files = await readProject(contoso);
    const { diagnostics, endpointFiles } = validateProject(files);
    expect(diagnostics).toEqual([]);
    expect(endpointFiles.length).toBeGreaterThanOrEqual(8);
  });
});

describe("The endpoint template", () => {
  it("is the same as the Contoso API's copy", async () => {
    expect(await readFile(join(contoso, "1-templates/endpoint-template.md"), "utf8")).toBe(ENDPOINT_TEMPLATE);
  });

  it("validates with no errors or warnings once the tag and operationId are filled in", async () => {
    // Contoso's shared files stand in for the ones `combspec init` will create; no other endpoints.
    const shared = (await readProject(contoso)).filter((f) => !f.path.startsWith("3-endpoints/"));
    const endpoint = { path: "3-endpoints/rooms/getRoomNote.md", text: fillTemplate(ENDPOINT_TEMPLATE, { tag: "rooms", operationId: "getRoomNote" }) };
    const { diagnostics, endpointFiles } = validateProject([...shared, endpoint]);
    expect(endpointFiles).toEqual([endpoint.path]);
    expect(diagnostics).toEqual([]);
  });

  it("fills only its own placeholders", () => {
    const filled = fillTemplate(ENDPOINT_TEMPLATE, { tag: "rooms", operationId: "getRoomNote" });
    expect(filled).not.toMatch(/\{(tag|operationId)\}/);
    expect(filled).toContain("`/rooms/{id}`");
    expect(filled).toContain("#### getRoomNoteResponse");
  });
});

describe("Contoso OpenAPI", () => {
  it("is up to date: the committed openapi.yaml and openapi.json are what generate writes", async () => {
    const { document } = generateProject(await readProject(contoso));
    expect(await readFile(join(contoso, "openapi.json"), "utf8")).toBe(`${JSON.stringify(document, null, 2)}\n`);
    expect(await readFile(join(contoso, "openapi.yaml"), "utf8")).toBe(stringify(document, { lineWidth: 0, aliasDuplicateObjects: false }));
  });

  it.each(["3.0.3", "3.1"] as const)("is a valid OpenAPI %s document", async (openapi) => {
    const { document } = generateProject(await readProject(contoso), { settings: { openapi } });
    const result = await validateOpenApi(structuredClone(document) as never);
    expect(result.valid ? [] : result).toEqual([]);
  });
});

describe("combspec command", () => {
  let out = "";
  beforeEach(() => {
    out = "";
    vi.spyOn(process.stdout, "write").mockImplementation((s) => ((out += String(s)), true));
    vi.spyOn(process.stderr, "write").mockImplementation((s) => ((out += String(s)), true));
  });
  afterEach(() => vi.restoreAllMocks());

  it("exits 0 on the Contoso set", async () => {
    expect(await main(["validate", contoso])).toBe(0);
    expect(out).toMatch(/Checked \d+ endpoint files: 0 errors, 0 warnings\./);
  });

  it("exits 1 and names file and line when a file is broken", async () => {
    const dir = await mkdtemp(join(tmpdir(), "combspec-"));
    await mkdir(join(dir, "2-shared"));
    await mkdir(join(dir, "3-endpoints/things"), { recursive: true });
    await writeFile(join(dir, "2-shared/conventions.md"), "# Conventions\n");
    await writeFile(join(dir, "2-shared/errors.md"), "# Errors\n");
    await writeFile(join(dir, "3-endpoints/things/getThing.md"), "# getThing\n\n## General\n");
    expect(await main(["validate", dir])).toBe(1);
    expect(out).toContain("3-endpoints/things/getThing.md:3:1 error CS120");
  });

  it("finds the API root from a subfolder and checks only that folder", async () => {
    expect(await main(["validate", join(contoso, "3-endpoints/rooms")])).toBe(0);
    expect(out).toContain("Checked 3 endpoint files: 0 errors, 0 warnings.");
  });

  it("accepts the hidden --layout option and rejects bad values", async () => {
    expect(await main(["validate", contoso, "--layout", "plain"])).toBe(1);
    expect(out).toContain("CS100");
    expect(await main(["validate", contoso, "--layout", "flat"])).toBe(2);
  });

  it("keeps --layout out of the help", async () => {
    expect(await main(["--help"])).toBe(0);
    expect(out).not.toContain("--layout");
    expect(out).not.toContain("plain");
  });

  it("prints the template", async () => {
    expect(await main(["template"])).toBe(0);
    expect(out).toBe(ENDPOINT_TEMPLATE);
  });

  it("writes the template to a new file and never overwrites one", async () => {
    const file = join(await mkdtemp(join(tmpdir(), "combspec-")), "getThing.md");
    expect(await main(["template", file])).toBe(0);
    expect(await readFile(file, "utf8")).toBe(ENDPOINT_TEMPLATE);
    expect(await main(["template", file])).toBe(2);
    expect(out).toContain("already exists");
  });

  it("generates from a subfolder, writing both files at the API's root", async () => {
    const dir = join(await mkdtemp(join(tmpdir(), "combspec-")), "contoso");
    await cp(contoso, dir, { recursive: true, filter: (src) => !/openapi\.(yaml|json)$/.test(src) });
    expect(await main(["generate", join(dir, "3-endpoints/rooms"), "--openapi", "3.1"])).toBe(0);
    expect(out).toContain("OpenAPI 3.1.0, 9 operations, 0 warnings.");
    expect(JSON.parse(await readFile(join(dir, "openapi.json"), "utf8")).openapi).toBe("3.1.0");
    expect(await readFile(join(dir, "openapi.yaml"), "utf8")).toMatch(/^openapi: 3\.1\.0\n/);
  });

  it("writes nothing when there are errors", async () => {
    const dir = join(await mkdtemp(join(tmpdir(), "combspec-")), "contoso");
    await cp(contoso, dir, { recursive: true, filter: (src) => !/openapi\.(yaml|json)$/.test(src) });
    const file = join(dir, "3-endpoints/rooms/getRoom.md");
    await writeFile(file, (await readFile(file, "utf8")).replace("| **Verb** | `GET` |", "| **Verb** | `FETCH` |"));
    expect(await main(["generate", dir])).toBe(1);
    expect(out).toContain("error CS231");
    expect(out).toContain("Nothing written: 1 error, 0 warnings.");
    await expect(readFile(join(dir, "openapi.json"), "utf8")).rejects.toThrow();
  });

  it("exits 2 for usage problems and unbuilt commands", async () => {
    expect(await main([])).toBe(2);
    expect(await main(["validate", tmpdir()])).toBe(2);
    expect(await main(["check", contoso])).toBe(2);
    expect(await main(["generate", contoso, "--openapi", "2.0"])).toBe(2);
    expect(await main(["frobnicate"])).toBe(2);
  });
});
