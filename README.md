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

Passkeys work on `show-pony.localhost:4180` as well: browsers treat `*.localhost` as a secure context.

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
| `apps/mobile/` | the native iPhone and Android app, see [Mobile app](#mobile-app) |
| `src/theme-colors.ts` | the brand colors, read by the web theme and by the mobile app |
| `e2e/screenshots/` | the Playwright runner that generates the doc images |

## Mobile app

![The ShowPony app: menu and date picker on iPhone, guest list and date picker on Android](docs/mobile-app.png)

`apps/mobile` is a native iPhone and Android app for the same server. It is a small Expo project on top of the published Kumiko packages (pinned in `apps/mobile/package.json`, no workspace links; a `next` version there is a prerelease on npm and installs like any other). Events and guests are not rebuilt there: the app reads the schema from your server and draws the screens natively.

Prerequisites: [Bun](https://bun.sh), Docker and Node 22.18 or newer (the build reads a TypeScript file), plus one of these:

- **iPhone:** Xcode with a simulator, and CocoaPods. A real iPhone also needs a signing team, which you pick once in Xcode.
- **Android:** Android Studio with its SDK (`ANDROID_HOME` set), JDK 17, and a running emulator or a phone with USB debugging.

Expo Go is not enough. The app uses native modules (menus, split view, secure storage, haptics) that Expo Go does not ship, so it has to be built once as a development build. The first build takes several minutes, later starts take seconds.

Follow the [Quickstart](#quickstart) until `bun dev` runs, then check from a second terminal that the server answers:

```bash
curl -i http://127.0.0.1:4180/api/schema    # 401 missing_token: up, but the schema needs a sign-in
```

Then build and start the app:

```bash
cd apps/mobile && bun install
export EXPO_PUBLIC_KUMIKO_SERVER=http://127.0.0.1:4180              # the API the app talks to
export EXPO_PUBLIC_KUMIKO_WEB_URL=http://show-pony.localhost:4180   # pages the app opens in the browser
bunx expo run:ios                                                   # iPhone simulator
adb reverse tcp:4180 tcp:4180 && bunx expo run:android              # Android emulator or phone on USB
```

There are two addresses because the server tells its websites apart by host name: the API answers on every address, the web app only on `show-pony.localhost`. `adb reverse` makes port 4180 of the Android device lead to your computer. An iPhone on the same Wi-Fi uses your computer's LAN address as `EXPO_PUBLIC_KUMIKO_SERVER` (for example `http://192.168.1.20:4180`); links to the web app do not work there. We run this example in the simulator and the emulator, so start with those. If the server address is missing, the app says so on its first screen.

The app starts without a sign-in, for guests: paste `http://demo.show-pony.localhost:4180/e/rooftop-launch` and you see the invitation and can reply. The link decides the tenant, as in the browser.

To host, tap **Sign in** and use `admin@show-pony.local` / `changeme`. You see the host workspace: the event list, the event form and the guest list, drawn from the schema. To check a guest in at the door, swipe the row on an iPhone or open its ⋮ menu on Android; an event's menu shares its invitation link and opens its guests. The account decides the tenant, not the address the app talks to: this one opens the `demo` tenant. The free plan holds one event: with a second one the app shows the server's limit message, like the web app does.

`bun run typecheck`, `bun run test` and `bun run bundle` (a Metro bundle for both platforms, no native build) in `apps/mobile` are what CI runs.

### What is ours, what comes from Kumiko

| File | Purpose |
|---|---|
| `apps/mobile/App.tsx` | the one place that mounts `<KumikoNativeRoot …>`: server address, name, colors, translations, our own screens |
| `apps/mobile/src/config.ts` | server address from `EXPO_PUBLIC_KUMIKO_SERVER`, app name, theme |
| `src/theme-colors.ts` (repo root) | the brand colors, shared with the web theme |
| `apps/mobile/src/invite/` | what people see without an account: the start page, the invitation and the reply form (`signedOutHome`) |
| `apps/mobile/src/invite-link-screen.tsx` | an event's invitation link with the phone's share menu |
| `apps/mobile/src/mail-template-screen.tsx` | the read-only mail preview |
| `apps/mobile/src/mail-text.ts` | turns the template HTML into plain text for that screen (with a unit test) |
| `apps/mobile/device-controls.ts` | the phone features the app uses: platform controls, clipboard, secure token storage |
| `apps/mobile/src/symbol.tsx` | system icons (SF Symbols on iPhone, Material icons on Android) |
| `apps/mobile/app.json`, `assets/`, `plugins/`, `patches/`, `metro.config.js` | Expo setup copied from the Kumiko `native-shell` template |

Everything else comes from `@cosmicdrift/kumiko-renderer`: sign-in, navigation, lists, forms, dialogs and the toolbar.

### Pages without an account

Everything a signed-in host sees comes from the schema. A guest has no session and gets no schema, so the app draws the invitation itself: `signedOutHome` in `App.tsx` takes any component and shows it until someone signs in. `src/invite/` is that component, with its own small navigation. It asks the server through the same two anonymous handlers as the web page (`showpony:query:event:by-slug` and `showpony:write:rsvp:submit`).

The server finds the tenant by its subdomain, so these calls go to the address in the invitation link. `invite-link.ts` accepts only links below your own web address; a guest's name and email can't be sent to a foreign server.

A tapped link in a messenger opens the browser, not the app. Opening the app directly needs universal links (iPhone) and app links (Android), which are tied to your own domain and signing keys, so this example leaves them out.

### Check-in: one change on the server, three clients

Checking guests in needed no code in the app. `rsvp-check-in.write.ts` and `rsvp-undo-check-in.write.ts` in `src/features/show-pony/handlers/` are the two handlers, and `rowActions` of the guest list in `register/screens.ts` offers them: a button in the web table, a swipe on the iPhone (Android keeps the swipe for deleting), and a menu entry on both.

### Custom screens

Some screens only exist on the web. The mail editor is one of them: it is a rich text designer. On the phone, `mail-template-screen.tsx` replaces it with a read-only view: the subject and text of the mail template (`showpony:notify:rsvp-confirmation`), read with the existing `template-resolver:query:list` and `find-by-id` queries, and a button that opens the editor in the browser (which asks for its own sign-in). `invite-link-screen.tsx` is the second one: a small web page (`invite-link`) drawn natively to use the phone's share menu. Both only use the renderer's primitives, `usePrimitives` and `useQuery`, so they are models for your own screens:

1. Find the id: the `id` you gave the screen on the server, as in `src/features/show-pony/register/screens.ts` (`mail-editor` comes from a bundled feature). The screen and its menu entry (`register/nav.ts`) live on the server; the app only supplies the drawing. For a screen the app cannot draw, the Metro terminal prints the id (see below).
2. Write the component.
3. Add it to `customScreens` in `App.tsx`: `customScreens={{ "your-screen-id": YourScreen }}`.

To find out which parts of your schema the native app cannot draw yet, run a development build and watch the Metro terminal. For every screen with gaps, the app prints a `KUMIKO_NATIVE_GAPS` line through `onGapLine` in `App.tsx`; `showGaps` (on by default in development builds) also marks them in the app. Background: [native coverage](https://docs.kumiko.rocks/en/concepts/native-coverage/).

### Pitfalls

- Plain-text `http` only works for local development addresses. A deployed server needs `https`.
- Changing code only needs a Metro reload. After changing an address, set the variable again and restart Metro. Changing native dependencies, `app.json` or the colors needs a new build (`bunx expo prebuild --clean`, then `bunx expo run:ios` or `run:android`): on Android, the date picker and the dialogs take the colors at build time.
- `patches/` adds two native features the Kumiko renderer uses: iPad popovers from toolbar buttons (`react-native-screens`) and long-press previews (`@react-native-menu/menu`). Bun applies them through `patchedDependencies`. Keep them when you copy the folder; they fit exactly these package versions, so check them when you update one.
- There are no push notifications: they need your own Apple and Google credentials, which this example leaves out.

### Use it for your own app

Copy `apps/mobile` into your repo and `src/theme-colors.ts` next to it, so that the app still finds it at `../../src/theme-colors.ts` (if it moves, change the import in `src/config.ts` and `plugins/with-material3-theme.js` and the folder in `metro.config.js`). Then change:

1. `app.json`: `name`, `slug`, `scheme`, `ios.bundleIdentifier`, `android.package` and the icon background, plus `assets/icon.png`. Keep the `NSAppTransportSecurity` entry while you develop: without it an iPhone refuses `http://<tenant>.localhost`, so no invitation opens.
2. The colors in `src/theme-colors.ts`, one entry per name with a light and a dark value: `primary: { light: "#7c3aed", dark: "#a78bfa" }`. `primary`, `primary-foreground`, `background` and `foreground` are enough to start; the renderer has defaults for the rest.
3. Our own screens: delete `src/mail-template-screen.tsx`, `src/mail-text.ts`, `src/invite-link-screen.tsx`, `src/invite/` and the tests, and take their imports, translations, the `customScreens` entries and `signedOutHome` out of `App.tsx`. Without `signedOutHome` the app starts with the sign-in. Put your own screens there instead, or none.
4. The server address.

See the [Kumiko docs](https://docs.kumiko.rocks/en/) for the framework side.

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






