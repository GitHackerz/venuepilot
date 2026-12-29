import { spawnSync } from "node:child_process";

const defaultUrl =
  "postgresql://venuepilot:venuepilot_dev@127.0.0.1:55432/venuepilot?schema=integration_test";
const databaseUrl = process.env.INTEGRATION_DATABASE_URL ?? defaultUrl;
const parsed = new URL(databaseUrl);
const schema = parsed.searchParams.get("schema");

if (!schema || !/^integration(?:_|$)/.test(schema)) {
  throw new Error(
    "INTEGRATION_DATABASE_URL must target a dedicated schema whose name starts with 'integration'."
  );
}

const environment = {
  ...process.env,
  DATABASE_URL: databaseUrl,
  PUBLIC_WEB_ORIGINS: "http://localhost:3000",
  SEED_SAMPLE_AVAILABILITY: "false",
};

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: process.cwd(),
    env: environment,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run("pnpm", ["exec", "prisma", "migrate", "reset", "--force", "--skip-seed"]);
run("pnpm", ["exec", "tsx", "prisma/seed.ts"]);
run("pnpm", ["exec", "vitest", "run", "--config", "vitest.integration.config.mts"]);
