import { test, expect, type Page } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const row = (page: Page, name: string) =>
  page.locator(".chat-row").filter({ hasText: name });
const message = (page: Page) =>
  page.getByRole("textbox", { name: "Message", exact: true });
const bubble = (page: Page, text: string) =>
  page.locator(".bubble").filter({ hasText: text });
async function verify(page: Page) {
  await page.getByLabel("Verification code").fill("123456");
  await button(page, "Verify").click();
}
async function login(page: Page, number: number) {
  await page.goto("/");
  await page.getByLabel("Phone number").fill("+1555000000" + number);
  await button(page, "Continue").click();
  await verify(page);
  await expect(page.getByRole("heading", { name: "Chats" })).toBeVisible();
  await expect(page.getByText("Reconnecting…")).toHaveCount(0);
}
async function send(page: Page, text: string) {
  await message(page).fill(text);
  await message(page).press("Enter");
  await expect(bubble(page, text).getByRole("img")).toBeVisible();
}
test("registration, profile gate, contacts, search, settings and logout", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Welcome to Signal Clone" }),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/login.png" });
  await page.getByRole("link", { name: "Create account" }).click();
  await expect(
    page.getByRole("heading", { name: "Create your account" }),
  ).toBeVisible();
  await page.getByLabel("Phone number").fill("+15550000099");
  await button(page, "Continue").click();
  await page.getByLabel("Verification code").fill("000000");
  await button(page, "Verify").click();
  await expect(page.getByText("Incorrect verification code.")).toBeVisible();
  await verify(page);
  await page.getByLabel("Display name").fill("Demo Student");
  await button(page, "teal avatar").click();
  await button(page, "Continue").click();
  await expect(page.getByText("No conversations yet.")).toBeVisible();
  await page.reload();
  await button(page, "Chat options").click();
  await page.getByRole("link", { name: "Profile", exact: true }).click();
  await expect(page.getByLabel("Display name")).toHaveValue("Demo Student");
  await expect(button(page, "teal avatar")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByLabel("About").fill("Testing Signal Clone");
  await button(page, "Save changes").click();
  await expect(page.getByText("Profile saved")).toBeVisible();
  await page.getByRole("link", { name: "Chats", exact: true }).click();
  await button(page, "Chat options").click();
  await page.getByRole("link", { name: "Contacts" }).click();
  await page
    .locator(".sidebar")
    .getByRole("button", { name: "Add contact" })
    .click();
  await page
    .getByPlaceholder("Search by name or phone number")
    .fill("15550000001");
  await page
    .locator("dialog .person")
    .filter({ hasText: "Asha Mehta" })
    .click();
  await expect(page.getByText("Asha Mehta added to contacts")).toBeVisible();
  await page.getByPlaceholder("Search contacts").fill("Asha");
  await page.locator(".person").filter({ hasText: "Asha Mehta" }).click();
  await button(page, "Message").click();
  await expect(message(page)).toBeVisible();
  await send(page, "Hello from a new account");
  await button(page, "Chat options").click();
  await page.getByRole("link", { name: "Contacts" }).click();
  await page.locator(".person").filter({ hasText: "Asha Mehta" }).click();
  await button(page, "Remove contact").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Remove contact" })
    .click();
  await expect(page.getByText("Contact removed")).toBeVisible();
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(
    page.getByText(/no end-to-end encryption or connection/),
  ).toBeVisible();
  for (const name of ["Appearance", "Notifications"]) {
    await page.getByRole("link", { name }).click();
    await expect(page.locator(".settings-body")).toContainText("coming soon");
  }
  await button(page, "Sign out").click();
  await page
    .locator("dialog")
    .getByRole("button", { name: "Sign out" })
    .click();
  await expect(page).toHaveURL(/login/);
  await page.reload();
  await expect(button(page, "Continue")).toBeVisible();
});

