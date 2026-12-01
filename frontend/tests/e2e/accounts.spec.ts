/*
This file checks accounts and saved worlds in a real browser: register, login, cookies, save, open, delete, and admin access.
Edit this file when login, register, saving worlds, or route guards change.
Copy a test pattern here when you add another browser flow that needs a logged-in user.
*/

import { expect, test, type Page } from "@playwright/test";

function uniqueName(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
}

async function register(page: Page, username: string) {
  await page.goto("/register");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill("secret123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("link", { name: "Saved worlds" })).toBeVisible();
}

async function login(page: Page, username: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Login" }).click();
  await expect(page.getByRole("button", { name: "Logout" })).toBeVisible();
}

async function readTick(page: Page): Promise<number> {
  return Number(await page.getByTestId("tick").textContent());
}

test("a new player registers, saves a world, opens it again, and deletes it", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await register(page, uniqueName("player"));

  await expect.poll(() => readTick(page), { timeout: 15000 }).toBeGreaterThan(50);
  await page.getByRole("button", { name: "Pause" }).click();
  await page.waitForTimeout(400);
  const savedTick = await readTick(page);
  await page.getByRole("tab", { name: "World" }).click();
  await page.getByLabel("Name for this save").fill("E2E world");
  await page.getByRole("button", { name: "Save world" }).click();
  await expect(page.getByRole("status")).toHaveText('Saved "E2E world". Open it later from Saved worlds.');

  await page.getByRole("link", { name: "Saved worlds" }).click();
  const card = page.getByRole("article", { name: "E2E world" });
  await expect(card).toContainText(`Tick ${savedTick}`);
  await page.reload();
  await expect(card).toBeVisible();

  await card.getByRole("link", { name: "Open" }).click();
  await expect(page.getByText('Loaded "E2E world".')).toBeVisible({ timeout: 20000 });
  await expect(page).toHaveURL("/");
  // The loaded world continues from the saved tick, not from 0.
  await expect.poll(() => readTick(page)).toBeGreaterThanOrEqual(savedTick);

  await page.getByRole("link", { name: "Saved worlds" }).click();
  await page.getByRole("article", { name: "E2E world" }).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText(/No saved worlds yet/)).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test("register shows an error for a taken username", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel("Username").fill("user");
  await page.getByLabel("Password").fill("secret123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("alert")).toHaveText("This username is already taken.");
  await expect(page.getByLabel("Username")).toHaveValue("user");
});

test("guests are asked to log in before saving and before seeing saved worlds", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "World" }).click();
  await expect(page.getByRole("link", { name: "create an account" })).toBeVisible();
  await page.goto("/runs");
  await expect(page.getByRole("heading", { name: "Login" })).toBeVisible();
});

test("login, refresh cookie, and logout work", async ({ page, context }) => {
  await login(page, "user", "user");
  const cookies = await context.cookies();
  expect(cookies.find((cookie) => cookie.name === "template_access")).toMatchObject({ httpOnly: true, sameSite: "Lax", path: "/" });
  const refreshCookie = cookies.find((cookie) => cookie.name === "template_refresh");
  expect(refreshCookie).toMatchObject({ httpOnly: true, sameSite: "Lax", path: "/api/auth" });

  // Without the short-lived cookie, the refresh cookie restores the session.
  await context.clearCookies({ name: "template_access" });
  await page.goto("/runs");
  await expect(page.getByRole("heading", { name: "Saved worlds" })).toBeVisible();
  expect((await context.cookies()).find((cookie) => cookie.name === "template_refresh")?.value).not.toBe(refreshCookie?.value);

  await page.getByRole("button", { name: "Logout" }).click();
  await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
  await page.goto("/runs");
  await expect(page.getByRole("heading", { name: "Login" })).toBeVisible();
});

test("an expired access cookie is refreshed when saving without a page reload", async ({ page, context }) => {
  await register(page, uniqueName("saver"));
  await context.clearCookies({ name: "template_access" });
  await page.getByRole("tab", { name: "World" }).click();
  await page.getByLabel("Name for this save").fill("After refresh");
  await page.getByRole("button", { name: "Save world" }).click();
  await expect(page.getByRole("status")).toContainText('Saved "After refresh"');
  expect((await context.cookies()).some((cookie) => cookie.name === "template_access")).toBe(true);
});

test("a failed save shows the server message", async ({ page }) => {
  await register(page, uniqueName("failer"));
  await page.route("**/api/runs/save", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ ok: false, error: { code: "server_error", message: "Please try saving again." } }),
    }),
  );
  await page.getByRole("tab", { name: "World" }).click();
  await page.getByLabel("Name for this save").fill("Keep my name");
  await page.getByRole("button", { name: "Save world" }).click();
  await expect(page.getByRole("alert")).toHaveText("Please try saving again.");
  await expect(page.getByLabel("Name for this save")).toHaveValue("Keep my name");
});

test("normal users cannot open the admin page, admin can", async ({ page }) => {
  await login(page, "user", "user");
  await page.goto("/admin");
  await expect(page.getByRole("tab", { name: "Colonies" })).toBeVisible();
  await page.getByRole("button", { name: "Logout" }).click();

  await login(page, "admin", "admin");
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Admin page" })).toBeVisible();
  await expect(
    page
      .locator("span")
      .filter({ hasText: /^admin$/ })
      .first(),
  ).toBeVisible();
});

test("unknown address shows the not found page", async ({ page }) => {
  await page.goto("/no-such-page");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await page.getByRole("link", { name: "Go to the simulator" }).click();
  await expect(page).toHaveURL("/");
});
