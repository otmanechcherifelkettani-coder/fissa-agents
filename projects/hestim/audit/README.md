# HESTIM audit

Operational audit of HESTIM Engineering & Business School (Ghandi and Stendhal campuses,
Casablanca), dated 2026-11-26. Built with the [`fissa-audit`](../../../skills/fissa-audit/) skill.

**Published page:** https://claude.ai/artifact/X7hfHeEeehkqpAdUonh8EN

| File | Contents |
|---|---|
| `audit-data.json` | Everything client-specific: 23 sources, 16 process families, 35 processes, proposals, gaps, flow, next steps |
| `hestim-audit.html` | The built page, identical to the published version. Regenerate it, don't edit it |

## Headline (balanced weights)

| Rank | Process | Value / year |
|---|---|---|
| 1 | P02 Lead capture & advisor callback | 137 k MAD |
| 2 | P09 Collections & arrears follow-up | 115 k MAD (estimate) |
| 3 | P32 Annual re-enrolment | 74 k MAD (estimate) |

Student numbers are not published: estimates assume about 1,200 students, to be confirmed
with HESTIM. The open questions are listed under `gaps` in the data file.

## Update the audit

```bash
node skills/fissa-audit/validate.mjs projects/hestim/audit/audit-data.json
```

```bash
node skills/fissa-audit/build.mjs projects/hestim/audit/audit-data.json
```

Then publish `hestim-audit.html` to the same artifact link above.
