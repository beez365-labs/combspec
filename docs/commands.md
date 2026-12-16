# Commands

```text
combspec <command> [arguments] [options]
```

| Command | What it does |
| --- | --- |
| [`init <folder>`](#init) | Creates a new API folder |
| [`add <tag>/<operationId> [folder]`](#add) | Creates an endpoint file from the API's own template |
| [`validate [folder]`](#validate) | Checks the Markdown and reports every problem |
| [`generate [folder]`](#generate) | Writes `openapi.yaml` and `openapi.json` |
| [`check [folder]`](#check) | Fails if the committed OpenAPI is out of date |
| [`template [file]`](#template) | Prints the endpoint template, or writes it to a file |

**Finding the API.** Where a command takes a folder, it defaults to the current one. It can be the API's root or any folder inside it: Combspec walks up until it finds `combspec.json` or `2-shared/conventions.md`, and treats that folder as the root.

**Exit codes.** `0` no errors; `1` errors found (or, with `--strict`, warnings); `2` a usage problem, such as a folder that does not exist.

## Options

| Option | Commands | What it does |
| --- | --- | --- |
| `--openapi <version>` | `validate`, `generate`, `check` | OpenAPI version to write: `3.0.3` (the default) or `3.1`. Overrides `combspec.json` |
| `--strict` | `validate`, `generate`, `check` | Treats warnings as errors |
| `-h`, `--help` | all | Shows the help |
| `-v`, `--version` | all | Shows the version |

## init

```sh
combspec init orders-api
```

Creates a new API folder that validates and generates straight away:

```text
orders-api/
  1-templates/endpoint-template.md   the template add copies
  2-shared/conventions.md            API details, tags, security, headers, errors, paging
  2-shared/errors.md                 ErrorResponse and ErrorDetail
  2-shared/schemas.md                schemas used by more than one endpoint
  3-endpoints/items/getItem.md       a sample endpoint
```

The title comes from the folder name (`orders-api` becomes "Orders API"). `init` never writes into a folder that already has files.

## add

```sh
combspec add orders/createOrder
```

Creates `3-endpoints/orders/createOrder.md` from the API's own `1-templates/endpoint-template.md`, with the tag and the operationId filled in. Change the template to suit your API, and every new endpoint starts from your version.

- The tag is lower case, hyphens allowed. The operationId is camelCase and must not already be used in the API.
- It never overwrites a file.
- It tells you when the tag is not yet listed under Tags in the conventions.

## validate

```sh
combspec validate
combspec validate 3-endpoints/orders
```

Checks the whole API, or only the endpoints under the folder you give (the shared files are always checked). Every problem has a code, the file and line, and what to change:

```text
3-endpoints/orders/createOrder.md:20:1 error CS231 General: Verb "FETCH" must be one of GET, POST, PUT, PATCH, DELETE.
Checked 2 endpoint files: 1 error, 0 warnings.
```

What it checks: the folder layout and settings; each file's sections and their order; tables, types and constraints; references between files; tags, duplicate operations and path parameters; Shared References; validation errors; and that every sample matches its schema. The codes are listed in the [format spec](format-spec.md#7-diagnostics).

## generate

```sh
combspec generate
combspec generate --openapi 3.1
```

Writes `openapi.yaml` and `openapi.json` at the API's root, always from the whole API. Errors stop it and nothing is written; warnings do not. How each part of the Markdown maps to OpenAPI is in the [format spec](format-spec.md#6-what-generate-produces).

Commit both files with the Markdown, so reviewers see the OpenAPI change next to the Markdown change.

## check

```sh
combspec check
```

Generates in memory and compares with the committed `openapi.yaml` and `openapi.json`. It writes nothing. It fails when either file is missing or different, and says what to run. Line endings don't matter, so a Windows checkout passes. Use it in CI; see [installation](installation.md#run-it-in-ci).

## template

```sh
combspec template
combspec template draft.md
```

Prints the built-in endpoint template, or writes it to a new file. Once its `{tag}` and `{operationId}` are filled in, the template passes `validate` with no errors. Use `add` inside an API; use `template` when you just want the file.

## Settings

An optional `combspec.json` at the API's root:

```json
{ "openapi": "3.1" }
```

| Setting | Values | Default |
| --- | --- | --- |
| `openapi` | `3.0.3`, `3.1` | `3.0.3` |

---

See also: [installation](installation.md), [a worked example](example.md), [the format spec](format-spec.md).
