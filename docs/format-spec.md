# Combspec file format, template v1

Status: draft for review · 15 December 2026

This is the format Combspec reads: the endpoint template written down precisely enough for a program to check, plus a few shared files the template refers to. The template is built into the tool (`combspec template` prints it; `combspec init` will copy it into a new API) and is the same as `examples/contoso/1-templates/endpoint-template.md`. Once its `{tag}` and `{operationId}` are filled in, it passes `combspec validate` with no errors or warnings; a test checks this on every change. Where this spec and the template disagree, fix one of them so they match: the template is what people copy, this spec is what the tool enforces.

The complete worked example is `examples/contoso/`.

## 1. Folder layout

```
my-api/
  combspec.json            # settings (optional)
  0-planning/              # notes, decisions, deferred operations (ignored by the tool)
  1-templates/
    endpoint-template.md   # this API's endpoint template, used by `combspec add`
  2-shared/
    conventions.md         # API details, tags, security, standard headers and errors, paging (required)
    errors.md              # ErrorResponse and ErrorDetail (required)
    enums.md               # shared enums (optional)
    schemas.md             # shared schemas (optional)
  3-endpoints/
    bookings/              # one folder per tag
      createBooking.md     # one file per operation, named <operationId>.md
      getBooking.md
    rooms/
      getRoom.md
```

- **The folder is the tag.** Every endpoint file sits directly in a tag folder under `3-endpoints/` (CS103), and its Tag row must name that folder (CS321).
- **The file name is the operationId**, case included (CS101).
- The numbers keep the folders in reading order. Other files and folders (a README, `0-planning/`) are ignored.
- Files are UTF-8. Line endings may be LF or CRLF.
- The commands take the API's root or any folder inside it. From a folder inside, they walk up to the root (the first folder with `combspec.json` or `2-shared/conventions.md`), read the shared files there, and check only the endpoints under the folder given.

### 1.1 Settings

`combspec.json` at the root is optional. A command-line option overrides it.

```json
{ "enumSuffix": "warn", "openapi": "3.0.3" }
```

| Setting | Values | Default | Meaning |
| --- | --- | --- | --- |
| `enumSuffix` | `off`, `warn`, `error` | `warn` | Whether an enum name must end in `Enum` (`BookingStatusEnum`) |
| `openapi` | `3.0.3`, `3.1` | `3.0.3` | Output version |

An invalid file or value is an error (CS102); an unknown setting is a warning (CS104).

comment: `layout` is a third setting, under review and left out of this spec on purpose. See `features-under-review.md`.

## 2. General rules for all files

**Headings.** Sections are found by their heading text and level. Heading text is compared exactly, after trimming spaces. Anything that is not a heading, table, list or code block the tool expects is treated as free text and ignored (so reviewers can add notes), except where a section says otherwise.

**Comments.** HTML comments (`<!-- … -->`) are ignored everywhere, including in a section that holds `None.`, so a template can carry guidance that is hidden when the file is rendered. Do not put a heading or a table inside a comment.

**"None."** A section that does not apply keeps its heading and contains the single line `None.` Deleting the heading is an error. A section is never empty.

**Tables.** GitHub-flavoured Markdown tables. The header row must have the column names listed for that table, in that order. Cell text is read with surrounding `**bold**` and `` `code` `` markers removed. A cell that is empty or `-` means "not given".

**Required.** `Y` or `N` only.

**Names.**

| Thing | Style | Example |
| --- | --- | --- |
| operationId, field names, parameter names | camelCase | `createBooking`, `roomId` |
| Schema names, enum names | PascalCase | `BookingStatus` |
| Enum values | SCREAMING_SNAKE_CASE (otherwise a warning, CS206) | `CHECKED_IN` |
| Validation error codes | SCREAMING_SNAKE_CASE | `START_IN_PAST` |
| Header names | As sent on the wire | `X-Request-ID` |

### 2.1 Types

The `Type` column in parameter and field tables takes one of:

| Type | Meaning | OpenAPI |
| --- | --- | --- |
| `string`, `integer`, `number`, `boolean` | Plain types | same `type` |
| `SchemaName` | A schema: endpoint-local, or shared from `2-shared/schemas.md` / `2-shared/errors.md`. PascalCase, so a lower-case word that is not a plain type is reported as an unknown type (CS220) | `$ref: '#/components/schemas/SchemaName'` |
| `$ref:EnumName` | An enum from `2-shared/enums.md` | `$ref: '#/components/schemas/EnumName'` |