test("direct and group chat across three independent browsers", async ({
  browser,
}) => {
  const a = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const b = await browser.newPage();
  const c = await browser.newPage();
  for (const p of [a, b, c]) p.setDefaultTimeout(8000);
  const errors: string[] = [];
  for (const p of [a, b, c]) p.on("pageerror", (e) => errors.push(e.message));
  try {
    await Promise.all([login(a, 1), login(b, 2), login(c, 3)]);
    await button(a, "Unread only").click();
    await expect(row(a, "Weekend crew")).toBeVisible();
    await expect(row(a, "Ravi Kapoor")).toHaveCount(0);
    await button(a, "Unread only").click();
    await a.getByPlaceholder("Search", { exact: true }).fill("nothingmatches");
    await expect(a.getByText("No results found.")).toBeVisible();
    await button(a, "Clear search").click();
    await row(a, "Weekend crew").click();
    await expect(bubble(a, "picnic mat")).toBeVisible();
    await expect(a.locator(".rail")).toHaveCSS("width", "64px");
    await expect(a.locator(".sidebar")).toHaveCSS("width", "340px");
    await expect(a.locator(".chat-head")).toHaveCSS("height", "64px");
    await a.screenshot({ path: "test-results/desktop-1440.png" });
    await button(a, "Group details").click();
    await expect(a.locator(".group-sheet")).toContainText("4 members");
    await a.screenshot({ path: "test-results/drawer.png" });
    await a.keyboard.press("Escape");
    await expect(button(a, "Group details")).toBeFocused();
    await a.setViewportSize({ width: 1024, height: 768 });
    await row(a, "Ravi Kapoor").click();
    await expect(a.locator(".chat-head")).toContainText("Online");
    await expect(bubble(a, "matte prints")).toBeVisible();
    await a.screenshot({ path: "test-results/desktop-1024.png" });
    await button(a, "Search messages").click();
    await a.getByPlaceholder("Search chat").fill("matte prints");
    await a.locator(".message-hit").filter({ hasText: "matte prints" }).click();
    await expect(a.locator(".line.found")).toContainText("matte prints");
    await a.keyboard.press("Escape");
    await send(a, "A live direct message");
    await expect(
      bubble(a, "A live direct message").getByRole("img"),
    ).toHaveAttribute("aria-label", "Delivered");
    await expect(b.locator(".chat-row").first()).toContainText(
      "A live direct message",
    );
    await row(b, "Asha Mehta").click();
    await expect(bubble(b, "A live direct message")).toHaveCount(1);
    await expect(
      bubble(a, "A live direct message").getByRole("img"),
    ).toHaveAttribute("aria-label", "Read");
    await message(b).fill("Typing a response");
    await expect(a.locator(".typing")).toContainText("Ravi");
    await message(b).press("Shift+Enter");
    await message(b).pressSequentially("Second line");
    await message(b).press("Enter");
    await expect(bubble(a, "Second line")).toHaveCount(1);
    const timestamp = bubble(a, "Second line").locator("time");
    expect(
      await timestamp.evaluate(
        (t) =>
          t.textContent ===
          new Date((t as HTMLTimeElement).dateTime).toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit",
          }),
      ),
    ).toBe(true);
    await expect(a.locator(".typing")).toHaveCount(0);
    await b.context().setOffline(true);
    await expect(b.getByText("Reconnecting…")).toBeVisible({
      timeout: 5000,
    });
    await b.screenshot({ path: "test-results/offline.png" });
    await send(a, "While Ravi is away");
    await expect(
      bubble(a, "While Ravi is away").getByRole("img"),
    ).toHaveAttribute("aria-label", "Sent");
    await b.context().setOffline(false);
    await expect(bubble(b, "While Ravi is away")).toHaveCount(1, {
      timeout: 25000,
    });
    await expect(
      bubble(a, "While Ravi is away").getByRole("img"),
    ).toHaveAttribute("aria-label", "Read");
    let release!: () => void;
    const delayed = new Promise<void>((resolve) => {
      release = resolve;
    });
    await a.route(
      "**/messages",
      async (route) => {
        await delayed;
        await route.abort();
      },
      { times: 1 },
    );
    await message(a).fill("Retry me");
    await message(a).press("Enter");
    await expect(bubble(a, "Retry me")).toContainText("Sending…");
    release();
    await button(a, "Retry").click();
    await expect(bubble(b, "Retry me")).toHaveCount(1);
    await expect(bubble(a, "Retry me")).toHaveCount(1);
    await button(a, "New chat").click();
    await button(a, "New group").click();
    await a.screenshot({ path: "test-results/choose.png" });
    for (const name of ["Ravi Kapoor", "Maya Chen"])
      await a
        .locator(".compose-panel .person")
        .filter({ hasText: name })
        .click();
    await button(a, "Next").click();
    await a.getByLabel("Group name").fill("Test workshop");
    await a.screenshot({ path: "test-results/name.png" });
    await button(a, "Create").click();
    await expect(
      a.getByRole("dialog", { name: "2 invitations sent" }),
    ).toBeVisible();
    await expect(a.locator(".intro")).toContainText("+2 invited");
    await a.screenshot({ path: "test-results/receipt.png" });
    await button(a, "OK").click();
    await expect(a.locator(".chat-head")).toContainText("Test workshop");
    await button(a, "Group details").click();
    await a
      .locator(".group-sheet .action")
      .filter({ hasText: "Requests & Invites" })
      .click();
    await button(a, "Revoke Maya Chen").click();
    await button(a, "Cancel").click();
    await expect(button(a, "Revoke Maya Chen")).toBeVisible();
    await button(a, "Back to conversation").click();
    await button(a, "Back to conversation").click();
    for (const p of [b, c])
      await p
        .locator(".invite-row")
        .filter({ hasText: "Test workshop" })
        .getByText("Accept")
        .click();
    await expect(a.locator(".chat-head")).toContainText("Test workshop");
    await Promise.all([
      row(b, "Test workshop").click(),
      row(c, "Test workshop").click(),
    ]);
    await send(a, "Group delivery");
    for (const p of [b, c])
      await expect(bubble(p, "Group delivery")).toHaveCount(1);
    await button(b, "Group details").click();
    await expect(b.locator(".group-sheet")).toContainText("Admin");
    await expect(button(b, "Add members")).toHaveCount(0);
    await b.keyboard.press("Escape");
    await button(a, "Group details").click();
    await button(a, "Edit group").click();
    await a.getByLabel("Description").fill("Saturday session");
    await button(a, "green avatar").click();
    await button(a, "Save changes").click();
    await expect(a.locator(".group-sheet")).toContainText("Saturday session");
    await button(a, "Add members").click();
    await a.locator("dialog .person").filter({ hasText: "Zoya Ali" }).click();
    await a.getByRole("checkbox").uncheck();
    await button(a, "Update").click();
    await expect(a.locator(".group-sheet")).toContainText("4 members");
    await button(a, "Remove Maya Chen").click();
    await button(a, "Remove").click();
    await expect(a.locator(".group-sheet")).toContainText("3 members");
    await expect(row(c, "Test workshop")).toHaveCount(0);
    await a.keyboard.press("Escape");
    await send(a, "After removal");
    await expect(bubble(b, "After removal")).toHaveCount(1);
    await expect(c.getByText("After removal")).toHaveCount(0);
    await a.reload();
    await row(a, "Test workshop").click();
    await expect(bubble(a, "After removal")).toHaveCount(1);
    await expect(a.locator(".chat-head")).toContainText("3 members");
    await a.setViewportSize({ width: 390, height: 780 });
    await send(a, "longword".repeat(50));
    await expect(message(a)).toBeInViewport();
    await message(a).fill("Another message");
    await expect(button(a, "Send")).toBeInViewport();
    expect(
      await a.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    await button(a, "Back").click();
    await expect(row(a, "Test workshop")).toBeVisible();
    await a.setViewportSize({ width: 1917, height: 940 });
    await button(a, "New chat").click();
    await button(a, "New group").click();
    for (const name of ["Ravi Kapoor", "Maya Chen"])
      await a
        .locator(".compose-panel .person")
        .filter({ hasText: name })
        .click();
    await button(a, "Next").click();
    await a.getByLabel("Group name").fill("Classmates");
    await button(a, "Create").click();
    await button(a, "OK").click();
    await expect(a.locator(".intro")).toContainText("+2 invited");
    await button(a, "Group details").click();
    await button(a, "Leave group").click();
    await a
      .locator("dialog")
      .getByRole("button", { name: "Leave group" })
      .click();
    await expect(row(a, "Classmates")).toContainText("You left the group.");
    await expect(a.locator(".intro")).toContainText(
      "No group members (+2 invited)",
    );
    await a.locator(".departure summary").click();
    await expect(a.locator(".departure")).toContainText(
      "You created the group.",
    );
    await expect(a.locator(".departure p").last()).toBeVisible();
    await a.screenshot({ path: "test-results/left-expanded.png" });
    await a.reload();
    await row(a, "Classmates").click();
    await expect(a.locator(".departure summary")).toBeVisible();
    await message(a).fill("hey there");
    await message(a).press("Enter");
    await expect(a.locator(".toast")).toHaveText(
      "You are no longer a member of the group.",
    );
    await expect(message(a)).toHaveValue("hey there");
    await expect(bubble(a, "hey there")).toHaveCount(0);
    await a.screenshot({ path: "test-results/left.png" });
    await button(b, "Conversation options").click();
    await button(b, "Leave group").click();
    await b
      .locator("dialog")
      .getByRole("button", { name: "Leave group" })
      .click();
    await expect(row(b, "Test workshop")).toContainText("You left the group.");
    await expect(bubble(b, "After removal")).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await Promise.all([a.close(), b.close(), c.close()]);
  }
});
