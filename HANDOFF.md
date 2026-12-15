# Okane handoff

## Income sources #88 (2026-12-15, Claude Opus 5.5)

Objective: implement #88. The user confirmed the team approved it with the
Panel unchanged. Worktree ../okane-income-sources, branch feat/income-sources
from origin/main 7ef98f9. The main checkout keeps Codex's uncommitted
style/neutral-interior work, untouched.

Done: api-service app income_sources (per-User initial catalog with marker,
CRUD, archive, month totals), optional Income.income_source (migration
incomes/0002 leaves existing Incomes without one), income_source_id on
Incomes, Movements and the public API, Movements filter (id or none, only
with type=income), erasure, openapi.json. Frontend /income-sources screens,
Income form source select, Movements `source` filter, menu entry after
Categorías, catalog loaded in CatalogGate. Docs mark #88 approved.

Checks: api-service 639 OK (check, makemigrations --check), webapp backend
148 OK, frontend npm run check 395 OK (lint clean, build 559 kB warning), e2e
typecheck OK, full e2e 387 passed, 3 skipped, 2 failed: password reset reads
`docker compose logs webapp`, unavailable from Windows against the isolated
stack (environmental). incomes.spec "list shows loading" flaked 1/8 locally
(400 ms window). Local stack: LabDocker project okane-income on
127.0.0.1:8195 (compose override and env in the session scratchpad); test
PostgreSQL container okane-income-sources-pg on 55432.

Next: CI on the PR, then the user decides on merge. Afterwards remove the
worktree, the okane-income stack and okane-income-sources-pg.

Updated: 2026-12-06, America/Panama. Assistant: Claude (Opus 5.5).

## License (2026-12-06)