Schemas and enums share one set of names, so `SchemaName` and `$ref:Name` may point at either; `$ref:` for enums and the bare name for schemas is the recommended style. A name that is neither is an error (CS300).
| `T[]` | An array of any of the above, for example `string[]`, `Room[]`, `$ref:RoomType[]` | `type: array`, `items:` T |

Field names in schema tables may not contain dots; nest with a schema instead.

### 2.2 Constraints

The `Constraints` column is a comma-separated list of tokens, or empty:

| Token | Applies to | OpenAPI |
| --- | --- | --- |
| `min:N` | string: length · integer/number: value · array: item count | `minLength` / `minimum` / `minItems` |
| `max:N` | as above | `maxLength` / `maximum` / `maxItems` |
| `N..M` | as above, shorthand for `min:N, max:M` | as above |
| `format:F` | string (`date`, `date-time`, `uuid`, `email`, `uri`, …) | `format` |
| `pattern:/regex/` | string. Without slashes (`pattern:^\d{11}$`) it must be the last token, since it runs to the end of the cell | `pattern` |
| `enum:A\|B\|C` | string: a short list of allowed values used by one field (escape `\|` inside a table). For a list used in more than one place, use `$ref:EnumName` | `enum` |
| `default:V` | any plain type | `default` |
| `nullable` | any | 3.0: `nullable: true` · 3.1: type list with `null` |
| `readOnly` | fields | `readOnly: true` |

Unknown tokens are an error (CS210), so typos are caught.

### 2.3 Examples

The `Example` column holds one value, written as it would appear in JSON without quotes for strings (`B-10442`, `42`, `true`). For arrays, separate items with `;`. Examples are optional per field but recommended; they become the schema property's `example`.

## 3. The API and its tags

The first two sections of `2-shared/conventions.md` describe the API as a whole:

```markdown
# Conventions

## API

|  |  |
| --- | --- |
| **Title** | `Contoso Workspace Bookings API` |
| **Version** | `1.0.0` |
| **Base Path** | `/v1` |
| **Servers** | `https://api.contoso.example; https://api-test.contoso.example` |
| **Description** | `Book meeting rooms and desks in Contoso offices.` |
| **Contact** | `api-team@contoso.example` |

## Tags

| Name | Description |
| --- | --- |
| rooms | Rooms and desks that can be booked |
| bookings | Bookings made by staff |
```

- Title, Version and Base Path are required; the rest are optional.
- Base Path is added to every server URL (`servers[].url = server + basePath`). Endpoint URLs are written without it.
- Every tag folder under `3-endpoints/` must be listed under Tags (CS320), and every listed tag must have a folder (CS322, a warning).

## 4. Endpoint files

### 4.1 Headings, in this order

```
# <operationId>
## General
## Access Restrictions
## Request
### Path Parameters
### Query Parameters
### Headers
### Body
## Response
### Success Responses
### Standard Error Responses
## Contract Schemas
### Request Wrapper
#### <operationId>Request          (or "None." under Request Wrapper)
### Response Wrapper
#### <operationId>Response         (or "None." under Response Wrapper)
### Endpoint-Local Schemas
#### <SchemaName>                  (zero or more, or "None.")
### Shared References
## Validation Errors
## Sample Data
### Request Example
### Success Response Example
### Validation Error Example
```

All `#`, `##` and `###` headings are required, in this order, once each. The `#` heading must equal the file name.

### 4.2 General

A two-column table with an empty header row. Keys in the first column, in bold; values in the second, in backticks.

| Key | Required | Rule | OpenAPI |
| --- | --- | --- | --- |
| Tag | Y | Names the endpoint's folder (CS321) | `tags: [tag]` |
| OperationId | Y | camelCase, equals the `#` heading and the file name | `operationId` |
| Verb | Y | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | the path item method |
| URL | Y | Starts with `/`; no base path; path parameters in `{braces}` | the path key |
| Summary | Y | A few words, no full stop | `summary` |
| Description | Y | Plain language | `description` (Access Restrictions is appended) |

Two endpoints may not share the same Verb and URL (CS330).

### 4.3 Access Restrictions

