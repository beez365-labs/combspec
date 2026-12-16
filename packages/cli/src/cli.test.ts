import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ENDPOINT_TEMPLATE, fillTemplate, validateProject } from "@combspec/core";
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

  it("exits 2 for usage problems and unbuilt commands", async () => {
    expect(await main([])).toBe(2);
    expect(await main(["validate", tmpdir()])).toBe(2);
    expect(await main(["generate", contoso])).toBe(2);
    expect(await main(["frobnicate"])).toBe(2);
  });
});
