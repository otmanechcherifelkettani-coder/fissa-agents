# Fissa skills

Reusable methods Fissa applies across clients. A skill holds the *how*; each client's results
live in its project under `projects/<client>/`.

Each skill is a folder with a `SKILL.md` (frontmatter `name` and `description`, then the
instructions), plus any scripts, templates and assets it needs. Claude Code loads them from
`.claude/skills/`, which points to this folder.

| Skill | What it does | Used in |
|---|---|---|
| [`fissa-audit`](fissa-audit/) | Operational audit: map a client's processes, score automation opportunities, build the interactive walkthrough page for the client call | [`hestim`](../projects/hestim/audit/) |

## Adding a skill

```bash
mkdir skills/<skill-name>
```

Write `skills/<skill-name>/SKILL.md`, then add a row to the table above. Keep client data out of
skills: a skill must work for any client.
