import { diagnostic, type Diagnostic } from "./diagnostics.js";
import { isBlankBetween, scanHeadings, splitLines, type Heading } from "./markdown.js";
import { ENDPOINT_SECTIONS, SCHEMA_HOLDERS } from "./template.js";

const keyOf = (level: number, text: string) => `${level} ${text}`;
const INDEX = new Map(ENDPOINT_SECTIONS.map((s, i) => [keyOf(s.level, s.text), i]));

/** The file name without folders or the .md extension. */
export function baseName(path: string): string {
  const name = path.slice(path.lastIndexOf("/") + 1);
  return name.replace(/\.md$/i, "");
}

/**
 * Checks that an endpoint file has the template's headings, once each, in order,
 * and that no section is left empty. Codes CS101, CS110–CS113, CS120.
 */
export function checkEndpointStructure(file: string, text: string): Diagnostic[] {
  const out: Diagnostic[] = [];
  const lines = splitLines(text);
  const headings = scanHeadings(text);
  const expectedName = baseName(file);

  // Level 1: exactly one, first, equal to the file name.
  const titles = headings.filter((h) => h.level === 1);
  const title = titles[0];
  if (!title) {
    out.push(diagnostic("CS110", "error", file, 1, `Missing the "# ${expectedName}" heading at the top of the file.`));
  } else {
    if (headings[0] !== title) {
      out.push(diagnostic("CS111", "error", file, title.line, `The "# ${title.text}" heading must be the first heading in the file.`));
    }
    if (title.text !== expectedName) {
      out.push(
        diagnostic(
          "CS101",
          "error",
          file,
          title.line,
          `The heading "# ${title.text}" does not match the file name "${expectedName}.md". Rename the file or change the heading; both must be the operationId.`,
        ),
      );
    }
    for (const extra of titles.slice(1)) {
      out.push(diagnostic("CS112", "error", file, extra.line, `Only one "#" heading is allowed; remove "# ${extra.text}" or make it a lower level.`));
    }
  }

  // Levels 2 and 3: known, once each, in order.
  const seen = new Map<number, Heading>();
  let lastIndex = -1;
  let currentLevel3: string | null = null;

  for (const h of headings) {
    if (h.level === 1) continue;

    if (h.level === 4) {
      if (currentLevel3 === null || !SCHEMA_HOLDERS.has(currentLevel3)) {
        out.push(
          diagnostic(
            "CS113",
            "warning",
            file,
            h.line,
            `"#### ${h.text}" is not under Request Wrapper, Response Wrapper or Endpoint-Local Schemas, so it is not read as a schema.`,
          ),
        );
      }
      continue;
    }
    if (h.level > 4) continue;

    const index = INDEX.get(keyOf(h.level, h.text));
    if (index === undefined) {
      const sameText = ENDPOINT_SECTIONS.find((s) => s.text === h.text);
      const hint = sameText ? ` It should be "${"#".repeat(sameText.level)} ${sameText.text}".` : " Its content is ignored.";
      out.push(diagnostic("CS113", "warning", file, h.line, `"${"#".repeat(h.level)} ${h.text}" is not a template heading.${hint}`));
      if (h.level === 2) currentLevel3 = null;
      continue;
    }

    if (h.level === 2) currentLevel3 = null;
    if (h.level === 3) currentLevel3 = h.text;

    const first = seen.get(index);
    if (first) {
      out.push(
        diagnostic("CS112", "error", file, h.line, `"${"#".repeat(h.level)} ${h.text}" appears more than once (first on line ${first.line}). Merge the two sections.`),
      );
      continue;
    }
    seen.set(index, h);

    if (index < lastIndex) {
      const previous = ENDPOINT_SECTIONS[lastIndex];
      out.push(
        diagnostic(
          "CS111",
          "error",
          file,
          h.line,
          `"${"#".repeat(h.level)} ${h.text}" is out of order: it must come before "${previous ? previous.text : ""}". Keep the template's order.`,
        ),
      );
    } else {
      lastIndex = index;
    }
  }

  ENDPOINT_SECTIONS.forEach((s, index) => {
    if (!seen.has(index)) {
      const parent = s.level === 3 ? parentOf(index) : null;
      const where = parent ? ` under "## ${parent}"` : "";
      out.push(
        diagnostic(
          "CS110",
          "error",
          file,
          0,
          `Missing the "${"#".repeat(s.level)} ${s.text}" heading${where}. Keep every template heading; write "None." under it if it does not apply.`,
        ),
      );
    }
  });

  // Empty sections: a heading followed only by blank lines, then a heading at the same or higher level.
  headings.forEach((h, i) => {
    if (h.level === 1) return;
    const next = headings[i + 1];
    const endLine = next ? next.line : lines.length + 1;
    const hasChild = next !== undefined && next.level > h.level;
    if (!hasChild && isBlankBetween(lines, h.line, endLine)) {
      out.push(
        diagnostic("CS120", "error", file, h.line, `"${"#".repeat(h.level)} ${h.text}" is empty. Write "None." under it if it does not apply.`),
      );
    }
  });

  return out;
}

function parentOf(index: number): string | null {
  for (let i = index; i >= 0; i--) {
    const s = ENDPOINT_SECTIONS[i];
    if (s && s.level === 2) return s.text;
  }
  return null;
}
