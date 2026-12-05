import { test, expect } from "@playwright/test";

test("landing renders hero and nav", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("6 AI Workers");
  await expect(page.getByRole("link", { name: /Get Started/i }).first()).toBeVisible();
});

test("protected route redirects to login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});

test("register → dashboard", async ({ page }) => {
  const id = Date.now().toString().slice(-7);
  await page.goto("/register");
  await page.fill("#username", `e2e${id}`);
  await page.fill("#email", `e2e${id}@test.dev`);
  await page.fill("#password", "Testpass123");
  await page.fill("#confirm", "Testpass123");
  await page.getByRole("button", { name: /buat akun/i }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
});

test("API rejects cross-origin writes (CSRF)", async ({ request }) => {
  const r = await request.post("/api/projects", { data: { name: "x" }, headers: { origin: "https://evil.example" } });
  expect([401, 403]).toContain(r.status());
});
