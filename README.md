# ORCIRA website

**Open Reference for Cyber Investigations and Reproducible Analysis**

Say **or-SEER-uh**. Spell it **O-R-C-I-R-A**. The middle letters **R-C-I** stand for **Reference for Cyber Investigations**.

ORCIRA was previously called TENSOR. The repositories now belong to [ORCIRA](https://github.com/ORCIRA). Published artifacts and technical identifiers retain their original names so integrations and citations keep working.

The public website and browser tools for ORCIRA let people and agents reuse investigative questions and add vendor and business layers.

**Current Core implementation: `0.1.0-draft.1`, a candidate binding for founding proposal `0.1.0`. It is not a ratified standard or a certification.** Existing dated graph releases retain their original meaning and version history.

[Hear the name and spelling](public/assets/audio/orcira.mp3) · [Watch the 50-second explainer](public/assets/motion/how-orcira-works.mp4)

Use `NameGuide.astro` for the spelling and pronunciation. The opt-in audio uses the Kokoro synthetic voice bf_emma. To rebuild the silent film on macOS with Swift and FFmpeg, run `bash scripts/explainer/render.sh`.

## What lives here

| Surface | Purpose |
| --- | --- |
| `/` | Select an investigation, vendor or business layer to see the corresponding question in a fictional cloud case |
| `/investigations/` | Search reference cases by topic or domain and download their bundles and definitions |
| `/standards/`, `/docs/`, `/governance/`, `/implement/` | Explain the proposal, implementation boundary and participation process |
| `/investigation-lab/` | Replay a reference case at a specific step, use the Core examples, or import and exchange private records |
| `/questions/` | Browse all 609 current questions, criteria, routes and citations |
| `/studio/`, `/graphs/`, `/schemas/` | Explore the same current dataset and compose vendor/organization layers |
| `/metrics/` | Inspect historical graph quality reports; these are not evidence of investigative effectiveness |

The [framework repository](https://github.com/ORCIRA/ORCIRA-Framework) owns the specifications, runtime, schemas, examples and releases. This repository owns their presentation and browser interfaces. Astro builds static HTML, React supplies interactive islands, and Cytoscape and Three.js render the current public graph.

The Core runtime validates representations and declared dependencies. It does not establish evidence truth, grant authority, execute actions or contact agents. Imported Lab bundles stay in browser memory and can be downloaded again; the Lab and Studio disable client telemetry. Validation reports retain `fail`, `indeterminate` and `notRun` distinctions. Using one implementation is not independent interoperability proof.

## Local setup and checks

Use **Node 24 LTS (the exact version is pinned in `.node-version`)**. The committed artifacts allow a normal build without a framework checkout or build-time network fetches.

```sh
npm ci
npm run dev
```

Open `http://localhost:4321/`. To check and build the production output:

```sh
npm audit
npm run validate
npm run preview
```

`validate` checks artifact provenance, enforces the existing release URL policy, checks types, runs tests, builds `dist/`, and inspects every generated page's CSP hashes and JSON-LD. The full dependency audit remains a separate required CI step. Development mode does not apply Astro's production CSP; use the built preview for browser validation.

Tests cover the browser integration and hosting behavior. The framework repository owns its larger Core conformance test suite. Passing these checks does not ratify the candidate or establish every founding-contract requirement.

Run `node scripts/check-lab-browser.mjs` against a built preview for the Lab. It checks the guided cases against all 36 recorded steps, opens the map on demand, follows evidence links, and exercises local import and recovery at five viewport sizes. Set `TENSOR_QA_BASE` to the preview origin, `PLAYWRIGHT_MODULE` to the Playwright module if needed and `TENSOR_LAB_OUTPUT` to an optional screenshot directory.

With the built preview running, `node scripts/check-home-browser.mjs` uses Playwright and Chromium to check motion controls, reduced motion, the handoff from the cloud case to the Lab, and search on desktop and mobile. Set `PLAYWRIGHT_MODULE` to the path of an external Playwright module if needed. The default preview URL is `http://127.0.0.1:4321`. Set `TENSOR_QA_BASE` to override it or `TENSOR_DESIGN_OUTPUT` to save screenshots.

## Updating Core artifacts

Edit the framework source first, then synchronize from its local checkout:

```sh
npm run sync:core -- --framework /absolute/path/to/ORCIRA-Framework-checkout
npm run check:core
npm run check:core -- --framework /absolute/path/to/ORCIRA-Framework-checkout
```

The offline check compares every generated file with its recorded SHA-256 and rejects missing or unrecorded files. The optional source check also compares the supplied framework checkout. Nothing is fetched or executed from that checkout.

| Generated path | Contents |
| --- | --- |
| `src/vendor/tensor-core/` | Four browser-safe reference-runtime modules |
| `public/core/0.1.0-draft.1/` | Candidate binding, coverage notes, schemas, example bundles and provenance |
| `public/founding/` | Founding charter, Core contract, governance, crosswalk and review proposal |
| `public/dataset/`, `public/review/current/` | One current inventory and its exact source review package |
| `public/examples/layers/` | Shared vendor/organization reference layers from the Framework source |
| `public/legacy/0.20260206e/` | Exact historical graph, retained only in archives |

`public/core/0.1.0-draft.1/provenance.json` records the full source commit, dirty status, source/destination paths, sizes and hashes. Local integration can record uncommitted or bootstrap sources explicitly; release preparation must resynchronize from the clean committed framework source with `sourceDirty: false` and `foundingSource: "framework-repository"`. A provenance inventory is not a signature or external endorsement. See [the sync contract](docs/core-sync.md) for details. Do not hand-edit generated copies.

## Hosting and deployment

The dedicated Cloudflare account is **ORCIRA**. It was renamed from TENSOR Standards Consortium on December 13, 2026. The [ORCIRA Pages project](https://orcira.pages.dev) is `orcira`. Its canonical address is [orcira.org](https://orcira.org/), with `www.orcira.org` attached to the same deployment. The original [TENSOR site](https://tensor-standards.pages.dev) is a redirect-only Pages project named `tensor-standards`. The [GitHub organization](https://github.com/ORCIRA) holds the versioned source.

The ORCIRA launch used a direct production upload to the `main` deployment branch after running `SITE_URL=https://orcira.org npm run validate`. Verify the selected account with `npx wrangler whoami` and the destination with `npx wrangler pages project list` before running `npx wrangler pages deploy dist --project-name orcira --branch main`. Check the Pages URL and the custom domain separately.

The workflows use the **`tensor-production` GitHub environment** and fail before deployment when its required configuration is missing. The Pages workflow publishes `main` to `orcira` with `https://orcira.org` as the canonical origin. The existing environment and secret names are retained for continuity.

| Environment setting | Type | Purpose |
| --- | --- | --- |
| `TENSOR_CLOUDFLARE_ACCOUNT_ID` | Variable | Dedicated account identifier |
| `TENSOR_CLOUDFLARE_PROJECT_NAME` | Variable | Actual Pages project name in that account; required for Pages deployment |
| `TENSOR_SITE_URL` | Variable | Verified HTTPS canonical origin; supplied to the build as `SITE_URL` |
| `TENSOR_CLOUDFLARE_API_TOKEN` | Secret | Account-owned Pages Write token restricted to the dedicated account |
| `TENSOR_CLOUDFLARE_WORKER_API_TOKEN` | Optional secret | Separate Worker credential; unprovisioned unless the optional Worker is adopted |

There is no inherited account ID, project-name fallback, generic deployment secret, or local OAuth fallback in the production workflows. `wrangler.toml` contains the dedicated project name required by Wrangler and the static build output; the workflow still requires an explicit account/project/token. No token belongs in source control.

- `ci.yml`: audits and validates pull requests, `main`, and `codex/*` branches; no deployment.
- `cloudflare-pages.yml`: repeats all checks and deploys `main` to the configured dedicated Pages project. Manual dispatch is restricted to `main`.
- `cloudflare-worker.yml`: optionally repeats all checks and manually deploys the Worker from `main` into the same dedicated account boundary using its separate credential. It remains unprovisioned; the Pages token cannot deploy Workers.

Both the old address and the earlier [TENSOR preview host](https://tensor-website.pages.dev/) issue a permanent redirect to the same path on ORCIRA.org and preserve query strings. To restore the redirect after verifying the account, run `npx wrangler pages deploy ops/tensor-redirect --project-name tensor-standards --branch main`. The earlier `tensor-website` project lives in a different account and serves the same redirect files. Keep the full site on `orcira`. See the [infrastructure handoff](docs/infrastructure-handoff.md).

For a local provider-style preview, without publishing:

```sh
npx --yes wrangler@4.173.1 pages dev dist --port 8788
```

The HTML contains Astro-generated script/style hashes. `_headers` adds frame-embedding and transport controls without a second script policy that would block hydration. Inline style attributes support React/Cytoscape dimensions; inline JavaScript and `unsafe-eval` remain disallowed. The service worker never caches API requests or mutable current-dataset downloads. Current artifacts require network revalidation and never fall back to stale copies. Reading pages retain an offline fallback; cached content is not proof of the latest release.

See [the hosting decision](docs/hosting-decision.md) for the platform rationale and security contract. A successful build or preview does not establish production deployment, independent ownership, or custom-domain readiness.

## Optional legacy Worker API

`worker/index.mjs` can serve the static assets plus these existing endpoints:

- `/api/health`, `/api/version`, `/api/releases`
- `/api/graph`, `/api/schema`, `/api/diff`
- `/api/metrics/latest`, `/api/metrics/history`, `/api/metrics/report`
- `/api/telemetry` (POST; separate from the Core data contract)

Pages deployment does not deploy this Worker. The candidate Lab does not require it. Legacy release/metrics readers can use their existing public-repository fallbacks when an API is unavailable.

For an explicitly configured API, build with `PUBLIC_TENSOR_API_ORIGIN` or `PUBLIC_TENSOR_USE_SAME_ORIGIN_API=true`. Any additional origin also needs a reviewed CSP `connect-src` entry. `TELEMETRY_ALLOWED_ORIGINS` controls the Worker POST origin allowlist (default same-origin); `RELEASE_ALLOWED_HOSTS` and `PUBLIC_RELEASE_ALLOWED_HOSTS` configure release host allowlists. Host allowlisting does not remove existing HTTPS, path-prefix, traversal or size checks. Do not enable the telemetry endpoint for imported investigation contents.

The optional Worker deployment configuration is `worker.wrangler.toml`. Its existence and historical deployment do not prove that its current public route works; verify the intended account, route and environment before using the manual workflow.

## Institutional technical review

`/review/` serves the same current public dataset as the Atlas, question catalog, Studio and Lab reference cases. `public/dataset/current.json` pins the graph, evidence criteria, profiles, schemas and records; `public/review/current/` packages those exact inputs with a committed source archive, verifier, walkthrough and finding form. CI rejects mismatched inventories. Historical graph releases and the earlier `2026-10-11.1` review remain under `/archives/`, with original bytes and citation URLs intact. No invitations are sent by building or deploying this site.

Downloaded Markdown retains its exact source bytes. The build resolves repository-relative document links to hosted copies or the pinned GitHub source through generated Cloudflare redirects. `check:links` validates HTML and Markdown targets, fragments, redirects and page reachability.

### Investigation display labels

`src/lib/displayLabels.mjs` owns human-facing labels for graph, case and Lab views. Use question prompts, explicit titles and subject properties for navigation; keep canonical IDs as keys, references, search terms and export values. Compact labels may shorten text but cannot supply new findings.

Editable examples provide optional `QuestionInstance.metadata.subjectLabels` keyed by the exact bound subject URI, plus question `metadata.title` for compact graph labels. These are presentation hints, not evidence or identity authority. Missing names remain explicit; never infer a name from an opaque URI suffix. Exact identities and original JSON remain available in technical details, and imported bundles must round-trip unchanged.
