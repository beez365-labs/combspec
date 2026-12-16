# combspec

**Write the API contract for people. Generate it for machines.**

> **Alpha.** All commands and checks work, and we are still reviewing and testing. Expect changes to the format, the checks and the output before the beta. Issues are welcome on [GitHub](https://github.com/beez365-labs/combspec/issues).

Combspec turns a folder of plain-Markdown endpoint files, one file per API operation, into a validated OpenAPI document (3.0.3, or 3.1). People review and sign off the Markdown; gateways, code generators, docs and mock servers get the OpenAPI.

```sh
npx combspec init orders-api
cd orders-api
npx combspec add orders/createOrder
npx combspec validate
npx combspec generate
```

| Command | What it does |
| --- | --- |
| `init <folder>` | Creates a new API folder: template, shared files and a sample endpoint |
| `add <tag>/<operationId>` | Creates an endpoint file from the API's own template |
| `validate [folder]` | Checks the Markdown; every problem names the file, line and what to fix |
| `generate [folder]` | Writes `openapi.yaml` and `openapi.json` |
| `check [folder]` | Fails if the committed OpenAPI is out of date (for CI) |
| `template [file]` | Prints the endpoint template, or writes it to a file |

Node.js 20 or later. No account, no network calls, no secrets.

**Docs:** [installation](https://github.com/beez365-labs/combspec/blob/main/docs/installation.md) · [worked example](https://github.com/beez365-labs/combspec/blob/main/docs/example.md) · [commands](https://github.com/beez365-labs/combspec/blob/main/docs/commands.md) · [format spec](https://github.com/beez365-labs/combspec/blob/main/docs/format-spec.md) · [changelog](https://github.com/beez365-labs/combspec/blob/main/CHANGELOG.md)

MIT licence. Combspec is provided as is, without warranty of any kind. Use it at your own risk, and check its output before relying on it. See the [disclaimer](https://github.com/beez365-labs/combspec/blob/main/docs/disclaimer.md).

<p>
  <sub>Made by</sub><br>
  <a href="https://www.beez365.com/tools/combspec/?utm_source=npm&amp;utm_medium=referral&amp;utm_campaign=combspec">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/beez365-labs/combspec/main/.github/assets/beez365-wordmark-reversed.svg">
      <img alt="BEEZ365" src="https://raw.githubusercontent.com/beez365-labs/combspec/main/.github/assets/beez365-wordmark-colour.svg" width="120">
    </picture>
  </a>
</p>
