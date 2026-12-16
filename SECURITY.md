# Security policy

## Reporting a vulnerability

Please report security problems privately, not in a public issue: use **[Report a vulnerability](https://github.com/beez365-labs/combspec/security/advisories/new)** on the repository's Security tab. Include what you found, how to reproduce it and which version you used.

You'll get a reply within five working days. Once a fix is released, the advisory is published with credit to you, unless you'd rather not be named.

## Supported versions

Fixes go into the latest release only. While Combspec is 0.x, update to the newest version to get them.

## What Combspec does and doesn't do

Combspec reads Markdown files from the folder you give it and writes `openapi.yaml` and `openapi.json` there. It makes no network calls, needs no credentials and runs no code from the files it reads. Reports about these boundaries are the most useful: for example a file that makes Combspec write outside the API folder, or run for a very long time.
