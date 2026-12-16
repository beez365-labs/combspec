import { stringify } from "yaml";

/** The two files `generate` writes, as text. `check` compares against the same text. */
export function serialise(document: object): { yaml: string; json: string } {
  return {
    yaml: stringify(document, { lineWidth: 0, aliasDuplicateObjects: false }),
    json: `${JSON.stringify(document, null, 2)}\n`,
  };
}

export const OUTPUT_FILES = { yaml: "openapi.yaml", json: "openapi.json" } as const;
