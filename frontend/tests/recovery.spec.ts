import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";

const api = "http://localhost:8011/api";

test("multi-page reconnect, live overlap, older history and expired session", async ({
  page,
  request,
}) => {
  const start = await request.post(api + "/auth/login", {
    data: { phone_number: "+15550000008" },
  });
  const session = await request.post(api + "/auth/verify-otp", {
    data: { challenge_id: (await start.json()).challenge_id, otp: "123456" },
  });
  const headers = {
    Authorization: "Bearer " + (await session.json()).access_token,
  };
  const users = await request.get(api + "/users/search?q=Nina", { headers });
  const direct = await request.post(api + "/conversations/direct", {
    headers,
    data: { user_id: (await users.json()).items[0].id },
  });
  const path = api + "/conversations/" + (await direct.json()).id + "/messages";
  async function send(content: string) {
    const result = await request.post(path, {
      headers,
      data: { content, client_message_id: randomUUID() },
    });
    expect(result.status()).toBe(201);
  }
  await send("Initial marker");
  await page.goto("/login");
  await page.getByLabel("Phone number").fill("+15550000007");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Verification code").fill("123456");
  await page.getByRole("button", { name: "Verify" }).click();
  const chat = page.locator(".chat-row").filter({ hasText: "Sam Ellis" });
  await chat.click();
  const feed = page.locator(".feed");
  await expect(feed).toContainText("Initial marker");
  await expect(chat.locator(".count")).toHaveCount(0);
  await page.context().setOffline(true);
  await expect(page.locator(".banner")).toBeVisible();
  for (let i = 1; i <= 105; i++) await send("Missed #" + i);
  // Hold the first actual HTTP response while another message arrives over the socket.
  let overlap = false;
  await page.route("**/messages?after=*", async (route) => {
    const response = await route.fetch();
    if (!overlap) {
      overlap = true;
      await send("Live during recovery");
    }
    await route.fulfill({ response });
  });
  await page.context().setOffline(false);
  await expect(page.locator(".banner")).toHaveCount(0);
  await expect(feed.locator(".bubble")).toHaveCount(107, { timeout: 25000 });
  await expect(
    feed.getByText("Live during recovery", { exact: true }),
  ).toHaveCount(1);
  await expect(feed.locator(".body").last()).toHaveText("Live during recovery");
  expect(overlap).toBeTruthy();
  await page.reload();
  await chat.click();
  await expect(feed.locator(".bubble")).toHaveCount(30);
  await feed.evaluate((element) => {
    element.scrollTop = 0;
  });
  await expect(feed.locator(".bubble")).toHaveCount(60);
  await expect
    .poll(() => feed.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(100);
  await send("Stay above the fold");
  await expect(
    page.getByRole("button", { name: "New messages" }),
  ).toBeVisible();
  await expect(chat.locator(".count")).toHaveText("1");
  await page.getByRole("button", { name: "New messages" }).click();
  await expect(chat.locator(".count")).toHaveCount(0);
  await page.getByPlaceholder("Search", { exact: true }).fill("INITIAL marker");
  await page.locator(".message-hit").click();
  await expect(feed.locator(".found")).toContainText("Initial marker");
  await expect(feed.locator(".found")).toBeInViewport();
  await page.context().clearCookies();
  await page.reload();
  await expect(page).toHaveURL(/login/);
  await expect(page.getByText("Stay above the fold")).toHaveCount(0);
});
