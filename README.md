# ShowPony

A guest list / event RSVP app, built on [Kumiko](https://kumiko.rocks). Make an
event, share one link, and guests RSVP — no account, nothing to install.

It's a **reference sample**: a small, real, multi-tenant app that doubles as a
step-by-step tutorial. One host creates an event; anonymous guests RSVP on a
public page; the host watches the guest list fill up.

![The public event page a guest sees](docs/screenshots/public-event/en/default-light/desktop.png)

## Links

- 📖 **Tutorial** — [docs.kumiko.rocks/en/show-pony](https://docs.kumiko.rocks/en/show-pony/) — the whole build, chapter by chapter, with the real source embedded.
- 🎬 **Video**: [ShowPony from scratch](https://nbg1.your-objectstorage.com/kumiko-media/videos/show-pony-from-scratch/en.mp4) (4 min, English, [subtitles](https://nbg1.your-objectstorage.com/kumiko-media/videos/show-pony-from-scratch/en.vtt)), the same build from data model to plans.
- 🚀 **Live demo** — [show-pony.kumiko.rocks](https://show-pony.kumiko.rocks) (read-only; login credentials on the sign-in screen)
- 🧩 **Kumiko** — [kumiko.rocks](https://kumiko.rocks) · [docs](https://docs.kumiko.rocks)

## Quickstart

You need [Bun](https://bun.sh) and Docker.

```bash
git clone https://github.com/CosmicDriftGameStudio/show-pony
cd show-pony
cp .env.example .env
docker compose up -d      # Postgres, Redis, Meilisearch (port 17700)
bun install
bun dev
```

Then:

1. Open `http://show-pony.localhost:4180` and log in as `admin@show-pony.local` / `changeme`.
2. Create an event with a slug like `rooftop-launch`.
3. Open `http://demo.show-pony.localhost:4180/e/rooftop-launch` — the page your guests get. RSVP.
4. Back in the dashboard, the guest list has a new row.

`*.localhost` resolves to `127.0.0.1` automatically — no hosts-file edits.

Passkeys need the page origin to be `http://localhost:4180`: start with `BASE_DOMAIN=localhost bun dev` and open that address (guest pages then live on `<key>.localhost:4180`). Under `show-pony.localhost` the app boots, but passkey sign-in and registration fail in the browser.

## What it shows

The whole app turns on one idea: **the host is decided by the subdomain a
request arrives on, never by anything the guest sends.** A guest on
`acme.show-pony.…` writes into Acme's guest list and cannot reach anyone
else's — which is what makes a shared, anonymous app safe.

The [tutorial](https://docs.kumiko.rocks/en/show-pony/) walks the whole thing:
the data model, the anonymous multi-tenant write, the schema-driven host
dashboard, the public page, an `.ics` "add to calendar" link, and a
confirmation mail.

## Project layout

| Path | What's there |
|---|---|
| `src/features/show-pony/` | the `showpony` feature — entities, handlers, screens, billing plans, i18n |
| `src/tenant-routing.ts` | subdomain → tenant lookup for managed-pages branding (the request tenant comes from the `host-routing` feature) |
| `src/public/` | the guest-facing event page (React) |
| `src/run-config.ts` | the mounted feature list shared by dev server and prod boot |
| `bin/env-schema.ts` | every env var the prod boot reads; `.env.example` is the local copy |
| `bin/server.ts` | dev-server wiring (two bundles, host dispatch); `bin/main.ts` is the prod boot |
| `e2e/screenshots/` | the Playwright runner that generates the doc images |

## Demo ops (learning sample)

Show Pony is a **throwaway demo + tutorial** — not a long-lived tenant database.
Treat prod demo data like a resettable fixture, not something to repair with
migration chains.

- **One demo-content seed** — `seeds/2026-06-28-demo-event-rsvps.ts`. When copy or
  guests change, edit that file and **reset the demo DB** (wipe Postgres or delete
  the seed’s row in `kumiko_es_operations`). Do **not** stack dated repair seeds.
- **Boot seeds must never throw** — `seedsDir: "./seeds"` in `bin/main.ts` runs on
  every prod pod start. A failing seed = crash loop / 503. See
  `src/__tests__/seed-boot-safety.test.ts`.
- **`bun dev` ≠ prod boot** — local dev (`bin/server.ts`) skips `seedsDir`; demo
  events are not seeded on localhost unless you create them in the UI or run the
  prod bootstrap. Before shipping seed changes, run `bin/main.ts` against Docker
  Postgres or read the pod init logs.
- **Deploy stuck? Fix the seed locally** — never patch k8s rollout strategy or
  scale tricks to paper over a boot failure.

Inline boot seeds (accounts, legal) live in `bin/prod-options.ts` / `bin/server.ts` via
the `seeds` option and `legalContentSeed` — idempotent, no dated files.

**PII:** the demo boots with `kmsMode: { plaintextReason }`, so guest data is stored in
plaintext. After the first deploy with a real KMS, run `bun kumiko ops backfill-pii` once.

**Billing (optional):** mount Stripe test keys to try checkout locally:

```bash
export STRIPE_API_KEY=sk_test_…
export STRIPE_WEBHOOK_SECRET=whsec_…
export STRIPE_PRICE_STARTER=price_…
export STRIPE_PRICE_PRO=price_…
```

Sysadmin → **Platform** → Stripe settings → flip **billing live** when keys are set.
Prod demo stays read-only; tier + usage still show on **Plan & billing**.

## Scripts

| Command | What it does |
|---|---|
| `bun dev` | run the app locally (needs `docker compose up -d`) |
| `bun start` | prod boot (`bin/main.ts`); `KUMIKO_DRY_RUN_ENV=boot` prints the env table and exits |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run lint` | Biome |
| `bun run check` | Kumiko guards, schema drift and upgrade-state checks |
| `bun run test` | unit tests |
| `bun run test:integration` | integration tests (needs `docker compose up -d`) |
| `bun run e2e` | Playwright end-to-end flows |
| `bun run screenshots` | regenerate the tutorial screenshots |
| `bun run loops:check` | verify that `ffmpeg` is available |
| `bun run loops` | regenerate the tutorial GIFs (writes to `LOOP_DIR`) |

Loop output is intentionally not committed in this repository. To refresh the
public tutorial assets, write directly into the docs checkout:

```bash
LOOP_DIR=../kumiko-platform/apps/docs/public/loops/show-pony bun run loops
```

## License

MIT — see [LICENSE](LICENSE).






