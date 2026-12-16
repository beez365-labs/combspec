# @combspec/core

> **Alpha.** All commands and checks work, and we are still reviewing and testing. Expect changes to the format, the checks and the output before the beta. Issues are welcome on [GitHub](https://github.com/beez365-labs/combspec/issues).

The engine of [Combspec](https://github.com/beez365-labs/combspec): it reads Markdown endpoint files, checks them, and builds the OpenAPI document. It runs in Node and in the browser, has no dependencies, and never reads files itself: you pass file contents in and get diagnostics and the document back.

Most people want the command, [`combspec`](https://www.npmjs.com/package/combspec). Use this package to run Combspec inside your own tool or web page.

```ts
import { generateProject, validateProject } from "@combspec/core";

const files = [
  { path: "2-shared/conventions.md", text: "…" },
  { path: "2-shared/errors.md", text: "…" },
  { path: "3-endpoints/orders/createOrder.md", text: "…" },
];

const { diagnostics } = validateProject(files);
const { document } = generateProject(files, { settings: { openapi: "3.1" } });
```

Each diagnostic has a `code`, `severity`, `file`, `line` and a `message` that says what to change. `document` is absent when there are errors.

**Docs:** [format spec](https://github.com/beez365-labs/combspec/blob/main/docs/format-spec.md) · [changelog](https://github.com/beez365-labs/combspec/blob/main/CHANGELOG.md)

MIT licence. Provided as is, without warranty of any kind. See the [disclaimer](https://github.com/beez365-labs/combspec/blob/main/docs/disclaimer.md).

<p>
  <sub>Made by</sub><br>
  <a href="https://www.beez365.com/tools/combspec/?utm_source=npm&amp;utm_medium=referral&amp;utm_campaign=combspec">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/beez365-labs/combspec/main/.github/assets/beez365-wordmark-reversed.svg">
      <img alt="BEEZ365" src="https://raw.githubusercontent.com/beez365-labs/combspec/main/.github/assets/beez365-wordmark-colour.svg" width="120">
    </picture>
  </a>
</p>
