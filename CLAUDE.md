# Instructions for AI coding sessions

This is the Fissa monorepo of agents. Follow [`CONVENTIONS.md`](CONVENTIONS.md) for every change.

- New client → copy `templates/project/` to `projects/<client>/` and add it to the root `README.md`.
- New agent → copy `templates/agent/` to `projects/<client>/agents/<function>-agent/` and add it to the project's README.
- Keep each agent self-contained. Don't import code from another project.
- Client facts go in `projects/<client>/knowledge/`. Never invent facts. Mark anything unconfirmed `[TO CONFIRM]`.
- Never commit secrets or real user data.
- Run the agent's offline tests before committing changes to it.
