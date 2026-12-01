# Fissa Agents

The home of every agent Fissa builds. Each client or initiative gets one **project** under
`projects/`. Inside a project, each **agent** is a self-contained folder that can be run, tested
and deployed on its own. Fissa's reusable methods, such as the client audit, live as **skills**
under `skills/`.

## Projects

| Project | Client | Audit | Agents | Status |
|---|---|---|---|---|
| [`hestim`](projects/hestim/) | HESTIM (higher education, Morocco) | [2026-11-26](projects/hestim/audit/) | none yet | Setup |

## Skills

| Skill | What it does |
|---|---|
| [`fissa-audit`](skills/fissa-audit/) | Operational audit: map a client's processes, score automation opportunities, build the walkthrough page for the client call |

## Layout

```
fissa-agents/
├── README.md              # this index
├── CONVENTIONS.md         # how projects and agents are structured, named and shipped
├── CLAUDE.md              # instructions for AI coding sessions working in this repo
├── skills/                # Fissa's reusable methods (Claude Code skills)
│   └── fissa-audit/       # the client audit engine
├── projects/
│   └── <client>/          # one folder per client or initiative
│       ├── README.md      # client, scope, agents, status, go-live checklist
│       ├── audit/         # audit data + built audit page (from skills/fissa-audit)
│       ├── knowledge/     # client facts shared by all its agents
│       ├── docs/          # briefs, specs, decisions
│       └── agents/
│           └── <function>-agent/   # one self-contained, deployable agent
└── templates/
    ├── project/           # copy to start a new client project
    └── agent/             # copy to start a new agent
```

Read [`CONVENTIONS.md`](CONVENTIONS.md) before adding a project or an agent.

## Starting a new project

```bash
cp -r templates/project projects/<client>
```

Fill in `projects/<client>/README.md` and add a row to the **Projects** table above.

## Starting a new agent

```bash
cp -r templates/agent projects/<client>/agents/<function>-agent
```

Fill in the agent's `README.md` and add it to the project's **Agents** table.
