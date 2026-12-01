# Fissa Agents

The home of every agent Fissa builds. Each client or initiative gets one **project** under
`projects/`. Inside a project, each **agent** is a self-contained folder that can be run, tested
and deployed on its own.

## Projects

| Project | Client | Agents | Status |
|---|---|---|---|
| [`hestim`](projects/hestim/) | HESTIM (higher education, Morocco) | none yet | Setup |

## Layout

```
fissa-agents/
├── README.md              # this index
├── CONVENTIONS.md         # how projects and agents are structured, named and shipped
├── CLAUDE.md              # instructions for AI coding sessions working in this repo
├── projects/
│   └── <client>/          # one folder per client or initiative
│       ├── README.md      # client, scope, agents, status, go-live checklist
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
