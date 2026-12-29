import { defineConfig } from "vitest/config";

process.env.NODE_ENV = "test";
if (!process.env.DATABASE_URL) {
  throw new Error("Integration tests require an explicit dedicated DATABASE_URL.");
}
const integrationSchema = new URL(process.env.DATABASE_URL).searchParams.get("schema");
if (!integrationSchema || !/^integration(?:_|$)/.test(integrationSchema)) {
  throw new Error("Integration tests refuse to run outside a dedicated integration schema.");
}
// Integration requests intentionally exercise the same-origin guard with this
// canonical test origin. Pin it here so a developer's local `.env` cannot
// change which guard fails first or make the suite nondeterministic.
process.env.PUBLIC_WEB_ORIGINS = "http://localhost:3000";

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.integration.spec.ts"],
    fileParallelism: false,
  },
});