- Objective: publish Okane as open source under AGPL-3.0 (user's choice), a
  prerequisite for applying to Anthropic's Claude for Open Source program.
- Branch `chore/add-agpl-license`: root `LICENSE` (GitHub's canonical AGPL-3.0
  text) and a "Licencia" section in the README. Needs team approval before merge.
- Next step: after merge, add a "Código fuente" link to the webapp footer
  pointing to the repository (AGPL section 13).

## Deployment (2026-11-29, email 2026-11-30)

- Objective: run the full system on Azure for Students and deploy `main` from GitHub Actions.
- Branch `ci/deploy-azure-vm`: `.github/workflows/deploy.yml`, `compose.prod.yaml`,
  `scripts/deploy-remote.sh`, `docs/deployment.md` and a README link.
- VM `okane-vm` (resource group `okane-rg`, North Central US) serves
  `https://okane.page`; the Azure name redirects there. See `docs/deployment.md`.
- The Deploy workflow stays off until a repository admin sets `DEPLOY_ENABLED`,
  `DEPLOY_HOST` and the `production` environment secrets `DEPLOY_SSH_KEY` and
  `DEPLOY_KNOWN_HOSTS`. Credential values live only in GitHub and on the VM.
- Password reset mail goes out through Resend SMTP from `no-reply@okane.page`;
  the domain is verified with DKIM, SPF and DMARC. The user tested the full
  reset flow in production on 2026-11-30. See "Email" in `docs/deployment.md`.
- Pending: a Twelve Data key and branch protection on `main`.

The sections below record the 2026-11-16 ticket run, now complete.

## Objective

Build the "Connected Panel" vertical slice as one linear stack of PRs, for the user to review the UI:
`#8 → #15 → #17 → #9 → #18`.
#18 needs both #9 and #15, so all five sit in one chain.
The user merges, bottom first.
Partners are not on any of these tickets (confirmed by the user 2026-11-16).

## How the run works

- The orchestrator runs on Opus.
  `ticket-worker` runs on Sonnet, passed as `model: "sonnet"` on each spawn because `.claude/agents/ticket-worker.md` still says `opus`.
  `ui-qa` runs on Sonnet.
- Each PR passes CI, `ui-qa`, the two-axis `mattpocock-skills:code-review` and the orchestrator's diff read before the next ticket stacks on it.
- The user's main concern is the UI; they trust the backend.
  The user dropped the #8 pause on 2026-11-16: run the whole stack through every gate, then stop once for the user's final UI review.
- Model split (user, 2026-11-16): Sonnet builds tickets, does UI rework, runs `ui-qa` and the standards review axis; Haiku takes mechanical fixes after a red gate, restacks and the spec review axis. Earlier trial idea: build #15 with `model: "haiku"` on the `ticket-worker` spawn. All gates stay the same.
  If #15 clears in 1-2 rounds, try Haiku on #9 too; #17 stays on Sonnet. If #15 goes red 3 times at the same gate, switch #15 to Sonnet and tell the user.
- Workers stop and report before editing `docs/contratos.md`, `docs/spec.md`, `docs/matrices.md` or adding an endpoint missing from `docs/matrices.md`.

## Decisions for #8 (user, 2026-11-16)

- Approved contract additions: `GET /api/expenses/{id}` and an additive `last_used_account_id` in the `GET /api/expenses` envelope, documented in `docs/matrices.md` and `docs/contratos.md` in the #8 PR.
- Expenses list: day-grouped feed (Hoy / Ayer / date), newest first, "Mostrar más", no filters or totals. #15 and later lists copy it.
- Quick-register keeps the demo Restante hint until #9 ("keep it until 9 and then implement it"). #9 must replace it with real Budgets.
- Fixed Categories are integer ids 1-8 in code (Vivienda=1 ... Otros=8); #20 seeds a table with the same ids.
- Edit or delete on an archived Account is allowed while the Account is unchanged; moving into an archived or investment Account is rejected.

## State

| Ticket | Base | Branch / PR | Status |
|---|---|---|---|
| #8 Gastos | `main` | `feat/8-expenses-fixed-categories`, PR #47 | CLEARED at `8d26934`, ready for the user to merge |
| #15 Ingresos | #8 | - | waits for #8 sign-off |
| #17 Pagos recurrentes | #15 | - | waits |
| #9 Presupuestos | #17 | - | waits |
| #18 Panel | #9 | - | waits |

`main` is at `c4adc37` (#5, #6, #7 merged).
No other PR is open.

## Follow-ups outside any ticket

- Focus ring on the Menú "Cerrar sesión" row has square corners inside the rounded card.
- A `webapp` gunicorn sync worker timed out on an idle connection during QA (`WORKER TIMEOUT`).
- `docs/team-review.md:36` still asks the team to confirm runtime versions and the service key; the user confirmed both on 2026-11-16.
- Stray remote branch `chore/autonomous-groundwork`; stale local branches `feat/5-session-auth`, `chore/ticket-skills`.
  Ask before deleting.
- Branch protection on `main` is not enabled and needs a repository admin.

## Run plan (user, 2026-11-16 evening)

Full app tonight, about 2.5 hours. Sonnet for builds and judgment work, Haiku for mechanical fixes, restacks and the spec review axis.
New gates: CI, Playwright QA (1440/390, console/overflow/axe, screenshots read by `screenshot-qa`), two-axis review and the orchestrator's read on every PR. Chrome `ui-qa` every 3 cleared PRs and on the last PR of a slice. Pipelining allowed.
One final UI review by the user at the end.

Dependency graph of open tickets:
- Budgets lane: #8 -> #17 -> #9 -> #20 -> #25; #18 needs #15 and #9.
- Investments lane: #11 -> #12; #13 needs #16 and #11; #10 and #23 need #13; #22 needs #13 and #12; #24 needs #23, #22 and #18.
- Late: #21 (#16 #15 #12 #8), #30 (#22 #16 #15 #12 #8), #31 (#14 #18 #30), #32 (#14 #30 #9), #19 last (#32 #31 #10 #13 #18).
- Multi-blocker tickets base on one blocker's branch and merge the others in.

## Speed rules (user, 2026-11-16)

Target 10-20 min per ticket: workers skip self-review; split backend and frontend workers per ticket; targeted tests only (CI runs full suites); Haiku for mirror tickets; Docker rebuild only on migrations or Docker changes; reports under 150 words. Chrome `ui-qa` once at run end, seeded and cheap.

## Contract decisions (user, 2026-11-16 evening)

- Ingresos follow the Gastos rules (archived-Account edits, 404 precedence), documented in #52.
- #17: additive read-only `recurring_payment_occurrence_id` on the Expense JSON so edit/delete screens warn (contratos.md 169-171).

- #16: additive `net_contribution` on GET /api/accounts approved; documented in the #16 PR.

- Blanket yes: any ticket may add a read-one `GET /api/<resource>/{id}` mirroring #8, documented in matrices.md and contratos.md in its own PR. Any other contract change still asks.
- #14: `DELETE /internal/users/me` on api-service, outside /api/, service-key auth, idempotent with a deleting lock (writes answer 409); webapp deletes the User only after a confirmed 204, else answers 502 and keeps the User. Documented in the #14 PR.

## Next step

DONE (2026-11-17): every implementation ticket is merged into main and closed; only the spec index #3 stays open.
- #47 was squash-merged; #48-#63 and #55 merged with conventional merge commits; #56, #57, #58, #60, #62, #64-#68 landed through #70, whose tree is identical to the CI-verified integrated branch.
- #56, #60, #65, #67 and #68 were closed (not merged) only because GitHub's native stack blocked retargeting; their commits are in main via #70.
- Merged feature branches deleted; worktrees under .claude/worktrees can be removed.
- Port 8000 serves the integrated app from worktree agent-a9c3d77fb4b426f96 (same tree as main), seeded; the main checkout's own stack is stopped with its volumes kept.

Open decisions for the user:
- `conventions` CI rejects some inner `wip:`/`merge:` commit subjects now in main's history (behind conventional merge commits).
- docs/spec.md:175, 181, 231, 246 still describe the fixed catalog and sample data.
- docs/contratos.md lists `description` as a common public-API field, but investment writes have none (400).
- Archived Categories are read-only (restoring needs a contract change).
- Real prices need TWELVE_DATA_API_KEY; compose defaults QUOTES_PROVIDER to sample.
