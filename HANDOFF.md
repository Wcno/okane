# Okane handoff

## Investment catalog #103 · 2026-12-16 · Codex

Branch feat/investment-catalog from origin/main 6450ccb. Release scope covers docs, migrations, catalog, private manual assets, daily series, historical income and expenses, portfolio UI, projection and preference fixes plus tests. User authorized commit, PR, merge after green CI and production deployment. Keep personal market credentials local.
Checks passed with 679 API, 148 web backend, 417 frontend tests and a real market run covering NVDA, GOOG, BTC/USD and ETH/USD. Private QA at localhost port 8197 uses ignored .env credential and periodic worker. Offline QA at port 8196. Eight form and projection browser checks passed. All 22 selected desktop and mobile checks passed after the disclosure fix, including both complete user journeys and every previous failure. E2E types and git diff --check passed. No key matches in working changes. Full Playwright suite was not rerun.
Final QA logs under e2e/qa-screenshots/financial-integrity include full103, fc4, forms105, real105 and verify105. Next open the PR for #103, monitor CI, merge on success and verify Deploy and public health checks. Before shared production activation check display rights, back up both databases, review remap_sample_assets dry run and only then apply. Do not store credentials here.

## Financial integrity and full QA (2026-12-16, Codex)

Objective: verify all 63 use cases, net savings, accurate market quotes and
valuation. Branch fix/financial-integrity from origin/main caae933 (confirmed
with ls-remote after resuming). Followed spec then #99, native blockers #18,
#23, #24, #30 closed. Preserved original local main, unrelated worktrees,
branches and handoff below. No PR, deployment or personal market key.

Uncommitted work: HANDOFF.md, README.md, .env.example, compose.yaml,
docs/{spec,contratos,matrices,plan-de-trabajo,deployment,use-case-verification}.md,
ADR 0006, api-service/{accounts,config,dashboard,erasure,investments,net_worth}
including migrations 0005 and 0006, e2e/tests/{dashboard,investments,net-worth,
projection,password,use-cases,filter-integrity,session-isolation} and
webapp/frontend/{src,vite.config.ts}. All Claude Opus 5.5 high tasks finished.

Panel now shows signed monthly income, expenses and net savings with links,
broker cash and positions separately. Values agree per account and asset
including fractions. Verified USD daily closes use an atomic shared quota,
session cutoffs and deduplication. Sample and legacy unverified prices do not
count. Confirmed AAPL XNGS and BTC/USD Binance on the public trial during
the open US session, both dated 2026-12-15. Monthly history replays ledger
statements once. Claude measured 34 instead of 1731 queries over 8 years
with three accounts, 19 net_worth tests green. One earlier unexplained error
in a combined test run did not recur in four repeats or the full API suite.
Fixed mixed pages, stale months, saved filters and private session notices
including Back/Forward. Split frontend bundles with a retry screen.

LabDocker isolated QA: okane-integrity :8196 production build offline,
okane-market-trial :8197 public trial. Vite :5197 points to :8196. WSL docker
wait keeps lab running. Ignored logs and launch helpers in
e2e/qa-screenshots/financial-integrity/. Smoke 10 passed, negative-control
probes now agree on the split holding at 1.02 with no fabricated close.
Django API 676 and webapp 148 passed, migrations clean. Frontend check 412
passed and E2E typecheck passed. Playwright production run suite-integrated
passed 439/442 with 3 intended device skips. Trial rebuilt and inspected
again. AAPL and BTC/USD cache reused, all balances and 12 layouts verified.

Additional session audit reproduced cross-user catalog replacement on late
initial loads and late post-save responses in 4/4 desktop and mobile checks.
SessionData now cancels old data requests and guards navigation and catalogs.
Updated src/{components/CatalogGate.tsx,lib/http.ts,lib/notice.ts,state} and
e2e/tests/session-isolation.spec.ts. Production build :8196 passed 8/8 repeats,
frontend check 412 passed. Updated the evidence map with new coverage.

