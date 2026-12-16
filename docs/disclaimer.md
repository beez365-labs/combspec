# Disclaimer

Combspec is free and open source under the [MIT licence](../LICENSE). It is provided as is, without warranty of any kind. Use it at your own risk, and check its output before relying on it.

In particular:

- **Check the generated OpenAPI** before you publish it, give it to a gateway or generate code from it. Combspec checks the Markdown against its rules; it cannot tell whether the contract is the right one for your business.
- **Keep your own copy** of your API files under version control. Combspec writes `openapi.yaml` and `openapi.json` and replaces them each time; `init`, `add` and `template` never overwrite a file.
- **Nothing leaves your machine.** Combspec reads and writes files in the folder you give it, and makes no network calls.

The full terms are in the licence. Where this page and the licence differ, the licence applies.