Free text, required (`None.` is allowed but should be rare). Appended to the operation `description` under an "Access restrictions" heading so it shows in generated docs.

### 4.4 Request

**Path Parameters** and **Query Parameters**: table with columns `Name | Type | Required | Constraints | Description`, or `None.`

- Every `{name}` in the URL must have exactly one path parameter row, and every path parameter row must appear in the URL (CS340). Path parameters must be Required `Y`.
- Query parameter types are plain types, `$ref:Enum`, or arrays of those (sent as repeated parameters, `explode: true`).

**Headers**: same columns. Each row is matched against `2-shared/conventions.md`. A security header needs only its name: its Type and Constraints are not checked, since it becomes a security requirement rather than a parameter.

- A header named as a security scheme (for example `Authorization`, `Ocp-Apim-Subscription-Key`) becomes a security requirement on the operation, not a parameter.
- A header listed under Standard Headers becomes a `$ref` to the shared parameter. Its Required value in the endpoint wins (for example `Idempotency-Key` is required on writes only).
- Any other header becomes an operation-level header parameter.

**Body**: a bullet list, or `None.`

```
- schema: `createBookingRequest`
- contentType: `application/json`
- required: `Y`
```

The schema must be the Request Wrapper (CS350). `GET` and `DELETE` must have `None.` (CS351).

### 4.5 Response

**Success Responses**: table `Status | Schema | Description`. At least one 2xx row. Schema is the Response Wrapper, or `-` for no body (for example 204).

**Standard Error Responses**: a bullet list of status codes, each optionally followed by text: `- 404 Not Found`. Each code must be defined in the Standard Error Responses of `2-shared/conventions.md` (CS360), and becomes a `$ref` to that shared response. Every status used in the Validation Errors table is added automatically; listing it here as well is allowed.

### 4.6 Contract Schemas

**Request Wrapper** and **Response Wrapper**: a `####` heading named `<operationId>Request` / `<operationId>Response`, followed by a table:

`Field | Type | Required | Constraints | Description | Example`

A schema heading with `None.` under it, instead of a table, is an object with no fields, for example a response with an empty body.

**Extends.** A schema can build on another schema with a line under its heading, before the table: `**Extends:** \`BaseSchema\`` (several bases are separated by commas). The base's fields come first, then the schema's own; in OpenAPI it becomes `allOf` with a `$ref` to each base and, when the schema has fields of its own, an object with them. A schema that adds nothing to its base writes `None.` instead of the table. The base must be a schema that this file can see: endpoint-local, or shared (CS300).

```
#### searchOrdersResponse

**Extends:** `PagedResponse`

| Field | Type | Required | Constraints | Description | Example |
| --- | --- | --- | --- | --- | --- |
| data | OrderSummary[] | Y |  | The orders on this page | |
```

**Endpoint-Local Schemas**: zero or more `####` headings, each with the same table, or `None.` Local schema names must not clash with shared names (CS370) or with local names in other endpoints (CS371); they all land in one `components/schemas`.

comment: an alternative is to prefix local names with the operationId automatically. Explicit unique names read better in the Markdown, so this draft makes clashes an error instead.

**Shared References**: a bullet list naming every shared schema and enum this endpoint uses, starting with `ErrorResponse` and `ErrorDetail`. Every shared name used in a table must be listed (CS380), and every listed name must be used or be one of the two error schemas (CS381, a warning). For CS381 a name also counts as used when it is reached through another schema this endpoint uses or a base it extends, since authors often list what an endpoint depends on. This keeps the list honest for reviewers.

### 4.7 Validation Errors

Table `Status | Code | Field | Message | Condition`, or `None.`

- Status is a 4xx code: usually `422`, but a duplicate is `409`, a missing parent `404`, an oversized upload `413`.
- Code is SCREAMING_SNAKE_CASE and unique within the endpoint.
- Field is a field path in the request (`startTime`, `attendees[0].email`, `items[].code`), a path, query or header parameter's name as written, or `-` when the error is not about one field (CS391).
- Message is the exact text the caller receives.

Rows are grouped by status. Each status becomes a response (`$ref` to the shared one) with its codes listed in the description and in an `x-validation-errors` extension, so client generators and docs can show which code goes with which status.

### 4.8 Sample Data