Resumed 2026-12-16 by Claude Opus 5.5 after Codex hit its usage limit.
Incident 12:04: an outside process (not this session; Codex apps were open)
ran `git stash` ("stand"), checked out local main and merged origin/main
into it (local main is now merge 612cc37, not pushed; left as is). The work
was restored intact with `git stash apply` on fix/financial-integrity; the
stash is kept and also pinned at refs/backup/financial-integrity-wip-2026-12-16
until the work is committed. Do not drop either before that.
Independent Claude review of the full diff: no serious defects. Applied its
privacy nit: after an expiry, /login keeps the previous User id with `from`
(AuthProvider.lastUserId, redirect.ts ReturnState) and another User lands
on the Panel; same User still returns. Unit test and two E2E updated/added
in session-isolation.spec.ts. Frontend typecheck, lint, 414 tests passed.

Spec (docs/spec.md line ~205) and #99 criteria now state that rule.
Final build :8196 (WSL VM restarts when no wsl.exe is attached; keep a
`wsl.exe -d LabDocker -- sleep 7000` running during suites): smoke 10/10,
Django API 676 and webapp 148 OK with no pending migrations, frontend 414
OK, Playwright 445 passed, 3 intended device skips, 0 failed (18.3 min).
Results recorded in docs/use-case-verification.md and comment on #99.

Next: with the user's go-ahead, commit on fix/financial-integrity (user's
identity, no AI trailers), push, open the PR closing #99, watch CI, then
drop stash@{0} and the backup ref.

## Income sources #88 merged (2026-12-15, Claude Opus 5.5)

DONE. The user confirmed the team approved #88 with the Panel unchanged.
Squash-merged PR #97 as caae933 on origin/main after all CI checks passed;
#88 closed and labeled ready-for-agent. It merged cleanly on top of #96 and
#98 (navigation.ts and movements.spec.ts keep both changes). Main CI
49630729839 on caae933 passed and Deploy runs 49634191149 and 49639624102
both succeeded (all containers healthy; migrations run in the api-service
entrypoint). https://okane.page serves a bundle containing «Fuentes de
ingreso». Removed the
okane-income-sources worktree, the local and remote feat/income-sources
branch, the LabDocker okane-income stack and okane-income-sources-pg. This
checkout's HANDOFF.md edit belongs to the Codex entry below; nothing else of
mine is uncommitted. No blockers. Next: none for #88; optionally sign in
on okane.page and try the Fuentes de ingreso screen with real data.

## Neutral interior deployment (2026-12-15, Codex)

Objective: deploy the charcoal and ivory UI with selective icon accents and financial sign colors to https://okane.page. Preserved local main and other worktrees. Only HANDOFF.md remains uncommitted. Merged #96 as 1a0f2c9. Frontend checks passed (380 tests, lint, types, build with 547 kB warning), E2E typecheck and 62 focused browser tests passed. 60 captures across 12 sections, no horizontal overflow. Mobile login matched the previous version in both themes. No backend, calculation or data changes.

Main CI 49620418413 passed on 1a0f2c9. Deploy 49624075784 failed during unauthenticated fetch from the private repository before any restart. On fix/private-deploy-fetch, fixed scripts/deploy-remote.sh and updated docs/deployment.md to use the existing job token for one GitHub HTTPS fetch. No new permissions or secrets. Verified Bash syntax, URL scope, authenticated checkout and unchanged Git config with a disposable repository. Squash-merged https://github.com/Wcno/okane/pull/98 after CI 49625021200 cleared on 70a72c4. Verified origin/main da42b7b matches the tested files exactly.

DONE. Main CI 49629546571 passed (383 browser tests passed, 3 skipped). Deploy 49634191149 successfully fetched the private repository and deployed the webapp and API images tagged da42b7bb61d5e3fe235182b51d9d84444ac5dfab. Public /health and /api/health both reported service and database OK. Verified /login and /dashboard serve the exact filenames from production build 152863212761 (index-JXn4vCeQ.js and index-Dlf4GG24.css). JavaScript matched the local SHA-256. The only CSS difference was a rounding change from -.025294 to -.0252939 in the light wallet icon background. Sidebar and neutral theme colors verified. No outstanding steps for the neutral release.

