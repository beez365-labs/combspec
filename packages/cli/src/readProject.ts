import { readdir, readFile, stat } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { layoutFolders, LAYOUTS, SETTINGS_FILE, type SourceFile } from "@combspec/core";

const SKIP = new Set(["node_modules", ".git"]);

async function exists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

/** True when `dir` looks like an API's root: it has combspec.json or a shared conventions file in either layout. */
export async function isApiRoot(dir: string): Promise<boolean> {
  if (await exists(join(dir, SETTINGS_FILE))) return true;
  for (const layout of LAYOUTS) {
    if (await exists(join(dir, layoutFolders(layout).shared, "conventions.md"))) return true;
  }
  return false;
}

export interface ApiLocation {
  /** Absolute path of the API's root folder. */
  root: string;
  /** The folder asked for, relative to the root with forward slashes; "" when it is the root. */
  scope: string;
}

/**
 * Finds the API's root from a folder inside it, walking up the way git finds .git.
 * Returns null when no folder from `start` up to the top of the drive is an API root.
 */
export async function findApiRoot(start: string): Promise<ApiLocation | null> {
  const from = resolve(start);
  let dir = from;
  for (;;) {
    if (await isApiRoot(dir)) {
      return { root: dir, scope: relative(dir, from).split(sep).join("/") };
    }
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/** Reads every Markdown file under `root`, plus combspec.json, with paths relative to it using forward slashes. */
export async function readProject(root: string): Promise<SourceFile[]> {
  const files: SourceFile[] = [];

  async function walk(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith(".") || SKIP.has(entry.name)) continue;
      const full = join(dir, entry.name);
      const name = entry.name.toLowerCase();
      if (entry.isDirectory()) {
        await walk(full);
      } else if (entry.isFile() && name.endsWith(".md") && name !== "readme.md") {
        files.push({ path: relative(root, full).split(sep).join("/"), text: await readFile(full, "utf8") });
      }
    }
  }

  await walk(root);
  const settings = join(root, SETTINGS_FILE);
  if (await exists(settings)) files.push({ path: SETTINGS_FILE, text: await readFile(settings, "utf8") });
  return files.sort((a, b) => (a.path < b.path ? -1 : 1));
}
