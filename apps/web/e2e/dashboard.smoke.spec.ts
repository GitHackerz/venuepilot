import { type APIRequestContext, expect, type Page, test } from "@playwright/test";
import { availabilityResponseSchema, createBookingResponseSchema } from "@venuepilot/contracts";

const staffEmail = process.env.E2E_STAFF_EMAIL;
const staffPassword = process.env.E2E_STAFF_PASSWORD;

const protectedRoutes = [
  ["/dashboard", /^Bonjour,/],
  ["/dashboard/bookings", "Réservations"],
  ["/dashboard/bookings/new", "Nouvelle réservation"],
  ["/dashboard/schedule", "Planning"],
  ["/dashboard/rooms", "Salles & contenu"],
  ["/dashboard/customers", "Clients"],
  ["/dashboard/team-building", "Team Building"],
  ["/dashboard/notifications", "Alertes"],
  ["/dashboard/pricing", "Tarification"],
  ["/dashboard/reports", "Rapports"],
  ["/dashboard/staff", "Équipe & accès"],
  ["/dashboard/integrations", "Intégrations"],
  ["/dashboard/audit", "Journal d’audit"],
  ["/dashboard/settings", "Paramètres"],
  ["/dashboard/profile", "Mon profil"],
] as const;

const responsiveRoutes = protectedRoutes;
const viewportMatrix = [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
  { width: 430, height: 932 },
  { width: 390, height: 844 },
  { width: 360, height: 800 },
] as const;

async function signIn(page: Page): Promise<void> {
  if (!staffEmail || !staffPassword) throw new Error("Missing E2E staff credentials");
  await page.goto("/dashboard/connexion");
  await page.getByLabel("Adresse e-mail").fill(staffEmail);
  await page.getByLabel("Mot de passe", { exact: true }).fill(staffPassword);
  const loginResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/staff/auth/login") && response.request().method() === "POST"
  );
  await page.getByRole("button", { name: "Se connecter" }).click();
  const login = await loginResponse;
  expect(login.status()).toBe(201);
  await expect(page).toHaveURL(/\/dashboard(?:\?.*)?$/);
  await expect(page.getByRole("heading", { level: 1, name: /^Bonjour,/ })).toBeVisible();
}

function tunisDate(offsetDays = 0): string {
  const shifted = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Tunis",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(shifted);
}

async function createWorkflowBooking(request: APIRequestContext, suffix: string) {
  const date = tunisDate(1);
  const availabilityResponse = await request.get(
    `/v1/public/availability?date=${date}&partySize=4&locale=fr`
  );
  expect(availabilityResponse.ok()).toBe(true);
  const availability = availabilityResponseSchema.parse(await availabilityResponse.json());
  const slot = availability.rooms
    .flatMap((room) => room.slots)
    .find(({ status }) => {
      return status === "AVAILABLE";
    });
  expect(
    slot,
    "The development seed must expose a future slot for the staff workflow."
  ).toBeTruthy();

  const response = await request.post("/v1/public/bookings", {
    headers: { "Idempotency-Key": `e2e-dashboard-${suffix}` },
    data: {
      slotId: slot?.id,
      partySize: 4,
      locale: "fr",
      contact: {
        fullName: `QA Dashboard ${suffix}`,
        email: `e2e-dashboard-${suffix}@example.invalid`,
        phone: "+21620000004",
      },
      note: "Created for the guarded dashboard workflow.",
    },
  });
  expect(response.status()).toBe(201);
  return {
    date,
    ...createBookingResponseSchema.parse(await response.json()).booking,
  };
}

