# Contributing

Thank you for your interest in Combspec.

## Issues are welcome

The quickest way to help is to [open an issue](https://github.com/beez365-labs/combspec/issues/new/choose):

- **A bug:** what you ran, what you expected and what happened. Include the smallest Markdown that shows it, using made-up names (the fictional Contoso company is a good default). Never paste a real organisation's API or any secrets.
- **An idea:** the problem you are trying to solve, not only the feature. Combspec is deliberately small, so the answer will often be no, but every idea is read.

## Pull requests

For now, pull requests come from the maintainers only, so outside pull requests can't be opened. If you'd like to change the code, you are welcome to fork the repository and change your copy as you like: the [MIT licence](LICENSE) allows it. If you think a change belongs here too, open an issue that describes it.

## How the project works

These are the rules the maintainers follow; they apply to forks that want to stay close to this repository too.

- **Fresh and generic.** Every example, test and document uses the fictional Contoso company. No real organisation's API, code, names or examples.
- **The format spec comes first.** A new check gets its code in [docs/format-spec.md](docs/format-spec.md) before the code is written, with the file, line and a plain-English message that says what to change.
- **The engine is browser-safe.** `packages/core` uses no Node APIs; `packages/cli` holds everything that touches files.
- **The Contoso API always validates cleanly**, and its committed OpenAPI is always up to date.

## Developing

Node.js 20 or later.

```sh
npm install
npm run build
npm test
npm run validate:examples
```

All three must pass before a change is merged; CI runs them on Node 20 and 22.
