import { test, expect, type Page } from "@playwright/test";

const row = (page: Page, name: string) =>
  page.locator(".chat-row").filter({ hasText: name });

async function loginAsha(page: Page) {
  await page.goto("/");
  await page.getByLabel("Phone number").fill("+15550000001");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Verification code").fill("123456");
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Chats" })).toBeVisible();
  await expect(page.getByText("Reconnecting…")).toHaveCount(0);
}

test("conversation right-click context menu actions", async ({ page }) => {
  await loginAsha(page);

  // Verify all 5 context menu items appear on right-click.
  await row(page, "Ravi Kapoor").click({ button: "right" });
  const menu = page.getByRole("menu", { name: "Actions for Ravi Kapoor" });
  await expect(menu).toBeVisible();
  for (const label of [
    "Mark as unread",
    "Pin chat",
    "Mute notifications",
    "Archive",
    "Delete",
  ]) {
    await expect(menu.getByRole("menuitem", { name: label })).toBeVisible();
  }

  // Mark as unread, then mark as read.
  await menu.getByRole("menuitem", { name: "Mark as unread" }).click();
  await expect(
    row(page, "Ravi Kapoor").getByLabel("Marked as unread"),
  ).toBeVisible();
  await row(page, "Ravi Kapoor").click({ button: "right" });
  await page
    .getByRole("menu", { name: "Actions for Ravi Kapoor" })
    .getByRole("menuitem", { name: "Mark as read" })
    .click();
  await expect(
    row(page, "Ravi Kapoor").getByLabel("Marked as unread"),
  ).toHaveCount(0);

  // Pin chat moves Maya Chen to the top, then unpin.
  await row(page, "Maya Chen").click({ button: "right" });
  await page
    .getByRole("menu", { name: "Actions for Maya Chen" })
    .getByRole("menuitem", { name: "Pin chat" })
    .click();
  await expect(page.locator(".chat-row").first()).toContainText("Maya Chen");
  await expect(row(page, "Maya Chen").getByLabel("Pinned")).toBeVisible();
  await row(page, "Maya Chen").click({ button: "right" });
  await page
    .getByRole("menu", { name: "Actions for Maya Chen" })
    .getByRole("menuitem", { name: "Unpin chat" })
    .click();
  await expect(row(page, "Maya Chen").getByLabel("Pinned")).toHaveCount(0);

  // Mute notifications via submenu, then unmute.
  await row(page, "Ravi Kapoor").click({ button: "right" });
  await page
    .getByRole("menu", { name: "Actions for Ravi Kapoor" })
    .getByRole("menuitem", { name: "Mute notifications" })
    .click();
  await page
    .getByRole("menu", { name: "Mute duration" })
    .getByRole("menuitem", { name: "1 hour" })
    .click();
  await expect(row(page, "Ravi Kapoor").getByLabel("Muted")).toBeVisible();
  await row(page, "Ravi Kapoor").click({ button: "right" });
  await page
    .getByRole("menu", { name: "Actions for Ravi Kapoor" })
    .getByRole("menuitem", { name: "Unmute notifications" })
    .click();
  await expect(row(page, "Ravi Kapoor").getByLabel("Muted")).toHaveCount(0);

  // Archive and unarchive via Archived section.
  await row(page, "Maya Chen").click({ button: "right" });
  await page
    .getByRole("menu", { name: "Actions for Maya Chen" })
    .getByRole("menuitem", { name: "Archive" })
    .click();
  await expect(row(page, "Maya Chen")).toHaveCount(0);
  await page.getByRole("button", { name: /Archived/ }).click();
  await expect(row(page, "Maya Chen")).toBeVisible();
  await row(page, "Maya Chen").click({ button: "right" });
  await page
    .getByRole("menu", { name: "Actions for Maya Chen" })
    .getByRole("menuitem", { name: "Unarchive" })
    .click();
  await expect(page.getByRole("heading", { name: "Chats" })).toBeVisible();
  await expect(row(page, "Maya Chen")).toBeVisible();

  // Delete conversation with confirmation and verify persistence across reload.
  await row(page, "Maya Chen").click({ button: "right" });
  await page
    .getByRole("menu", { name: "Actions for Maya Chen" })
    .getByRole("menuitem", { name: "Delete" })
    .click();
  await page
    .getByRole("dialog", { name: "Delete chat" })
    .getByRole("button", { name: "Delete chat" })
    .click();
  await expect(row(page, "Maya Chen")).toHaveCount(0);
  await page.reload();
  await expect(row(page, "Maya Chen")).toHaveCount(0);
});