Each of the three subsections holds one fenced `json` code block, or `None.` Code blocks in other languages (for example an `http` block showing the request line) are illustrations: they are kept for readers and not read by the tool.

- **Request Example**: required when Body is not `None.`; `None.` otherwise.
- **Success Response Example**: required when the first success response has a schema.
- **Validation Error Example**: required when Validation Errors has rows. It must use the shared `ErrorResponse` shape with the status of the errors it shows, and its codes must appear in the Validation Errors table (CS420).

Every example must be valid JSON (CS400) and must match its schema: required fields present, no unknown fields, types and enum values correct, `null` only where the field is nullable (CS410). Formats such as `date-time` and constraints such as `max` are not checked in samples. At most five problems are shown per sample. They become `examples` on the request body and responses.

## 5. Shared files

### 5.1 `2-shared/conventions.md`

```
# Conventions
## Security
## Standard Headers
## Standard Error Responses
## Paging
```

**Security**: table `Name | Type | Scheme | In | Header | Description`.

- `Type` is `http` (Scheme `bearer`, In and Header `-`) or `apiKey` (Scheme `-`, In `header`, Header the header name). For a bearer token, the Scheme cell can also name the token's format, `bearer JWT`, which becomes `bearerFormat: JWT`.
- `Name` is the security scheme's key in `components/securitySchemes`.
- All schemes apply to every operation (`security` at the root) unless an endpoint's Headers table leaves one out, in which case the operation gets its own `security` list.

**Standard Headers**: parameter table `Name | Type | Required | Constraints | Description`. Becomes `components/parameters`. Required here is the default; endpoints can override it.

**Standard Error Responses**: table `Status | Schema | Description`. Becomes `components/responses`. Schema is normally `ErrorResponse`.

**Paging**: free text describing paging, plus a parameter table of the paging query parameters. An endpoint that lists these parameters in its Query Parameters table reuses them as `$ref`s.

### 5.2 `2-shared/errors.md`

```
# Errors
## Schemas
#### ErrorResponse
#### ErrorDetail
```

Both are required, each with a field table as in 4.6. They become `components/schemas`. An API may define them in `2-shared/schemas.md` instead and leave `errors.md` out.

### 5.3 `2-shared/enums.md`

```
# Enums
#### BookingStatus
| Value | Description |
```

Each enum becomes a string schema with `enum` values. Descriptions are kept in the schema description and in `x-enum-descriptions`.

### 5.4 `2-shared/schemas.md`

```
# Schemas
#### Room
#### PageInfo
```

Field tables as in 4.6. They become `components/schemas`.

## 6. What `generate` produces

- One document, `openapi.yaml` and `openapi.json`, with keys in a stable order so diffs are clean.
- OpenAPI `3.0.3` by default; `--openapi 3.1` emits `3.1.0` (type lists for nullable, `examples` arrays where needed).
- `info` from the API section of the conventions; `servers` from Servers + Base Path; `tags` from the Tags section.
- `paths` sorted by URL, operations in the order GET, POST, PUT, PATCH, DELETE.
- `components`: `schemas` (shared, enums, errors, wrappers, local), `parameters` (standard headers and paging), `responses` (standard errors), `securitySchemes`.
- Both files are written at the API's root. `generate` always reads the whole API, even when it is given a folder inside it.
- **A field that is a schema or an enum** and also has a description, `nullable` or `readOnly`: in 3.0 the `$ref` is wrapped in `allOf`, because 3.0 ignores keys beside a `$ref`; in 3.1 the keys sit beside the `$ref`, and `nullable` becomes `anyOf` with `{ type: null }`.
- **Parameters:** a standard header or paging parameter listed with the same Required value and constraints as the shared one becomes a `$ref`; one with a different Required value (for example `Idempotency-Key` required on a write) is written out in full with the endpoint's value.
- **Security:** all schemes apply at the root. An operation whose Headers table leaves a scheme's header out gets its own `security` list with the schemes it does list, or `security: []` when it lists none.
- **Error responses:** a status from Standard Error Responses with no validation errors is a `$ref` to the shared response. A status with validation errors is written out: the shared description, then the codes, with the Validation Error Example as its example and the rows in `x-validation-errors` (`code`, `field`, `message`, `condition`).
- **Examples:** the Example column becomes each property's `example` (3.0) or `examples` (3.1), converted to the field's type; arrays split on `;`. The Sample Data blocks become the `example` of the request body and responses.

