# Combspec

**Write the API contract for people. Generate it for machines.**

Combspec turns a folder of plain-Markdown endpoint files, one file per API operation, into a validated OpenAPI document. Business analysts, product owners and developers review and sign off the Markdown; gateways, client code generators, docs and mock servers get the OpenAPI.

> [!IMPORTANT]
> **Combspec is in alpha.** All six commands and every check in the format spec work, and we are reviewing and testing it further over the summer break. Expect changes to the format, the checks and the output before the beta. Please try it, and [open an issue](https://github.com/beez365-labs/combspec/issues/new/choose) for anything that surprises you. The [changelog](CHANGELOG.md) lists every change.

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

To start a new API (Node.js 20 or later):

```sh
npx combspec init orders-api
cd orders-api
npx combspec add orders/createOrder
npx combspec validate
npx combspec generate
```

`validate` checks the layout, settings, sections, tables and types; references across files; tags, duplicate operations and path parameters; Shared References; validation errors; and that every sample matches its schema. Every problem names the file and line.

## Documentation

- [Installation](docs/installation.md): `npx`, a project dependency, CI
- [A worked example](docs/example.md): from an empty folder to OpenAPI
- [Commands](docs/commands.md): every command and option
- [Format spec](docs/format-spec.md): the rules, and how each part maps to OpenAPI
- [Design patterns](docs/design-patterns.md): the API design patterns Combspec is built around
- [Roadmap](docs/roadmap.md) and [changelog](CHANGELOG.md)

## The format

Each endpoint file follows Combspec's endpoint template (`combspec template` prints it; [the Contoso API's copy](examples/contoso/1-templates/endpoint-template.md) is the same): fixed sections in a fixed order (General, Access Restrictions, Request, Response, Contract Schemas, Validation Errors, Sample Data). The full rules, and how each part maps to OpenAPI, are in [docs/format-spec.md](docs/format-spec.md).

See [examples/contoso](examples/contoso) for a complete sample API.

## Contributing

Issues are welcome: bugs and ideas. Pull requests come from the maintainers for now; forks are welcome and you can change your copy as you like. See [CONTRIBUTING.md](CONTRIBUTING.md), and [SECURITY.md](SECURITY.md) to report a vulnerability.

The engine (`packages/core`) runs in Node and in the browser, so the same code powers the command line, CI and the web page. It never reads files itself.

## Scope

Combspec is deliberately small. It does one job: Markdown contract in, OpenAPI out, with clear errors. Feature requests are welcome, but the answer will often be no.

## Licence and disclaimer

[MIT](LICENSE). Combspec is free and open source. It is provided as is, without warranty of any kind. Use it at your own risk, and check its output before relying on it. See the [disclaimer](docs/disclaimer.md).

---

<p align="center">
  <sub>Made by</sub><br>
  <a href="https://www.beez365.com/tools/combspec/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=combspec">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/beez365-labs/combspec/main/.github/assets/beez365-wordmark-reversed.svg">
      <img alt="BEEZ365" src="https://raw.githubusercontent.com/beez365-labs/combspec/main/.github/assets/beez365-wordmark-colour.svg" width="140">
    </picture>
  </a>
</p>
