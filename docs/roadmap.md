# Combspec roadmap

Updated 16 December 2026 · Stage 0 done, Stage 1 in progress

## What Combspec does

Combspec turns a folder of plain-Markdown endpoint files, one file per API operation, written for people to review, into a validated OpenAPI document for machines: gateways, client code generators, docs and mocks. It starts as a command-line tool, then runs in CI, then gets a web page where anyone can drop in their files and get the OpenAPI back, all in the browser.

## Inputs and outputs

**Inputs**
- Endpoint files that follow Combspec's endpoint template (`combspec template` prints it): fixed sections in a fixed order (General, Access Restrictions, Request, Response, Contract Schemas, Validation Errors, Sample Data).
- A few shared files: conventions (security, headers, paging, tags), the shared error shape, shared enums and schemas.

**Outputs**
- An OpenAPI document (YAML and JSON).
- A validation report that names the file, line and what to fix for each problem.
- Later: lint results against conventions, and a breaking-change report between two versions.

## Stages

Each stage moves on when it works and is used, not on a date.

| Stage | What | Done when |
| --- | --- | --- |
| 0. Prepare | The file format written down (template v1), a Contoso sample API, the TypeScript scaffold. | Done: format spec and sample set in the repo |
| 1. Command-line tool | The folder layout by convention: folder is the tag, file is the operationId, every schema has one owner (see [design patterns](design-patterns.md)). Commands (all built): `init` (create a whole API folder), `add` (create an endpoint file from the API's own template), `template` (print the endpoint template or write it to a file), `generate` (files to OpenAPI), `validate` (structure, tables and references, on the API or any subfolder; the cross-file and sample checks still to come), `check` (fail if the committed OpenAPI is out of date). Clear errors with file and line. | Generates the Contoso API and a real API; used in real work |
| 2. In the pipeline | A GitHub Action that runs `validate` and `check` on pull requests and posts a short summary. A bundled lint ruleset (see [design patterns](design-patterns.md)). Requirement coverage report and deferred-operations list. | Running on real repositories |
| 3. Web page | Drop in a folder or zip, see the validation report and a readable preview of the API, download the OpenAPI. Runs in the browser; nothing is uploaded. | Live, with outside users |
| 4. Later, only if there is demand | Compare two versions and flag breaking changes. Gateway-ready output checks. A mock server definition. Export the contract to Word or PDF for sign-off. Import an existing OpenAPI into Markdown files. A VS Code extension. An MCP server so AI assistants can draft endpoint files. | Decided per feature |

## Key technical choice

**The core is TypeScript and browser-safe.** The same engine runs in the command-line tool (Node), the GitHub Action and the web page, so the web version needs no server and no second implementation.

## Settings

Each is a setting in an optional `combspec.json` at the API's root, with a command-line flag to override it.

| Setting | Values | Default | Notes |
| --- | --- | --- | --- |
| `layout` | `numbered` (`1-templates`, `2-shared`, `3-endpoints`), `plain` (`templates`, `shared`, `endpoints`) | `numbered` | `plain` is under review: built, but not in the user docs or `--help` yet. See [features under review](features-under-review.md). |
| `enumSuffix` | `off`, `warn`, `error` | `warn` | Whether an enum name must end in `Enum` (`BookingStatusEnum`) |
| `openapi` | `3.0.3`, `3.1` | `3.0.3` | Output version |

## Releases and documentation

- **npm:** released as `combspec`, so it runs with `npx combspec` and nothing else to install. Releases are published from CI.
- **GitHub releases:** one per version, with a changelog and that version's endpoint template attached (`endpoint-template.md`, the output of `combspec template`), so the template always matches the tool version it comes with.
- **GitHub Marketplace:** the Action, from Stage 2.
- **Documentation:** in this repo's `docs/` folder: roadmap, installation, example (Contoso walkthrough), commands, file format, design patterns, contributing, security policy.
- **Disclaimer:** Combspec is provided as is, without warranty (see the [licence](../LICENSE)). Check the generated OpenAPI before you rely on it.

## Scope and forks

Combspec stays small: Markdown contract in, OpenAPI out, with clear errors. Feature requests are welcome, but the answer will often be no. Forks are welcome too: the MIT licence allows anyone to copy, change and reuse the code.

## Open decisions

- [ ] The five decisions at the end of [the format spec](format-spec.md)
