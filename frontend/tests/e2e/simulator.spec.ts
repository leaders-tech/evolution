/*
This file checks the simulator in a real browser: the world runs in the worker, speed controls work, and creatures can be inspected.
Edit this file when the main simulator page or its controls change.
Copy a test pattern here when you add another browser check for the simulator.
*/

import { expect, test, type Page } from "@playwright/test";

async function readTick(page: Page): Promise<number> {
  return Number(await page.getByTestId("tick").textContent());
}

test("the world runs for guests, and pause stops it", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto("/");
  await expect(page.getByText("Evolution Lab")).toBeVisible();
  await expect.poll(() => readTick(page), { timeout: 15000 }).toBeGreaterThan(30);
  await expect(page.getByRole("article", { name: "Azure colony" })).toBeVisible();

  await page.getByRole("button", { name: "Pause" }).click();
  await page.waitForTimeout(400);
  const paused = await readTick(page);
  await page.waitForTimeout(800);
  expect(await readTick(page)).toBe(paused);

  await page.getByRole("button", { name: "Play" }).click();
  await page.getByRole("button", { name: "Max" }).click();
  await expect.poll(() => readTick(page), { timeout: 15000 }).toBeGreaterThan(paused + 200);
  expect(pageErrors).toEqual([]);
});

test("clicking a creature shows its genes and brain", async ({ page }) => {
  await page.goto("/");
  await expect.poll(() => readTick(page), { timeout: 15000 }).toBeGreaterThan(5);
  await page.getByRole("button", { name: "Pause" }).click();
  const box = await page.getByTestId("world-canvas").boundingBox();
  if (!box) {
    throw new Error("Canvas is not visible.");
  }
  // Creatures start around the colony bases, so try clicks on a grid until one hits.
  let found = false;
  for (let gx = 0.1; gx < 0.95 && !found; gx += 0.04) {
    for (let gy = 0.1; gy < 0.95 && !found; gy += 0.04) {
      await page.mouse.click(box.x + box.width * gx, box.y + box.height * gy);
      await page.waitForTimeout(40);
      found = (await page.getByTestId("inspector").count()) > 0;
    }
  }
  expect(found).toBe(true);
  await expect(page.getByRole("heading", { name: /Creature #\d+/ })).toBeVisible();
  await expect(page.getByRole("img", { name: "Brain of the selected creature" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByText(/Click a creature on the map/)).toBeVisible();
});

test("charts and events fill up while the world runs", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Max" }).click();
  await expect.poll(() => readTick(page), { timeout: 30000 }).toBeGreaterThan(700);
  await page.getByRole("tab", { name: "Charts" }).click();
  await expect(page.getByRole("img", { name: "Population by colony" })).toBeVisible();
  await page.getByLabel("Gene over time").selectOption({ label: "Diet" });
  await expect(page.getByRole("img", { name: "Average diet by colony" })).toBeVisible();
  await page.getByRole("tab", { name: "Events" }).click();
  await expect(page.getByRole("list", { name: "World events" })).toBeVisible();
});

test("a new world starts from the beginning with the chosen number of colonies", async ({ page }) => {
  await page.goto("/");
  await expect.poll(() => readTick(page), { timeout: 15000 }).toBeGreaterThan(300);
  await page.getByRole("tab", { name: "World" }).click();
  await page.getByLabel(/^Colonies/).fill("2");
  await page.getByRole("button", { name: "Start new world" }).click();
  await page.getByRole("tab", { name: "Colonies" }).click();
  await expect(page.getByRole("article", { name: /colony$/ })).toHaveCount(2);
  expect(await readTick(page)).toBeLessThan(300);
});

test("the How it works guide opens from the menu and links back", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto("/");
  await page.getByRole("link", { name: "How it works" }).click();
  await expect(page).toHaveURL(/\/how$/);
  await expect(page.getByRole("heading", { name: "How it works" })).toBeVisible();
  await page.getByRole("link", { name: "Trade, alliances, and war" }).click();
  await expect(page.getByRole("heading", { name: "Trade, alliances, and war" })).toBeInViewport();
  await page.getByRole("link", { name: "Back to the simulator" }).click();
  await expect(page.getByTestId("tick")).toBeVisible();
  expect(pageErrors).toEqual([]);
});
