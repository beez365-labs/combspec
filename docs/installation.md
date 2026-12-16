# Installation

Combspec is a Node.js command-line tool. It needs **Node.js 20 or later** and nothing else: no account, no network access, no secrets. It reads and writes files in the folder you point it at.

## Run it without installing

```sh
npx combspec --help
```

`npx` downloads the latest version the first time and runs it. This is the quickest way to try it.

## Add it to a project

To fix the version a team uses, add it as a development dependency of the repository that holds the API's Markdown files:

```sh
npm install --save-dev combspec
```

Then add scripts to `package.json`, so everyone runs the same commands:

```json
{
  "scripts": {
    "api:validate": "combspec validate api",
    "api:generate": "combspec generate api",
    "api:check": "combspec check api"
  }
}
```

Here `api` is the API's folder; use yours.

## Install it globally

```sh
npm install --global combspec
combspec --version
```

## Run it in CI

`check` fails when the committed `openapi.yaml` or `openapi.json` no longer matches the Markdown, so nobody can change one without the other. A GitHub Actions job:

```yaml
name: API contract
on: [pull_request]
jobs:
  contract:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npx combspec@0 validate api
      - run: npx combspec@0 check api
```

`combspec@0` keeps CI on the 0.x versions. A GitHub Action that posts a summary on the pull request is planned (see the [roadmap](roadmap.md)).

## Versions

Combspec follows semantic versioning. While the version is 0.x, the format and the output may still change between minor versions; each change is listed in the [changelog](../CHANGELOG.md). Pin the version (`combspec@0.1`) if you need the output to stay byte for byte the same.

## The engine as a library

The engine is published separately as `@combspec/core`. It runs in Node and in the browser, takes file contents in and returns diagnostics and the OpenAPI document; it never reads files itself.

```ts
import { generateProject } from "@combspec/core";

const { diagnostics, document } = generateProject([
  { path: "2-shared/conventions.md", text: "…" },
  { path: "3-endpoints/orders/createOrder.md", text: "…" },
]);
```

---

See also: [a worked example](example.md), [the commands](commands.md), [the disclaimer](disclaimer.md).
