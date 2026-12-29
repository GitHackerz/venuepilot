import { resolve } from "node:path";
import { LegacyMigrationRunner } from "./runner";
import { type LegacyCollection, legacyCollections, type MigrationOptions } from "./types";

function valueAfter(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function parseCollections(value?: string): LegacyCollection[] {
  if (!value) return [...legacyCollections];
  const requested = value.split(",").map((item) => item.trim());
  const invalid = requested.filter(
    (item) => !(legacyCollections as readonly string[]).includes(item)
  );
  if (invalid.length) throw new Error(`Unknown collections: ${invalid.join(", ")}`);
  return requested as LegacyCollection[];
}

async function main(): Promise<void> {
  const options: MigrationOptions = {
    mongoUri: process.env.LEGACY_MONGO_URI ?? "mongodb://127.0.0.1:27018",
    mongoDatabase: process.env.LEGACY_MONGO_DATABASE ?? "test",
    migrationVersion: valueAfter("--version") ?? process.env.MIGRATION_VERSION ?? "legacy-v1",
    dryRun: process.argv.includes("--dry-run"),
    reportPath: resolve(valueAfter("--report") ?? "reports/migration-report.json"),
    collections: parseCollections(valueAfter("--collections")),
  };
  const report = await new LegacyMigrationRunner(options).run();
  process.stdout.write(
    `${JSON.stringify(
      {
        migrationVersion: report.migrationVersion,
        dryRun: report.dryRun,
        reportPath: options.reportPath,
        totals: report.totals,
        reconciled: report.reconciled,
        quarantineCount: report.quarantine.length,
      },
      null,
      2
    )}\n`
  );
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
});
