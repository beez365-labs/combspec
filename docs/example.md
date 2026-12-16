# A worked example

This walks through a new API from an empty folder to a validated OpenAPI document, in about ten minutes. The API is for the fictional Contoso company. For a complete sample API to read, see [examples/contoso](../examples/contoso).

## 1. Create the API

```sh
npx combspec init orders-api
cd orders-api
```

```text
Created orders-api/ with the endpoint template, the shared files and a sample endpoint (3-endpoints/items/getItem.md).
Next: edit 2-shared/conventions.md, then run "combspec add <tag>/<operationId>" in orders-api for each operation.
```

It already validates and generates: try `npx combspec generate` and open `openapi.yaml`.

## 2. Describe the API

Open `2-shared/conventions.md`. It holds what every operation shares: the API's title, version, base path and servers; the tags; security; the standard headers; the standard error responses; and paging. Change the API table to yours:

```markdown
| **Title** | `Contoso Orders API` |
| **Version** | `1.0.0` |
| **Base Path** | `/v1` |
| **Servers** | `https://api.contoso.example` |
```

## 3. Add an operation

```sh
npx combspec add orders/createOrder
```

```text
Created 3-endpoints/orders/createOrder.md. Fill it in, then run "combspec validate".
The tag "orders" is not listed under Tags in 2-shared/conventions.md yet; add it there.
```

Add the tag to the Tags table in the conventions:

```markdown
| orders | Customer orders |
```

## 4. Fill it in

Open `3-endpoints/orders/createOrder.md`. Every section is already there, in order, with a short note under each saying what goes in it (the notes are HTML comments: you see them while editing, and they disappear when the file is displayed). For a create operation:

- **General:** Verb `POST`, URL `/orders`, a summary and a plain-language description.
- **Request:** no path parameters; add `Idempotency-Key` (Required `Y`) to Headers; under Body, name the request schema.
- **Contract Schemas:** the request and response tables: one row per field, with its type, whether it is required, its constraints, a description and an example value.
- **Validation Errors:** the business rules, written as the errors a caller sees.
- **Sample Data:** a sample request and response in JSON.

A business reader can review this file without knowing OpenAPI.

## 5. Validate

```sh
npx combspec validate
```

Each problem names the file, the line and what to change:

```text
3-endpoints/orders/createOrder.md:20:1 error CS231 General: Verb "FETCH" must be one of GET, POST, PUT, PATCH, DELETE.
Checked 2 endpoint files: 1 error, 0 warnings.
```

Fix, and run again until it reports 0 errors. Among other things it checks that every sample matches its schema, so the examples readers see are always right.

## 6. Generate

```sh
npx combspec generate
```

```text
Wrote ./openapi.yaml and ./openapi.json: OpenAPI 3.0.3, 2 operations, 0 warnings.
```

Remove the sample `items` endpoint when you no longer need it, and its tag.

## 7. Keep them in step

Commit the Markdown and the two OpenAPI files together. In CI, run:

```sh
npx combspec validate
npx combspec check
```

`check` fails when someone changes the Markdown without regenerating, so the OpenAPI never drifts from what was agreed. See [installation](installation.md#run-it-in-ci) for a GitHub Actions job.

---

See also: [the commands](commands.md), [the format spec](format-spec.md), [design patterns](design-patterns.md).
