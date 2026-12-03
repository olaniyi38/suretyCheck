# SuretyCheck

SuretyCheck helps a court registry record bail surety nominations, run live LAG ID checks after consent, and record the registrar's decision. The Vite app is in `web/`. Supabase Auth, Postgres migrations, and the `workflow` Edge Function provide the backend. Registrar and public sessions live in memory.

## Local development

Use Node 22.22 or later and the Supabase CLI. Copy the team LAG ID sandbox key into the ignored `supabase/functions/.env` file as `LAGID_API_KEY`. Run the commands below from the repository root.

```sh
npm --prefix web ci
npx --yes supabase@3.5.0 start --runtime native
npx --yes supabase@3.5.0 status
```

The native runtime is experimental and works on supported Linux and macOS hosts. With Docker access, use `--runtime docker` for a fresh stack instead. The CLI prints the loopback API and Studio URLs. Keep Studio and the database on loopback. For local web testing, put the CLI's API URL and publishable key in `web/.env.local` as `VITE_SUPABASE_LOCAL_API_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Vite proxies the app's Auth and workflow routes only.

If you start a fresh local database, create a confirmed Supabase Auth user and add its user ID and display name to `suretycheck.registrars`. For the prefilled local demo login, use `registrar@suretycheck.ng` with password `suretycheck`.

```sh
npm --prefix web run dev -- --host LAN_IP --port 5181
```

Replace `LAN_IP` with your machine's address, or use `127.0.0.1` for host-only app testing. Open that address from your browser so copied links use the same origin. The backend logs simulated messages in the demo inbox for testing. Registrars share the link and code from the receipt. Case records remain in the local Postgres database.

## Verification

Run `npm run lint` and `npm run build` from the repository root after installing web dependencies. `npm run check` runs both. The build type-checks the Edge Function with Deno and builds the web app with Vite.

Follow the [manual test plan](docs/manual_test_plan.md). The integration suite uses the demo environment selected by `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `REGISTRAR_EMAIL`, and `REGISTRAR_PASSWORD`.

```sh
node supabase/tests/workflow.mjs
npm --prefix web run typecheck
npm --prefix web run build
```

The suite creates cases marked `SC-TEST-` and calls the live hackathon endpoint. The approved sample IDs can be overridden with the `TEST_*_LAG_ID` or `TEST_*_ID` variables in the script when the sandbox changes.

Setting the local `SUPABASE_DB_URL` also enables the expired-link check. Use `supabase/tests/permissions.sql` to check the private schema and row-level security on the workflow tables.

## Hosted demo

Create a Free project, enable email/password and anonymous sign-ins, and enable signups so anonymous sessions can be created. Registrar authorization requires server-managed membership. Run `supabase login`, link the demo project, apply the migrations with `supabase db push --remote`, and deploy `supabase functions deploy workflow --use-api`. Store `LAGID_API_KEY` in Edge Function Secrets. The existing hosted demo already has a registrar. To add a registrar to another project, create a confirmed Auth user and add its user ID and display name to `suretycheck.registrars`.

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the hosted web build. Set the web host to serve `index.html` for client routes such as `/n/…`, `/s/…`, and `/app/cases/…`. Use approved test identities in the hosted demo. The hosted hackathon sign-in form prefills the public demo registrar credentials and signs in through Supabase Auth.

- [Supabase local development](https://supabase.com/docs/guides/local-development)
- [Edge Functions quickstart](https://supabase.com/docs/guides/functions/quickstart)
- [Database migrations](https://supabase.com/docs/guides/deployment/database-migrations)