comment: `--trace` is not built yet. Planned: every generated item carries `x-combspec-source: <file>#L<line>` only when `--trace` is given, so the default output has no tool noise.

## 7. Diagnostics

Every problem is reported as:

```
3-endpoints/bookings/createBooking.md:42:3 error CS340 Path parameter "roomId" is not in the URL "/bookings/{bookingId}". Add {roomId} to the URL or remove the row.
```

Errors stop `generate`. Warnings do not, unless `--strict`.

| Code | Severity | Problem |
| --- | --- | --- |
| CS100 | error | Required file missing (`2-shared/conventions.md`, `2-shared/errors.md`), or no endpoint files |
| CS101 | error | Endpoint file name does not match its `#` heading |
| CS102 | error | `combspec.json` is not valid JSON, or a setting has an invalid value |
| CS103 | error | Endpoint file is not directly in a tag folder under `3-endpoints/` |
| CS104 | warning | Unknown setting in `combspec.json`; it is ignored |
| CS110 | error | Required heading missing |
| CS111 | error | Heading out of order |
| CS112 | error | Heading appears more than once |
| CS113 | warning | Unexpected heading (not part of the template); its content is ignored |
| CS120 | error | Section is empty; write `None.` if it does not apply |
| CS200 | error | Table header does not have the expected columns |
| CS201 | error | Table row has the wrong number of cells |
| CS202 | error | Required cell is empty |
| CS203 | error | Required must be `Y` or `N` |
| CS204 | error | Name does not follow the naming style |
| CS205 | error | Duplicate name in one table |
| CS206 | warning | Enum value is not SCREAMING_SNAKE_CASE. A warning, because existing systems often fix their values |
| CS210 | error | Unknown or malformed constraint token |
| CS211 | error | Constraint does not apply to this type |
| CS220 | error | Unknown type |
| CS230 | error | General table key missing or unknown |
| CS231 | error | Verb is not one of GET, POST, PUT, PATCH, DELETE |
| CS232 | error | URL is malformed (must start with `/`, no base path, no query string) |
| CS300 | error | Reference to a schema or enum that does not exist |
| CS320 | error | Tag folder not listed under Tags in the conventions |
| CS321 | error | The Tag row does not name the endpoint's folder |
| CS322 | warning | A tag listed in the conventions has no folder |
| CS330 | error | Two endpoints share the same Verb and URL |
| CS331 | error | Two endpoints share the same operationId |
| CS340 | error | Path parameters and URL placeholders do not match |
| CS341 | error | Path parameter not Required `Y` |
| CS350 | error | Body schema is not the Request Wrapper |
| CS351 | error | `GET` or `DELETE` has a body |
| CS352 | error | Body given but Request Wrapper is `None.`, or the reverse |
| CS360 | error | Standard error response not defined in conventions |
| CS361 | error | No 2xx success response |
| CS370 | error | Local schema name clashes with a shared name |
| CS371 | error | Local schema name used by two endpoints |
| CS380 | error | Shared schema or enum used but not listed in Shared References |
| CS381 | warning | Shared reference listed but not used |
| CS390 | error | Validation error code not SCREAMING_SNAKE_CASE, or duplicated |
| CS391 | error | Validation error Field is not a field of the request |
| CS400 | error | Sample is not valid JSON |
| CS401 | error | Required sample missing, or sample given where `None.` is expected |
| CS410 | error | Sample does not match its schema |
| CS420 | error | Validation error sample uses a code not in the Validation Errors table |

comment: codes are grouped by hundreds: 1xx structure, 2xx tables and types, 3xx references across files, 4xx samples. All codes in this table are implemented.

## 8. Decisions in this draft, for review

1. **Local schema names are global** and clashes are errors (4.6), rather than auto-prefixing.
2. **Security headers become security requirements**, not parameters (4.4). `Authorization` as a parameter is ignored by most OpenAPI tools anyway.
3. **The API details and tags live in the conventions file**, not in a separate file. Decided 15 December 2026.
4. **Samples are checked against schemas** (CS410). Strict, but it is what keeps the Markdown trustworthy.
5. **Shared References must be complete** (CS380). This keeps reviewers' view honest; it could be relaxed to a warning if it proves annoying.
