# Scrimlog

Read docs/SPEC.md before any work. It is the source of truth.
Visual reference: docs/mockups/. Original database: db/source/.

Rules:
- Work one phase of SPEC.md section 11 at a time. Stop at the end of the phase,
  run its "Done when" checks, report results, and wait for approval.
- All SQL lives in server/src/repositories, parameterized. Never in routes.
- Never commit .env or connection strings.
- If the spec is ambiguous or wrong, ask. Do not invent requirements.