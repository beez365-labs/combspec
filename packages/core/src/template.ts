/**
 * The endpoint template's headings, levels 2 and 3, in the required order.
 * Level 1 is the operationId and is checked separately.
 * Source of truth: docs/format-spec.md section 4.1.
 */
export const ENDPOINT_SECTIONS: ReadonlyArray<{ level: 2 | 3; text: string }> = [
  { level: 2, text: "General" },
  { level: 2, text: "Access Restrictions" },
  { level: 2, text: "Request" },
  { level: 3, text: "Path Parameters" },
  { level: 3, text: "Query Parameters" },
  { level: 3, text: "Headers" },
  { level: 3, text: "Body" },
  { level: 2, text: "Response" },
  { level: 3, text: "Success Responses" },
  { level: 3, text: "Standard Error Responses" },
  { level: 2, text: "Contract Schemas" },
  { level: 3, text: "Request Wrapper" },
  { level: 3, text: "Response Wrapper" },
  { level: 3, text: "Endpoint-Local Schemas" },
  { level: 3, text: "Shared References" },
  { level: 2, text: "Validation Errors" },
  { level: 2, text: "Sample Data" },
  { level: 3, text: "Request Example" },
  { level: 3, text: "Success Response Example" },
  { level: 3, text: "Validation Error Example" },
];

/** Level-3 sections that may contain level-4 schema headings. */
export const SCHEMA_HOLDERS: ReadonlySet<string> = new Set([
  "Request Wrapper",
  "Response Wrapper",
  "Endpoint-Local Schemas",
]);
