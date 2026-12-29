import { expect, test } from "@playwright/test";
import { roomSummaryListSchema } from "@venuepilot/contracts";

function tunisDate(offsetDays = 0): string {
  const shifted = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Tunis",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(shifted);
}

test("localized discovery and booking controls expose valid, persistent state", async ({
  page,
}) => {
  for (const [locale, direction] of [
    ["fr", "ltr"],
    ["en", "ltr"],
    ["ar", "rtl"],
  ] as const) {
    const response = await page.goto(`/${locale}`);
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.locator("html")).toHaveAttribute("dir", direction);
  }

  await page.goto("/fr/reservation?date=2020-01-01&party=4&room=bogus");
  const date = page.locator('input[type="date"]').first();
  await expect(date).toHaveValue(tunisDate());
  await expect(date).toHaveAttribute("min", tunisDate());
  await expect(date).toHaveAttribute("max", tunisDate(180));
  await expect(page.locator(".scoped-booking-note")).toHaveCount(0);
  expect(await page.locator(".booking-room-choice").count()).toBeGreaterThan(0);

  const englishHref = await page
    .locator('.locale-switcher a[lang="en"]')
    .first()
    .getAttribute("href");
  expect(englishHref).toContain("/en/reservation?");
  expect(englishHref).toContain("date=2020-01-01");
  expect(englishHref).toContain("room=bogus");
});

test("room-first booking stays actionable on mobile and pricing is semantic", async ({
  page,
  request,
}) => {
  const roomsResponse = await request.get("/v1/public/rooms?locale=fr");
  expect(roomsResponse.ok()).toBe(true);
  const rooms = roomSummaryListSchema.parse(await roomsResponse.json());
  expect(rooms.length).toBeGreaterThan(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/fr/experiences/${encodeURIComponent(rooms[0]?.slug ?? "")}`);
  const bookingAction = page.locator('.detail-copy a[href="#room-availability"]');
  await expect(bookingAction).toBeVisible();
  const actionBox = await bookingAction.boundingBox();
  expect(actionBox?.y ?? Number.POSITIVE_INFINITY).toBeLessThan(844);
  const availabilityTop = await page.locator("#room-availability").evaluate((element) => {
    return element.getBoundingClientRect().top + window.scrollY;
  });
  expect(availabilityTop).toBeLessThan(844 * 1.25);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  );

  await page.goto("/fr/tarifs");
  await expect(page.locator(".price-table dl")).toBeVisible();
  expect(await page.locator(".price-row dt").count()).toBeGreaterThan(0);
});

test("a real booking confirms and a slot race preserves the customer draft", async ({
  page,
  request,
}) => {
  test.skip(
    process.env.E2E_PUBLIC_MUTATIONS !== "true",
    "Run only against an isolated or explicitly approved development database."
  );
  test.setTimeout(90_000);

  const testRun = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const date = tunisDate(1);
  await page.goto("/fr");
  await page.locator("#finder-date-home").fill(date);
  await page.locator("#finder-party-home").selectOption("4");
  const availabilityResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/v1/public/availability") &&
      response.request().method() === "GET" &&
      response.ok()
  );
  await page.getByRole("button", { name: "Voir les sessions" }).click();
  await availabilityResponse;
  const firstAvailableSession = page.locator('.preview-times a[href*="slot="]').first();
  await expect(firstAvailableSession).toBeVisible();
  await firstAvailableSession.click();
  await expect(page).toHaveURL(/\/fr\/reservation\?.*slot=/);

  const conflictParams = new URL(page.url()).searchParams;
  const conflictSlotId = conflictParams.get("slot");
  expect(conflictSlotId).toBeTruthy();

  await page.getByLabel("Nom complet").fill("QA Draft Preserved");
  await page.getByLabel("E-mail").fill(`e2e-public-conflict-${testRun}@example.invalid`);
  await page.getByLabel("Téléphone").fill("+216 20 000 001");
  await page.getByLabel("Message (facultatif)").fill("Draft must survive a real slot conflict.");

  const competitor = await request.post("/v1/public/bookings", {
    headers: { "Idempotency-Key": `e2e-conflict-${testRun}` },
    data: {
      slotId: conflictSlotId,
      partySize: 4,
      locale: "fr",
      contact: {
        fullName: "QA Competing Booking",
        email: `e2e-public-competitor-${testRun}@example.invalid`,
        phone: "+21620000002",
      },
    },
  });
  expect(competitor.status()).toBe(201);

  const conflictResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/v1/public/bookings") &&
      response.request().method() === "POST" &&
      response.status() === 409
  );
  await page.getByRole("button", { name: "Demander la réservation" }).click();
  await conflictResponse;
  await expect(page.getByText(/Cette session vient d’être prise/)).toBeVisible();
  await expect(page.getByLabel("Nom complet")).toHaveValue("QA Draft Preserved");
  await expect(page.getByLabel("Message (facultatif)")).toHaveValue(
    "Draft must survive a real slot conflict."
  );

  const replacementSlot = page.locator("button.session-ticket").first();
  await expect(replacementSlot).toBeVisible();
  await replacementSlot.click();
  await page.getByLabel("Nom complet").fill("QA Successful Booking");
  await page.getByLabel("E-mail").fill(`e2e-public-success-${testRun}@example.invalid`);
  await page.getByLabel("Téléphone").fill("+216 20 000 003");
  const successResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/v1/public/bookings") &&
      response.request().method() === "POST" &&
      response.status() === 201
  );
  await page.getByRole("button", { name: "Demander la réservation" }).click();
  await successResponse;
  await expect(page).toHaveURL(/\/fr\/reservation\/confirmation\?reference=.*&token=.*/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("demande");
  await expect(page.locator(".confirmation-reference strong")).toHaveText(/^TR-/);
});
