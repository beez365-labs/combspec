import { describe, expect, it } from "vitest";
import { generateProject, validateProject } from "./project.js";
import { starterFiles } from "./starter.js";

describe("starterFiles", () => {
  it.each(["numbered", "plain"] as const)("validates and generates with no problems (%s layout)", (layout) => {
    const files = starterFiles("Orders API", layout);
    if (layout === "plain") files.push({ path: "combspec.json", text: '{ "layout": "plain" }' });
    expect(validateProject(files).diagnostics).toEqual([]);
    const { diagnostics, document } = generateProject(files);
    expect(diagnostics).toEqual([]);
    expect((document as { info: { title: string } }).info.title).toBe("Orders API");
  });
});
