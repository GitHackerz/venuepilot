# Historical reservation semantic sampling

Machine-readable, PII-safe evidence: `apps/api/reports/parity/historical-reservation-samples.json`.

The generator deterministically selects migrated and quarantined examples for each reservation collection and each available chapter, plus contact-normalization edge cases. The current report contains 38 samples:

- 18 fully migrated semantic matches;
- 20 explicit `QUARANTINED_OR_MISSING` examples;
- pending, approved, declined and deleted collections;
- all six chapters where data exists;
- normalized and unusually formatted contact data;
- old and newer source IDs/dates through deterministic collection order;
- duplicate active customer/business-day groups as a separate aggregate.

For each sample it compares legacy ID, status, scenario, chapter, slot, start/end, party size, language, creation time and inferable price against the rebuilt booking, room, slot and snapshot. Names, email addresses and phone numbers are never written: only truncated SHA-256 fingerprints and equality flags appear.

The restored data contains 12 historical normalized customer/day groups with two or three approved bookings. They prove the old maximum-three rule was used. These past facts are preserved without assigning a new daily-limit key; all bookings created or reactivated under the new policy are constrained to one.

Price values on historical reservations are inferred from the proven 40/35/30 tier because legacy reservation documents did not snapshot price. This inference is reported separately from core status/relationship matching.
