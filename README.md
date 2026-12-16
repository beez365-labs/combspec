# Combspec

**Write the API contract for people. Generate it for machines.**

Combspec turns a folder of plain-Markdown endpoint files, one file per API operation, into a validated OpenAPI document. Business analysts, product owners and developers review and sign off the Markdown; gateways, client code generators, docs and mock servers get the OpenAPI.

> **Status: Stage 1 (built, preparing to publish).** All six commands and all the checks in the format spec work. Not published yet.

## Why Markdown

A reviewer can read a table of fields, a list of validation errors and a sample request without knowing OpenAPI. Pull-request diffs on Markdown are readable. The OpenAPI is generated, so it never drifts from what was agreed.

## What it does

| Command | What it does |
| --- | --- |
| `combspec init <folder>` | Creates a new API folder: template, shared files and a sample endpoint |
| `combspec add <tag>/<operationId>` | Creates an endpoint file from the API's own template, in the tag's folder |
| `combspec validate [folder]` | Checks structure and references; reports file, line and what to fix |
| `combspec generate [folder]` | Writes `openapi.yaml` and `openapi.json` (OpenAPI 3.0.3 by default, 3.1 with `--openapi 3.1`) |
| `combspec check [folder]` | Fails if the committed OpenAPI is out of date (for CI) |
| `combspec template [file]` | Prints the endpoint template, or writes it to a new file |

The folder can be the API's root or any folder inside it, such as one tag's folder.

To start a new API:

```sh
npx combspec init orders-api
cd orders-api
npx combspec add orders/createOrder
npx combspec validate
npx combspec generate
```

`validate` checks the layout, settings, sections, tables and types; references across files; tags, duplicate operations and path parameters; Shared References; validation errors; and that every sample matches its schema. Every problem names the file and line.

## The format

Each endpoint file follows Combspec's endpoint template (`combspec template` prints it; [the Contoso API's copy](examples/contoso/1-templates/endpoint-template.md) is the same): fixed sections in a fixed order (General, Access Restrictions, Request, Response, Contract Schemas, Validation Errors, Sample Data). The full rules, and how each part maps to OpenAPI, are in [docs/format-spec.md](docs/format-spec.md).

See [examples/contoso](examples/contoso) for a complete sample API.

The API design patterns Combspec is built around, and what it checks for each, are in [docs/design-patterns.md](docs/design-patterns.md). The [roadmap](docs/roadmap.md) says what comes next.

## Developing

```sh
npm install
npm run build
npm test
npm run validate:examples
```

The engine (`packages/core`) runs in Node and in the browser, so the same code powers the command line, CI and the web page. It never reads files itself.

## Scope

Combspec is deliberately small. It does one job: Markdown contract in, OpenAPI out, with clear errors. Feature requests are welcome, but the answer will often be no.

## Licence

MIT. Made by [BEEZ365](https://beez365.com).
