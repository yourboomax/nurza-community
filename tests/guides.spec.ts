import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page, baseURL }) => {
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === baseURL
      ? route.continue()
      : route.abort(),
  );
});

async function menu(page: Page) {
  const open = page.getByRole("button", { name: /Buka menu|Open menu/ });
  if (await open.isVisible()) await open.click();
}

test("The home FAQ opens the guide without discarding an unsent message", async ({
  page,
}) => {
  await page.goto("/");
  const draft = "Catatan tentang batik Jambi";
  const input = page.getByLabel("Pesan untuk NURZA");
  await input.fill(draft);
  const tools = page.getByLabel("Alat, Otomatis");
  await expect(tools.locator("svg.lucide-paperclip")).toBeVisible();
  await tools.click();
  await expect(
    page.getByRole("button", { name: "Tambahkan foto & file" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.locator(".lucide-plus, .lucide-image-plus, .lucide-folder-plus"),
  ).toHaveCount(0);
  await expect(page.locator("#cerita")).toHaveCount(1);
  const question = page.getByRole("button", {
    name: "Berkas apa yang bisa saya gunakan?",
  });
  await question.click();
  await expect(question).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#dokumentasi p:visible")).toContainText(
    "klip kertas",
  );
  await page.getByRole("link", { name: "Baca panduan lengkap" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Mengenal NURZA",
  );
  await expect(
    page.getByRole("button", { name: "Salin contoh" }),
  ).toBeVisible();
  const chat = page.getByRole("link", { name: "Buka chat", exact: true });
  await expect(chat.locator("svg")).toHaveCount(0);
  await chat.click();
  await expect(input).toHaveValue(draft);
});

test("Guides search supports cancelling, keyboard selection, anchors and direct links", async ({
  page,
}) => {
  await page.goto("/docs");
  const button = page.getByRole("button", { name: /Cari panduan/ });
  await button.focus();
  await button.press("Enter");
  const search = page.getByRole("combobox");
  await search.fill("zzzwx");
  await expect(page.getByRole("status")).toContainText("Topik tidak ditemukan");
  await search.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(button).toBeFocused();
  await page.keyboard.press("Control+k");
  await search.press("ArrowDown");
  await expect(page.getByRole("option", { selected: true })).toContainText(
    "Membuat gambar",
  );
  await search.fill("Batas ukuran berkas");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/docs\/berkas#batas$/);
  await expect(page.locator("#batas")).toBeFocused();
  await page.reload();
  await expect(page.locator("#batas")).toBeInViewport();
  await page.getByRole("button", { name: /English/ }).click();
  await expect(page.locator("#batas")).toHaveText("File size limits");
  await expect(page).toHaveURL(/\/docs\/berkas#batas$/);
  await page.keyboard.press("Control+k");
  await search.fill("temporary chats");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/docs\/privasi#sementara$/);
  await expect(page.locator("#sementara")).toBeInViewport();
  await page.goBack();
  await expect(page.locator("#batas")).toBeInViewport();
});

test("Language and theme carry over to Features and examples open as editable drafts", async ({
  page,
}) => {
  await page.goto("/docs");
  await page.getByRole("button", { name: "Menulis", exact: true }).click();
  await page.getByRole("button", { name: /English/ }).click();
  await expect(page.locator(".cover-content p")).toContainText("Write a poem");
  await menu(page);
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Features" })
    .click();
  await expect(page).toHaveURL(/\/fitur$/);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "What can NURZA do?",
  );
  await expect(page.locator(".reader")).toHaveAttribute("data-scheme", "light");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("button", { name: "Write", exact: true }).click();
  await expect(page.locator(".feature-answer")).toContainText("boat ticket");
  const prompt = await page.locator(".feature-question").innerText();
  await page.getByRole("button", { name: "Try in chat" }).click();
  await expect(page.getByLabel("Pesan untuk NURZA")).toHaveValue(prompt);
  await expect(page.getByLabel("Pesan untuk NURZA")).toBeFocused();
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
  await expect(page.locator(".bot")).toHaveCount(0);
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog", { name: "Cari chat" })).toBeVisible();
});

test("The help menu, topic list and pagination lead to the right article", async ({
  page,
  isMobile,
}) => {
  await page.goto("/chat");
  if (isMobile) await page.getByLabel("Buka sidebar").click();
  await page.locator(".more-tools > button").click();
  await page.getByRole("link", { name: "Bantuan", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Mengenal NURZA",
  );
  await menu(page);
  const topics = page.getByRole("navigation", { name: "Topik panduan" });
  await expect(topics.getByRole("link")).toHaveCount(13);
  await topics.getByRole("link", { name: "Membuat gambar" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Membuat gambar",
  );
  await page.getByRole("link", { name: /Selanjutnya/ }).click();
  await expect(page).toHaveURL(/\/docs\/berkas$/);
  await page.getByRole("link", { name: /Sebelumnya/ }).click();
  await page.getByRole("button", { name: "Coba di chat" }).first().click();
  await expect(page.getByLabel("Alat, Buat gambar")).toBeVisible();
  await expect(page.getByLabel("Pesan untuk NURZA")).not.toHaveValue("");
});

test("Switching between Features, Guides and chat keeps an attachment intact", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Tambah berkas").setInputFiles({
    name: "contoh.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Contoh uji untuk panduan"),
  });
  const file = page.getByRole("button", { name: "Lepas contoh.txt" });
  await expect(file).toBeVisible();
  await menu(page);
  await page
    .getByRole("navigation", { name: "Navigasi utama" })
    .getByRole("link", { name: "Fitur" })
    .click();
  await expect(
    page.getByRole("button", { name: "Salin contoh" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Baca panduan" }).click();
  await expect(page).toHaveURL(/\/docs\/belajar$/);
  await expect(page.getByRole("button", { name: "Coba di chat" })).toHaveCount(
    0,
  );
  await page.getByRole("link", { name: "Buka chat" }).click();
  await expect(file).toBeVisible();
  await expect(page.getByLabel("Pesan untuk NURZA")).toHaveValue("");
});

test("Copying a section link includes the anchor without query parameters", async ({
  page,
  baseURL,
  isMobile,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        async writeText(value: string) {
          document.body.dataset.copied = value;
        },
      },
    });
  });
  await page.goto("/docs/berkas?source=example#batas");
  await expect(page.locator("#batas")).toBeInViewport();
  if (!isMobile) {
    await expect(page.locator(".guide-outline [aria-current]")).toHaveText(
      "Batas ukuran berkas",
    );
  }
  await page.getByRole("button", { name: "Salin tautan" }).click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-copied",
    baseURL + "/docs/berkas#batas",
  );
  await expect(page.getByRole("button", { name: "Tersalin" })).toBeVisible();
});

test("Reading pages and the search dialog pass automated accessibility checks", async ({
  page,
}) => {
  const audit = async () => {
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(result.violations).toEqual([]);
  };
  await page.goto("/");
  await expect(page.locator(".landing-hero")).toBeVisible();
  await audit();
  await page.goto("/docs");
  await expect(page.locator(".guide-cover")).toBeVisible();
  await audit();
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox").fill("PDF");
  await audit();
  await page.goto("/fitur");
  await page.getByRole("button", { name: /English/ }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await audit();
});
