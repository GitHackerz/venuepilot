import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { CollectionResult, MigrationReport } from "./types";

export function emptyResult(): CollectionResult {
  return { source: 0, migrated: 0, quarantined: 0, previouslyMigrated: 0 };
}

export function finalizeReport(report: MigrationReport): MigrationReport {
  report.completedAt = new Date().toISOString();
  report.totals = Object.values(report.collections).reduce<CollectionResult>(
    (total, value) => ({
      source: total.source + value.source,
      migrated: total.migrated + value.migrated,
      quarantined: total.quarantined + value.quarantined,
      previouslyMigrated: total.previouslyMigrated + value.previouslyMigrated,
    }),
    emptyResult()
  );
  report.reconciled =
    report.totals.source ===
    report.totals.migrated + report.totals.quarantined + report.totals.previouslyMigrated;
  return report;
}

export async function writeMigrationReport(
  report: MigrationReport,
  reportPath: string
): Promise<void> {
  await mkdir(dirname(reportPath), { recursive: true });
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
}
