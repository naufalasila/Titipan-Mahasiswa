import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 320, height: 680 }, hasTouch: true });

test("tiga tautan mengikuti URL, riwayat, dan navigasi papan ketik", async ({ page }) => {
  await page.route("**/api/me", route => route.fulfill({ json: { user: "ayu" } }));
  await page.route("**/api/jobs?*", route => route.fulfill({ json: [] }));
  await page.goto("/pasang");
  const nav = page.getByRole("navigation", { name: "Navigasi utama" });
  const links = nav.getByRole("link");
  const current = nav.locator('[aria-current="page"]');
  await expect(links).toHaveText(["Papan", "Pasang", "Aktivitas"]);
  await expect(current).toHaveText("Pasang");

  await links.first().tap();
  await expect(page).toHaveURL(/\/$/);
  await expect(current).toHaveText("Papan");
  await links.first().focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(links.last()).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/aktivitas$/);
  await expect(current).toHaveText("Aktivitas");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goBack();
  await expect(current).toHaveText("Papan");
  expect(await nav.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
