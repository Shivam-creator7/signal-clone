import { test, expect, type Page } from "@playwright/test";

const row = (page: Page, name: string) =>
  page.locator(".chat-row").filter({ hasText: name });

async function loginZoya(page: Page) {
  await page.goto("/");
  await page.getByLabel("Phone number").fill("+15550000005");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Verification code").fill("123456");
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Chats" })).toBeVisible();
  await expect(page.getByText("Reconnecting…")).toHaveCount(0);
}

test("conversation right-click context menu actions", async ({ page }) => {
  await loginZoya(page);

  // Verify all 5 context menu items appear on right-click.
  await row(page, "Asha Mehta").click({ button: "right" });
  const menu = page.getByRole("menu", { name: "Actions for Asha Mehta" });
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
    row(page, "Asha Mehta").getByLabel("Marked as unread"),
  ).toBeVisible();
  await row(page, "Asha Mehta").click({ button: "right" });
  await page
    .getByRole("menu", { name: "Actions for Asha Mehta" })
    .getByRole("menuitem", { name: "Mark as read" })
    .click();
  await expect(
    row(page, "Asha Mehta").getByLabel("Marked as unread"),
  ).toHaveCount(0);

  // Pin chat moves Asha Mehta to the top, then unpin.
  await row(page, "Asha Mehta").click({ button: "right" });
  await page
    .getByRole("menu", { name: "Actions for Asha Mehta" })
    .getByRole("menuitem", { name: "Pin chat" })
    .click();
  await expect(page.locator(".chat-row").first()).toContainText("Asha Mehta");
  await expect(row(page, "Asha Mehta").getByLabel("Pinned")).toBeVisible();
  await row(page, "Asha Mehta").click({ button: "right" });
  await page
    .getByRole("menu", { name: "Actions for Asha Mehta" })
    .getByRole("menuitem", { name: "Unpin chat" })
    .click();
  await expect(row(page, "Asha Mehta").getByLabel("Pinned")).toHaveCount(0);

  // Mute notifications via submenu, then unmute.
  await row(page, "Studio team").click({ button: "right" });
  await page
    .getByRole("menu", { name: "Actions for Studio team" })
    .getByRole("menuitem", { name: "Mute notifications" })
    .click();
  await page
    .getByRole("menu", { name: "Mute duration" })
    .getByRole("menuitem", { name: "1 hour" })
    .click();
  await expect(row(page, "Studio team").getByLabel("Muted")).toBeVisible();
  await row(page, "Studio team").click({ button: "right" });
  await page
    .getByRole("menu", { name: "Actions for Studio team" })
    .getByRole("menuitem", { name: "Unmute notifications" })
    .click();
  await expect(row(page, "Studio team").getByLabel("Muted")).toHaveCount(0);

  // Archive and unarchive via Archived section.
  await row(page, "Asha Mehta").click({ button: "right" });
  await page
    .getByRole("menu", { name: "Actions for Asha Mehta" })
    .getByRole("menuitem", { name: "Archive" })
    .click();
  await expect(row(page, "Asha Mehta")).toHaveCount(0);
  await page.getByRole("button", { name: /Archived/ }).click();
  await expect(row(page, "Asha Mehta")).toBeVisible();
  await row(page, "Asha Mehta").click({ button: "right" });
  await page
    .getByRole("menu", { name: "Actions for Asha Mehta" })
    .getByRole("menuitem", { name: "Unarchive" })
    .click();
  await expect(page.getByRole("heading", { name: "Chats" })).toBeVisible();
  await expect(row(page, "Asha Mehta")).toBeVisible();

  // Delete conversation with confirmation and verify persistence across reload.
  await row(page, "Asha Mehta").click({ button: "right" });
  await page
    .getByRole("menu", { name: "Actions for Asha Mehta" })
    .getByRole("menuitem", { name: "Delete" })
    .click();
  await page
    .getByRole("dialog", { name: "Delete chat" })
    .getByRole("button", { name: "Delete chat" })
    .click();
  await expect(row(page, "Asha Mehta")).toHaveCount(0);
  await page.reload();
  await expect(row(page, "Asha Mehta")).toHaveCount(0);
});