Separately, origin/main advanced to caae933 (#97) on top of da42b7b. The deployment script and palette remain intact there. Its own CI 49630729839 was in progress at the time of verification. Preserve the separate income sources handoff.

## Visual refresh deployment (2026-12-15, Codex)

Objective: deploy the refreshed UI to https://okane.page, keeping charcoal dark auth screens, a monochrome bay, slate fields and ivory buttons per the user's reference. Light mode and the signed-in sections retain the new palette. Merged #91 (7c7d38f) and #94 (06624f6). Main CI 49583654139 failed twice because the recovery test filled the previous form before the login screen appeared. Fixed the test and applied the requested dark auth styling in #95. Local frontend checks passed (380 tests, types, lint, build with 547 kB warning), E2E typecheck and ten focused recovery repeats passed. Reviewed 12 desktop/mobile captures across both themes in ignored e2e/qa-screenshots/entry-*.png.

Squash-merged #95 after CI 49592144473 cleared on d89a2c3. Verified origin/main 7ef98f9 has exactly the same files. Local branch test/wait-for-login-after-recovery, only HANDOFF.md uncommitted. Preserved local main with its unrelated README commit and other worktree.

DONE. Main CI 49595163423 passed on 7ef98f9 (383 browser tests passed, 3 skipped, recovery passed on desktop and mobile). Deploy 49597299246 completed successfully. Public https://okane.page/health and /api/health both reported service and database OK. The live /login assets index-IulrCfF3.css and index-D6G22giB.js matched the local production build byte for byte by SHA-256, including the requested dark auth palette and the new sidebar. No release blockers or pending steps. This supersedes earlier local-only status and access PR notes below.

## Visual refresh (2026-12-15, Codex)

Objective: add color and improve usability across every app section. Completed locally on feat/visual-refresh from verified origin/main 0aa4bfe, including Crypto and Category icons. Local main retains its unpublished README commit ff34cc6. Carried the existing uncommitted access/onboarding work forward and kept other branches. No commits, PRs, deployment, backend or calculation changes for this refresh.

Uncommitted: DESIGN.md, .impeccable/design.json and its dashboard surface, HANDOFF.md, e2e/tests/{app-shell,movements}.spec.ts and webapp/frontend (theme, favicon, navigation, shared controls, statuses, dashboard, BudgetRow.tsx, forms and section layouts). Prior access work includes e2e/tests/{auth,dashboard,password}.spec.ts, PasswordField.tsx, panama-bay.webp and related frontend edits. Check git status before staging, especially if #91 merges.

Checks on this branch: npm run check passed (380 tests, lint, types, build with Vite's 547 kB chunk warning), E2E typecheck and git diff --check passed. Final focused Chromium run passed 43 cases, 1 desktop-only case skipped on mobile, 0 failures. Light/dark visual checks at 320, 390 and 1440px included 30 integrated captures following 85 on the earlier base. Logs and combined-*.png under ignored e2e/qa-screenshots/. No horizontal overflow in the captures.

Local demo: http://127.0.0.1:5193/register (Vite session 89550) with isolated LabDocker Compose project okane-visual-qa-1215 via e2e/qa-screenshots/visual.compose.yaml, :8193, migration 0004, price refresher disabled as in CI. Use test data only. Seed reference e2e/qa-screenshots/.visual-user.json is ignored. Kept this preview because the existing :5181/:8000 stack uses migration 0003 and shared quotes that change historical test figures. Stopped the extra :4197 preview. No blockers. Next: user review of the local UI.

## Cryptocurrency section (2026-12-15, Claude Opus 5.5)

DONE. At the user's request, squash-merged PR #92 as 35a44bf on origin/main
after all six checks passed on head 9945797; issue #89 closed. Adds
/investments/crypto (Criptomonedas, under Patrimonio): a frontend-only filter of
GET /api/investments/positions on asset_type "Digital Currency", plus story 80
and an N3 case. Counts are 80 stories / 63 cases / 27 tickets after #90 took
stories 77-79. Removed the ../okane-crypto worktree, its stray :4180 preview
process and the local and remote feat/crypto-section branches. Local main
(ff34cc6, with Codex's uncommitted work) is still behind origin/main and was
not touched apart from this file. No next step.

## Category icons (2026-12-15, Claude Opus 5.5)

At the user's request, squash-merged PR #93 as 0aa4bfe on origin/main
(verified). It adds Category.icon (50 slugs in api-service categories/icons.py
and frontend categories/icons.ts, kept in sync by a test), an icon picker on
Create/Edit, 16 initial Categories and migration 0004, which gives the 8 new
ones to existing Users. All 6 PR checks passed on 6f75a3d. Before merging,
the PR was combined locally with #92 (one commit ahead): typecheck and 380
frontend tests passed. Post-merge CI for 0aa4bfe was running; Deploy follows
it. Removed worktree ../okane-category-icons, its :8010 stack and local
branch. Remote branch feat/category-icons still exists. Next: confirm CI and
Deploy for 0aa4bfe.

## Access PR (2026-12-15, Codex)

Objective: publish and merge only the access and first-use UI. Created
feat/access-onboarding from origin/main e0edfdb in a temporary worktree,
committed 16 UI and E2E files as 90d76f4 using the configured Git identity,
pushed and opened https://github.com/Wcno/okane/pull/91. CI 49468207436
caught a text collision in both dashboard isolation tests. Commit abde6c3
targets the named card and also checks that the other user's amount is
hidden. Mirrored that test fix in the main checkout. The unrelated visual
refresh, #90 docs and the unpublished README commit are not in this PR.
Built the isolated PR worktree and reran both dashboard isolation tests
using the local stack. Desktop and mobile passed. On CI run 49469949395,
frontend, api-service, webapp and conventions passed. Compose is running.
Next: verify CI, squash-merge the reviewed head and confirm origin/main.
Keep concurrent edits to HANDOFF.md and the frontend in place.

## Local preview (2026-12-15, Codex)

User requested a live preview of the access changes. Local main at ff34cc6
is one ahead and seven behind origin/main. Started Vite at
http://127.0.0.1:5181/login (session 55181) against the existing LabDocker
stack on 8000, with a WSL Compose wait on webapp (session 35237).
Login, session and API health returned HTTP 200. The browser pane was
unavailable and automatic review blocked opening a desktop window, so use
the local link. No app edits for this request. HANDOFF.md and the UI,
tests and #88 documentation listed below remain uncommitted. Next: keep
the preview running for the user's review.

## Income sources spec (2026-12-14, Claude Opus 5.5)

At the user's request, filed #88 "Fuentes de ingreso" (labels enhancement,
needs-team-review). The user chose a per-user catalog of income sources over
a new Account type. Then updated the docs on local main, uncommitted:
docs/spec.md (stories 77–79, rules, /income-sources section, movements filter,
public API field, counts 79 stories and 62 use cases), GLOSSARY.md,
docs/code-language.md (IncomeSource), docs/contratos.md (new section, movements
and public API fields, test example), docs/matrices.md (4 N3 cases, endpoints,
income_sources table), docs/plan-de-trabajo.md (row 26 and extension note)
and docs/team-review.md (open decision). Decision: the source is optional
(«Sin fuente»); existing incomes stay without one; the Panel is unchanged.
Rewrote the #88 body to match. Committed the seven docs as ef7b6ae on branch
docs/income-sources and opened PR #90. After all six checks passed, the user
had it squash-merged as eed493f (2026-12-15), verified on origin/main. Restored
those seven files in this checkout to HEAD, since origin/main already has the
same content. #88 stays open with needs-team-review.
Conflict: PR #92 (crypto, feat/crypto-section) now conflicts with main. It also
claimed story 77 and counts 77/59, which are now 77-79 and 79/62. It should
rebase onto main and renumber to story 80, 63 use cases and ticket 27. The
category-icons worktree edits the same docs. Not touched; awaiting the user.

## Dependabot merges (2026-12-14, Claude Opus 5.5)

At the user's request, reviewed and squash-merged the only two open PRs:
#87 (Django 5.2.20 with security fixes, psycopg 3.3.10, both backends) as
dbcf642 and #85 (actions/setup-node v7.2.0, pinned SHA 8fccf15) as e0edfdb.
Both were mergeable, not behind main, and passed all five executed checks.
Verified both on origin/main. No open PRs remain. Local main is now one
ahead and seven behind origin/main. The access work below stays uncommitted
and untouched.

## Access and first steps (2026-12-14, Codex)

Objective: improve access and first use on mobile and desktop. Local main at
ff34cc6 is one ahead and seven behind origin/main (e0edfdb). Retained the
unpublished README commit and concurrent notes about Dependabot and #88.
Uncommitted: HANDOFF.md, e2e/tests/{auth,dashboard,password}.spec.ts and
webapp/frontend/src/{components/{AppShell,AuthLayout,CredentialsForm,
PasswordField,TextField},pages/{AccountCreate,Dashboard,ForgotPassword,
Login,Register,ResetPassword}}.tsx plus index.css and panama-bay.webp in src/.
The access frame, password visibility, inline error clearing and first Account
flow are implemented. Starting from the empty Panel suggests Gastos, returns
there on cancel or save and announces the created Account. Other entry points
still use Cuentas. No backend, data contract, deployment or ticket changes.
The mobile bar leaves room for keyboard focus. Visual review passed at
320, 390, 850, 1440 and 1600px, including light and dark phone and desktop
captures. Checked the frontend with Node 26 (370 tests, typecheck, lint
and build passed, with warnings for the sidebar effect and JS chunk size).
E2E typecheck and scoped git diff --check passed. Playwright on Chromium
passed 72 distinct desktop/mobile cases across runs (56 auth/password,
2 recovery links, 8 accounts/first-use, then 16 final checks with 10 repeats).
The reset-link tests used Docker through WSL locally, with the temporary
test helper edit reverted. Screenshots and the built-in ImageGen prompt for
the bay illustration are in e2e/qa-screenshots/ (ignored, panama-bay.md).
No blockers or remaining implementation steps. Next: review the local UI
diff separately from concurrent changes to GLOSSARY.md and docs/ for #88.


## Merge completion (2026-11-30, Codex)

At the user's request, squash-merged #81 (HTTPX) as e077c31 and #82 (public
deployment hostname) as 1a537ea. All five executed PR checks passed on each
head. Verified both commits on origin/main after fetching. Post-merge CI for
1a537ea is pending in run 46356968131. Production deployment is enabled and
the configured public host is okane.page. Both HTTPS health endpoints passed
before the merges. Local main still contains the unpublished README commit
ff34cc6. It is one ahead and two behind origin/main, with only this file
modified. No merge blockers or remaining actions for either PR.

## README scope (2026-11-29, Codex)

On main at c42c1a0, removed the assistant workflow section from the local README.
AGENTS.md, CLAUDE.md and the ticket-loop runbook already document that workflow.
Verified that the README diff removes only the 18 lines of that section and passes
git diff --check. Committed README.md on main as ff34cc6 using the configured
Git identity. Verified the commit contains only README.md. Only this handoff has
local edits. The requested local commit is complete.

On the same revision, inspected the Compose price refresher, its provider and
the price storage logic to explain the app's background job. The local .env
uses the default sample provider. No application changes were needed.

The repository bot is Dependabot. Verified its weekly schedules and version
constraints in .github/dependabot.yml and its open HTTPX update in PR #81.
This was an explanation only. No repository settings changed.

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
