# Conventions

These rules keep every project in this repo looking the same, so anyone can open a client
folder and find their way around.

## Naming

- **Projects** are named after the client, in lowercase kebab-case: `hestim`, `acme-retail`.
- **Agents** are named after their job, ending in `-agent`: `admissions-agent`,
  `student-support-agent`. Never name an agent after its persona ("Nora"). The persona name is
  configuration, so it can change without renaming folders.
- **Branches** use `<project>/<short-description>`: `hestim/admissions-agent-v1`.
- **Commits** start with the project in brackets when they touch one: `[hestim] Add fee FAQ to knowledge base`.

## Skills

A **skill** is a reusable Fissa method that works for any client, such as the audit. Skills live
in `skills/<skill-name>/`, each with a `SKILL.md`. Claude Code loads them through `.claude/skills/`,
which points to `skills/`.

- **Method in the skill, results in the project.** A skill holds the engine, templates and
  instructions. What it produces for a client (data, built pages, reports) goes in that client's
  project folder.
- **No client data in a skill.** If a skill needs an example, point to a real project.
- **Generated files are never edited by hand.** Change the inputs or the skill, then rebuild.

## Project folder

```
projects/<client>/
├── README.md      # required: client, scope, agents table, status, go-live checklist
├── audit/         # audit-data.json + built audit page (skills/fissa-audit)
├── knowledge/     # client facts, the single source of truth for all its agents
├── docs/          # briefs, specs, decisions, meeting notes
└── agents/        # one subfolder per agent
```

- **Knowledge lives at the project level**, not inside an agent, so several agents for the same
  client share one set of facts. An agent reads from `../../knowledge/` or gets a copy at build time.
- **Unconfirmed facts are marked** `[TO CONFIRM]` and agents must never state them to users.
  They escalate instead.

## Agent folder

Every agent is self-contained. It runs from its own folder, without the rest of the repo.

```
agents/<function>-agent/
├── README.md        # required: what it does, channels, how to run, test and deploy
├── .env.example     # required: every variable, with placeholders only
├── src/             # the agent's code
├── tests/           # required: tests that run offline with no API keys
└── evals/           # scenarios that call the real model (billed, run on demand)
```

Plus the runtime's own files at the root of the agent folder (`requirements.txt` or `package.json`,
`Dockerfile`).

## Status

Every project and agent shows one status in its README table:

| Status | Meaning |
|---|---|
| Setup | Folder exists, scope being defined |
| Prototype | Runs locally; offline tests pass |
| Pilot | Live with real users and close human review |
| Live | In production; humans handle escalations only |
| Retired | No longer running; kept for reference |

## Security and data

- **No secrets in git.** Only `.env.example` with placeholders is committed. Real keys live in
  each deployment's environment.
- **No real client or user data in git.** Conversation exports, databases and personal data stay
  out of the repo (see `.gitignore`). Use synthetic data for tests and evals.
- **Check data-protection rules per client country** before an agent goes live, and record the
  outcome in the project's go-live checklist.

## Testing

- **Offline tests** (`tests/`) use a fake model client, need no API key, and must pass before merging.
- **Evals** (`evals/`) run realistic scenarios against the real model. They cost money, so run
  them when the prompt, tools, model or knowledge changes, not on every commit.