async function runStaffWorkflow(
  page: Page,
  request: APIRequestContext,
  viewport: { width: number; height: number },
  verifyOffline: boolean
) {
  const suffix = `${viewport.width}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const booking = await createWorkflowBooking(request, suffix);

  await page.setViewportSize(viewport);
  await signIn(page);
  await expect(page.getByRole("heading", { level: 1, name: /^Bonjour,/ })).toBeVisible();

  await page.goto(`/dashboard/bookings?query=${encodeURIComponent(booking.reference)}`);
  const bookingCard = page.locator(`a[href="/dashboard/bookings/${booking.reference}"]:visible`);
  await expect(bookingCard).toBeVisible();
  await expect(bookingCard).toHaveAttribute("href", `/dashboard/bookings/${booking.reference}`);
  await page.goto(`/dashboard/bookings/${encodeURIComponent(booking.reference)}`);
  await expect(page.getByRole("heading", { level: 1, name: booking.reference })).toBeVisible();
  await expect(page.getByRole("link", { name: "Appeler" }).first()).toHaveAttribute(
    "href",
    "tel:+21620000004"
  );

  if (verifyOffline) {
    await page.context().setOffline(true);
    await expect(
      page.getByText("Hors connexion — les modifications sont temporairement indisponibles.")
    ).toBeVisible();
    await page.getByLabel("Ajouter une note").fill("This offline note must not persist.");
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "Vous êtes hors connexion." })
    ).toContainText("Reconnectez-vous avant de réessayer.");
    await page.context().setOffline(false);
    await expect(
      page.getByText("Hors connexion — les modifications sont temporairement indisponibles.")
    ).toBeHidden();
    await expect(page.getByText("This offline note must not persist.")).toHaveCount(0);
  }

  const note = `E2E staff note ${suffix}`;
  await page.getByLabel("Ajouter une note").fill(note);
  const noteResponse = page.waitForResponse(
    (response) =>
      response.url().includes(`/staff/bookings/${booking.reference}/notes`) &&
      response.request().method() === "POST" &&
      response.ok()
  );
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await noteResponse;
  await expect(page.getByText(note)).toBeVisible();

  await page
    .locator("button:visible")
    .filter({ hasText: /^Confirmer$/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog", { name: "Confirmer" });
  await expect(dialog).toBeVisible();
  const transitionResponse = page.waitForResponse(
    (response) =>
      response.url().includes(`/staff/bookings/${booking.reference}/status`) &&
      response.request().method() === "PATCH" &&
      response.ok()
  );
  await dialog.getByRole("button", { name: "Confirmer", exact: true }).click();
  await transitionResponse;
  await expect(page.getByText("La réservation est maintenant « Confirmée ».")).toBeVisible();

  await page.goto(`/dashboard/schedule?date=${booking.date}`);
  await expect(
    page.locator(`a[href="/dashboard/bookings/${booking.reference}"]:visible`)
  ).toBeVisible();

  await page.goto("/dashboard/notifications");
  const latestNotification = page
    .locator("article")
    .filter({ hasText: /réservation/i })
    .first();
  await expect(latestNotification).toBeVisible();
  await latestNotification.getByRole("button", { name: "Ouvrir" }).click();
  await expect(page).toHaveURL(
    new RegExp(`/dashboard/bookings/${booking.reference.replaceAll("-", "\\-")}$`)
  );

  const profileMenu = page.locator(".ds-profile-menu > summary");
  await profileMenu.click();
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page).toHaveURL(/\/dashboard\/connexion$/);
}

test("protects dashboard routes and exposes a safe PWA surface", async ({ page, request }) => {
  const response = await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/dashboard\/connexion\?reason=expired$/);
  expect(response?.headers()["cache-control"]).not.toContain("public");
  await expect(
    page.getByRole("heading", { level: 1, name: "Une soirée fluide commence ici." })
  ).toBeVisible();

  const manifestResponse = await request.get("/dashboard/manifest.webmanifest");
  expect(manifestResponse.ok()).toBe(true);
  expect(manifestResponse.headers()["content-type"]).toContain("application/manifest+json");
  const manifest = await manifestResponse.json();
  expect(manifest).toMatchObject({
    start_url: "/dashboard",
    scope: "/dashboard",
    display: "standalone",
  });
  expect(manifest.icons).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ sizes: "192x192", purpose: "any" }),
      expect.objectContaining({ sizes: "512x512", purpose: "maskable" }),
    ])
  );

  const workerResponse = await request.get("/dashboard/sw.js");
  expect(workerResponse.ok()).toBe(true);
  expect(workerResponse.headers()["service-worker-allowed"]).toBe("/dashboard");
  expect(await workerResponse.text()).toContain('url.pathname.startsWith("/v1/")');

  const protectedApiResponse = await request.get("/v1/staff/auth/session");
  expect(protectedApiResponse.status()).toBe(401);
  expect(protectedApiResponse.headers()["cache-control"]).toContain("no-store");
});

test("owner can inspect every module responsively and logout clears access", async ({ page }) => {
  test.setTimeout(180_000);
  test.skip(!staffEmail || !staffPassword, "Set E2E_STAFF_EMAIL and E2E_STAFF_PASSWORD.");
  const browserErrors: string[] = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") browserErrors.push(message.text());
  });

  await signIn(page);

  await page.setViewportSize(viewportMatrix[0]);
  for (const [route, title] of protectedRoutes) {
    const response = await page.goto(route);
    expect(response?.status(), route).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: title }).first()).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
      .toBe(true);
  }

  for (const viewport of viewportMatrix.slice(1)) {
    await page.setViewportSize(viewport);
    for (const [route, title] of responsiveRoutes) {
      const response = await page.goto(route);
      expect(response?.status(), `${route} at ${viewport.width}x${viewport.height}`).toBe(200);
      await expect(page.getByRole("heading", { level: 1, name: title }).first()).toBeVisible();
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
        .toBe(true);
    }
    const mobile = viewport.width <= 760;
    await expect(page.getByRole("navigation", { name: "Navigation mobile" })).toBeVisible({
      visible: mobile,
    });
    await expect(page.getByRole("navigation", { name: "Navigation principale" })).toBeVisible({
      visible: !mobile,
    });
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Plus" }).click();
  await expect(page.getByRole("dialog", { name: "Plus" })).toBeVisible();
  await page.keyboard.press("Escape");

  const cacheEntries = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const keys = await caches.keys();
    const urls = (
      await Promise.all(keys.map(async (key) => (await caches.open(key)).keys()))
    ).flatMap((requests) => requests.map((entry) => new URL(entry.url).pathname));
    return { scope: registration.scope, keys, urls };
  });
  expect(cacheEntries.scope).toMatch(/\/dashboard\/?$/);
  expect(cacheEntries.urls.some((path) => path.startsWith("/v1/"))).toBe(false);
  expect(cacheEntries.urls.some((path) => path === "/dashboard")).toBe(false);
  expect(browserErrors).toEqual([]);
  browserErrors.length = 0;

  await page.setViewportSize({ width: 1440, height: 900 });
  const accountMenu = page.locator(".ds-profile-menu > summary");
  await accountMenu.click();
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page).toHaveURL(/\/dashboard\/connexion$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/dashboard\/connexion(?:\?.*)?$/);
  await expect(page.getByLabel("Adresse e-mail")).toBeVisible();
  expect(browserErrors.filter((message) => !message.includes("401 (Unauthorized)"))).toEqual([]);
});

test("owner completes a real operational workflow on desktop and mobile", async ({
  page,
  request,
}) => {
  test.skip(
    process.env.E2E_DASHBOARD_MUTATIONS !== "true",
    "Run only against an isolated or explicitly approved development database."
  );
  test.skip(!staffEmail || !staffPassword, "Set E2E_STAFF_EMAIL and E2E_STAFF_PASSWORD.");
  test.setTimeout(180_000);

  await runStaffWorkflow(page, request, { width: 1440, height: 900 }, true);
  await runStaffWorkflow(page, request, { width: 390, height: 844 }, false);
});

test("the public site still renders independently", async ({ page }) => {
  const response = await page.goto("/fr");
  expect(response?.status()).toBe(200);
  await expect(page.locator("main")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
});
