import { randomUUID } from "node:crypto";
import { test, expect, type APIRequestContext } from "@playwright/test";

const api = "http://localhost:8011/api";

async function register(
  client: APIRequestContext,
  phone_number: string,
  display_name: string,
  avatar_url: string,
) {
  const challenge = await client.post(api + "/auth/register", {
    data: { phone_number },
  });
  expect(challenge.status()).toBe(201);
  const verified = await client.post(api + "/auth/verify-otp", {
    data: {
      challenge_id: (await challenge.json()).challenge_id,
      otp: "123456",
    },
  });
  const headers = {
    Authorization: "Bearer " + (await verified.json()).access_token,
  };
  const profile = await client.patch(api + "/users/me", {
    headers,
    data: { display_name, avatar_url },
  });
  expect(profile.ok()).toBe(true);
  return { headers, id: (await profile.json()).id };
}

test("dark desktop shows the real contact card, empty conversation and incoming message", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 1917, height: 1008 });
  const me = await register(
    page.request,
    "+15550000091",
    "Alex Cooper",
    "blue",
  );
  const sender = await register(request, "+15550000092", "Pia Bell", "rose");
  const contact = await register(request, "+15550000093", "Robin", "green");
  const first = await request.post(api + "/conversations/direct", {
    headers: sender.headers,
    data: { user_id: me.id },
  });
  const sent = await request.post(
    api + "/conversations/" + (await first.json()).id + "/messages",
    {
      headers: sender.headers,
      data: { content: "Hi", client_message_id: randomUUID() },
    },
  );
  expect(sent.status()).toBe(201);
  const saved = await request.post(api + "/contacts", {
    headers: me.headers,
    data: { contact_user_id: contact.id },
  });
  expect(saved.status()).toBe(201);
  const direct = await request.post(api + "/conversations/direct", {
    headers: me.headers,
    data: { user_id: contact.id },
  });
  expect(direct.status()).toBe(201);
  await page.goto("/chats");
  await expect(page).toHaveTitle("Signal Clone");
  await expect(page.locator(".rail")).toHaveCSS("width", "100px");
  await expect(page.locator(".sidebar")).toHaveCSS("width", "400px");
  await page.locator(".chat-row").filter({ hasText: "Pia Bell" }).click();
  await expect(page.locator(".chat-row .count")).toHaveCount(0);
  await expect(page.locator(".intro")).toContainText("Name not verified");
  await expect(page.locator(".intro")).toContainText("No groups in common");
  await expect(page.locator(".bubble .body")).toHaveText("Hi");
  await expect(page.locator(".pane")).toHaveCSS(
    "background-color",
    "rgb(25, 25, 25)",
  );
  await expect(page.locator(".bubble")).toHaveCSS(
    "background-color",
    "rgb(48, 48, 48)",
  );
  await expect(page.locator(".intro")).toHaveCSS("width", "320px");
  await page.mouse.move(1, 1);
  await page.screenshot({
    path: "test-results/incoming.png",
    animations: "disabled",
  });
  const toggle = page.locator(".tabs-toggle");
  await expect(toggle).toHaveAccessibleName("Hide Tabs");
  await toggle.click();
  await expect(toggle).toHaveAccessibleName("Show Tabs");
  await expect(toggle.locator("span")).toBeVisible();
  await expect(page.locator(".rail")).toBeHidden();
  await expect(page.locator(".sidebar")).toHaveCSS("width", "400px");
  expect((await page.locator(".sidebar").boundingBox())?.x).toBe(0);
  await expect(page.locator(".bubble .body")).toHaveText("Hi");
  await page.screenshot({ path: "test-results/tabs-hidden.png" });
  await toggle.press("Enter");
  await expect(page.locator(".rail")).toBeVisible();
  expect((await page.locator(".sidebar").boundingBox())?.x).toBe(100);
  const divider = page.getByRole("separator", { name: "Resize chat list" });
  async function dragTo(x: number) {
    await divider.hover();
    await page.mouse.down();
    await page.mouse.move(x, 500, { steps: 8 });
    await page.mouse.up();
  }
  await dragTo(730);
  await expect(page.locator(".sidebar")).toHaveCSS("width", "475px");
  await page.mouse.move(575, 500);
  await page.screenshot({ path: "test-results/sidebar-max.png" });
  await dragTo(130);
  await expect(page.locator(".sidebar")).toHaveCSS("width", "120px");
  await expect(page.locator(".sidebar-search")).toBeHidden();
  await expect(
    page
      .locator(".sidebar")
      .getByRole("button", { name: "Pia Bell", exact: true }),
  ).toHaveAttribute("aria-current", "true");
  await page.screenshot({ path: "test-results/sidebar-min.png" });
  await toggle.click();
  await page.getByRole("button", { name: "Chat options" }).click();
  await expect(page.getByRole("link", { name: "Contacts" })).toBeVisible();
  await page.keyboard.press("Escape");
  await toggle.click();
  await divider.press("ArrowRight");
  await expect(page.locator(".sidebar")).toHaveCSS("width", "130px");
  await divider.dblclick();
  await expect(page.locator(".sidebar")).toHaveCSS("width", "400px");
  await page.getByRole("button", { name: "View profile of Pia Bell" }).click();
  await expect(page.locator("dialog")).toContainText("Pia Bell");
  await page.screenshot({ path: "test-results/contact-card.png" });
  await page.keyboard.press("Escape");
  await page.locator(".chat-row").filter({ hasText: "Robin" }).click();
  await expect(page.locator(".intro")).toContainText("Robin");
  await expect(page.locator(".unverified")).toHaveCount(0);
  await expect(page.locator(".bubble")).toHaveCount(0);
  await page.mouse.move(1, 1);
  await page.screenshot({
    path: "test-results/empty-chat.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Emoji", exact: true }).click();
  await page.getByRole("button", { name: "👋", exact: true }).click();
  await expect(page.locator("textarea")).toHaveValue("👋");
  await expect(page.locator(".composer .send")).toBeHidden();
  const field = (await page.locator(".input-wrap").boundingBox())!;
  const pane = (await page.locator(".pane").boundingBox())!;
  expect(field.height).toBe(42);
  expect(pane.y + pane.height - field.y - field.height).toBe(10);
  expect(field.x - pane.x).toBe(68);
  expect(pane.x + pane.width - field.x - field.width).toBe(67);
  await page.locator("textarea").press("Enter");
  await expect(page.locator(".mine .body")).toHaveText("👋");
  expect((await page.locator(".chats-title").boundingBox())?.y).toBe(0);
  expect((await page.locator(".chat-head").boundingBox())?.y).toBe(0);
  await page.getByLabel("Message", { exact: true }).fill("Hi there");
  await page.locator("textarea").press("Enter");
  await expect(page.locator(".mine .body").last()).toHaveText("Hi there");
  const global = page.getByPlaceholder("Search", { exact: true });
  await global.fill("hi");
  const hits = page.locator(".message-hit");
  await expect(hits).toHaveCount(2);
  const pia = hits.filter({ hasText: "Pia Bell to You" });
  await pia.click();
  await expect(page.locator(".line.found .body")).toHaveText("Hi");
  await expect(pia).toHaveAttribute("aria-current", "true");
  await page.screenshot({ path: "test-results/message-search.png" });
  await page.getByRole("button", { name: "Search messages" }).click();
  const scoped = page.getByPlaceholder("Search chat");
  await expect(scoped).toBeFocused();
  await page.screenshot({ path: "test-results/search-chat.png" });
  await scoped.fill("hi");
  await expect(pia).toBeVisible();
  await expect(hits).toHaveCount(1);
  await scoped.fill("hi there");
  await expect(page.getByText("No results found.")).toBeVisible();
  await page.getByRole("button", { name: "Exit chat search" }).click();
  await expect(global).toBeVisible();
  await global.fill("robin");
  await expect(page.locator(".search-results h3")).toHaveText([
    "Chats",
    "Contacts",
  ]);
  await page.getByRole("button", { name: "Clear search" }).click();
  await divider.press("Home");
  await expect(page.locator(".sidebar-search")).toBeHidden();
  await page.getByRole("button", { name: "Search messages" }).click();
  await expect(scoped).toBeFocused();
  await scoped.press("Escape");
  const options = page.getByRole("button", { name: "Chat options" });
  await options.click();
  await page.getByRole("button", { name: "Full screen", exact: true }).click();
  await options.click();
  await page.getByRole("button", { name: "Exit full screen" }).click();
  await options.click();
  await page
    .locator(".menu-list")
    .getByText("New group", { exact: true })
    .click();
  await expect(page.getByText("Choose members")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Chat options" }).click();
  await page.locator(".menu-list").getByText("Add contact").click();
  await expect(page.getByRole("dialog", { name: "Add contact" })).toBeVisible();
});
