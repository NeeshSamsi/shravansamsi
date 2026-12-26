# AGENTS.md

Shravan Samsi's websites, in one repo.

| App | Live at | What |
| --- | --- | --- |
| `apps/web` | shravansamsi.com | His public website. Next.js 14 with Prismic. **Leave it as it is** |
| `apps/admin` | admin.shravansamsi.com | His invoice builder. Being built. Start with [`docs/admin/HANDOFF.md`](docs/admin/HANDOFF.md) |

Turborepo with pnpm workspaces. The one lockfile is `pnpm-lock.yaml` at the root.

## Commands

```
pnpm install
pnpm dev:web            http://localhost:3000
pnpm dev:admin          http://localhost:3001
pnpm lint | typecheck | test | build | test:e2e      all apps that have the script
pnpm --filter admin <script>                         one app
pnpm check:private      looks for private details in files git would see
```

Web's package name is `shravansamsi`, so its filter is `--filter shravansamsi`.

## Rules

- **Don't commit or push** until Neesh asks. Leave the work in the working tree.
- When he does ask: short conventional commits grouped by concern, with no AI attribution lines. Never force-push.
- **Don't change anything in `apps/web`** unless he asks for it.
- **The repo is public.** Nothing from `.private/` goes into a tracked file. Test data is invented.
- Never read, print or create real secrets. `.env*` files other than `.env.example` are off limits.
- Everything has to be free. Nothing that needs a paid plan.
- Don't start other agents. Don't sign up for anything or deploy.
- Dev servers run through Solo (`solo.yml`).
- Don't guess about a library. Read its current docs.
- Keep it simple: one library per job, no abstraction before there are two uses for it.
- Test first for rules, calculations and layout. A feature is finished when its tests pass and it matches the design.
- When something is unclear, take the most sensible choice, note it in the plan file and carry on.

## Writing

For anything a person reads, in the app or in docs: short, plain, direct sentences. No em dashes. No "X is Y, not Z" constructions.
