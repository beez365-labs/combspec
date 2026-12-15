# Combspec: working rules

Combspec turns a folder of Markdown endpoint files (one per API operation, written for people) into a validated OpenAPI document (for machines). Roadmap: `docs/roadmap.md`. Design patterns: `docs/design-patterns.md`. File format: `docs/format-spec.md`.

## The one rule: fresh and generic

- All code is written for this repo. No third-party proprietary code, files, names, field names, endpoints or examples are added, not even renamed.
- Every example, test fixture and doc uses the fictional **Contoso** company only (`examples/contoso/`).
- The repo is about the tool only: no marketing, no business plans, no other products.
- If something looks like it came from a real organisation's API, stop and ask Carmel.

## How we work

- Every change goes through a branch and a pull request. Carmel reviews and merges. Nothing is pushed to `main` directly.
- Build only what the current stage needs (see the roadmap's gates). Note later ideas in the roadmap rather than building them.
- No secrets in git. The tool never needs any.
- Comments in docs: `comment:` for Claude, `carmel:` for Carmel's own notes.

## Code layout

- `packages/core`: the engine (parse, validate, generate). **Browser-safe**: no Node APIs (`fs`, `path`, `process`), no dependencies that need them. Its `tsconfig` has no Node types so the compiler enforces this. It takes file contents in and returns results and diagnostics; it never reads disk.
- `packages/cli`: the `combspec` command. Reads folders, calls core, prints diagnostics. All Node-specific code lives here.
- Later: `packages/action` (GitHub Action) and `packages/web` (the browser page), both on top of core.

## Conventions

- TypeScript, strict mode, ES modules, Node 20+.
- Every diagnostic carries a code (`CS…`), the file, the line, and a plain-English message that says what to change. Codes are listed in `docs/format-spec.md`; add new ones there first.
- Tests with Vitest next to the code (`*.test.ts`). The Contoso set must always validate cleanly; CI runs it.
- `npm run build`, `npm test`, `npm run validate:examples` must pass before a PR.
- Default output is OpenAPI 3.0.3; 3.1 is an option.
