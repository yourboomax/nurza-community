import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

async function signUp(page: Page) {
  await page.goto("/daftar");
  await page.getByLabel("Nama panggilan").fill("Demo");
  await page
    .getByLabel("Email", { exact: true })
    .fill(randomUUID() + "@example.com");
  await page.getByRole("button", { name: "Lanjutkan", exact: true }).click();
  await page.getByRole("link", { name: "Buka tautan uji" }).click();
  await page.getByRole("button", { name: "Konfirmasi dan lanjutkan" }).click();
  await page.getByText("Lewati", { exact: true }).click();
  await expect(page.getByLabel("Alat, Otomatis")).toBeVisible();
}

async function ask(page: Page, text: string) {
  const composer = page.getByLabel("Pesan untuk NURZA");
  await composer.fill(text);
  await expect(page.getByLabel("Kirim pesan")).toBeEnabled();
  await page.getByLabel("Kirim pesan").click();
}

test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return url.origin === "http://127.0.0.1:4185"
      ? route.continue()
      : route.abort();
  });
});

test("A guest sees the sample answer and reference after reload", async ({
  page,
}) => {
  await page.goto("/chat");
  await ask(page, "/sources");
  const citation = page.locator(".references a");
  await expect(citation).toHaveText(/Rust/);
  await expect(page.locator(".bot .message-actions")).toBeVisible();
  await page.reload();
  await expect(citation).toHaveAttribute(
    "href",
    "https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html",
  );
  await expect(page.locator(".bot .prose")).toContainText("Contoh jawaban");
});

test("Cancel a slow response and submit a new question", async ({ page }) => {
  await page.goto("/chat");
  await ask(page, "/slow");
  await page.getByLabel("Hentikan jawaban").click();
  await ask(page, "Try again");
  await expect(page.locator(".bot .prose").last()).toContainText(
    "Contoh jawaban",
  );
});

test("A demo account stores a file once, downloads the original and releases its quota", async ({
  page,
}) => {
  await signUp(page);
  const open = async () => {
    await page.getByLabel("Alat, Otomatis").click();
    await page
      .getByRole("button", { name: "Berkas akun", exact: true })
      .click();
  };
  const dialog = page.getByRole("dialog", { name: "Berkas akun" });
  const meter = dialog.getByRole("meter");
  const input = dialog.getByLabel("Pilih berkas untuk akun");
  const file = {
    name: "demo.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Sample"),
  };
  await open();
  await expect(meter).toHaveAttribute("aria-valuetext", "0 B dari 200 MB");
  await input.setInputFiles(file);
  await expect(meter).toHaveAttribute("value", "0");
  await dialog.getByText("Simpan ke akun", { exact: true }).click();
  await expect(meter).toHaveAttribute("value", "6");
  await input.setInputFiles({ ...file, name: "again.txt" });
  await dialog.getByText("Simpan ke akun", { exact: true }).click();
  await expect(dialog).toContainText("Kuota tidak bertambah.");
  await page.reload();
  await open();
  await expect(dialog.getByRole("listitem")).toHaveCount(1);
  const downloading = page.waitForEvent("download");
  await dialog.getByLabel("Unduh demo.txt").click();
  const saved = await downloading;
  expect(await readFile(await saved.path())).toEqual(file.buffer);
  await dialog.getByLabel("Hapus demo.txt").click();
  await dialog.getByText("Hapus berkas", { exact: true }).click();
  await expect(meter).toHaveAttribute("value", "0");
});

test("Only fictional addresses work, and the user can decline a suggested preference", async ({
  page,
}) => {
  await page.goto("/daftar");
  await page.getByLabel("Nama panggilan").fill("Demo");
  await page.getByLabel("Email", { exact: true }).fill("demo@example.org");
  await page.getByRole("button", { name: "Lanjutkan", exact: true }).click();
  await expect(page.getByText(/Gunakan email rekaan/)).toBeVisible();
  await signUp(page);
  await ask(page, "/memory");
  await expect(page.getByText("Saya suka jawaban singkat.")).toBeVisible();
  await page.getByRole("button", { name: "Lewati", exact: true }).click();
  await expect(page.getByText("Saya suka jawaban singkat.")).toHaveCount(0);
});

test("On a 320 px screen, the guest composer fits and personal storage is unavailable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 710 });
  await page.goto("/chat");
  await page.getByLabel("Alat, Otomatis").click();
  await expect(
    page.getByRole("button", { name: "Berkas akun", exact: true }),
  ).toHaveCount(0);
  expect(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth + 1),
  ).toBe(true);
});

test("A guest must sign in before the VS Code approval form appears", async ({
  page,
}) => {
  await page.goto("/chat#vscode");
  await expect(page).toHaveURL(/\/masuk$/);
  await expect(page.getByLabel("Kode dari VS Code")).toHaveCount(0);
  await signUp(page);
  const dialog = page.getByRole("dialog", { name: "VS Code" });
  await dialog.getByLabel("Kode dari VS Code").fill("TEST-2345");
  await dialog.getByRole("button", { name: "Hubungkan VS Code" }).click();
  await expect(dialog).toContainText("Terhubung hingga");
  await dialog.getByRole("button", { name: /Cabut akses VS Code/ }).click();
  await expect(dialog).toContainText("Belum ada editor");
});

test("Settings point to Community without sending a draft or account context", async ({
  page,
}) => {
  await page.goto("/chat");
  await page.getByLabel("Pesan untuk NURZA").fill("sample-draft-781");
  await page
    .locator(".desk-foot")
    .getByText("Privasi", { exact: true })
    .click();
  const privacy = page.getByRole("dialog", { name: "Privasi", exact: true });
  await privacy.getByRole("button", { name: "Pengaturan" }).click();
  await expect(page).toHaveURL(/\/settings\/account$/);
  await expect(page.getByRole("heading", { name: "Akun", level: 1 })).toBeVisible();
  const mobile = page.getByRole("button", { name: "Buka menu pengaturan" });
  if (await mobile.isVisible()) await mobile.click();
  const settings = page.getByRole("navigation", {name: "Pengaturan",exact:true});
  const link = settings.getByRole("link", {
    name: /NURZA Community di GitHub/,
  });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute(
    "href",
    "https://github.com/yourboomax/nurza-community",
  );
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  await settings.getByRole("link", { name: "Kembali ke chat", exact: true }).click();
  await expect(page.getByLabel("Pesan untuk NURZA")).toHaveValue(
    "sample-draft-781",
  );
});

test("CLI and VS Code authorizations are kept separate and can be revoked independently", async ({
  page,
}) => {
  await page.goto("/chat#cli");
  await expect(page).toHaveURL(/\/masuk$/);
  await signUp(page);
  const dialog = page.getByRole("dialog", { name: /VS Code dan CLI/ });
  await expect(dialog.getByLabel("Aplikasi")).toHaveValue("cli");
  await dialog.getByLabel("Kode dari CLI").fill("TEST-2345");
  await dialog.getByRole("button", { name: "Hubungkan CLI" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByLabel("Kode dari CLI").fill("TERM-2345");
  await dialog.getByRole("button", { name: "Hubungkan CLI" }).click();
  await expect(
    dialog.getByRole("button", { name: /Cabut akses CLI/ }),
  ).toBeVisible();
  await dialog.getByLabel("Aplikasi").selectOption("vscode");
  await expect(dialog.getByLabel("Kode dari VS Code")).toHaveValue("");
  await dialog.getByLabel("Kode dari VS Code").fill("TEST-2345");
  await dialog.getByRole("button", { name: "Hubungkan VS Code" }).click();
  const revoke = dialog.getByRole("button", { name: /Cabut akses VS Code/ });
  await expect(revoke).toBeVisible();
  await dialog.getByRole("button", { name: /Cabut akses CLI/ }).click();
  await expect(
    dialog.getByRole("button", { name: /Cabut akses CLI/ }),
  ).toHaveCount(0);
  await expect(revoke).toBeVisible();
  expect(
    await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBe(true);
});

test("A link from the terminal fills in the code but never approves it", async ({
  page,
}) => {
  await page.goto("/cli/TERM-2345");
  await expect(page).toHaveURL(/\/masuk$/);
  await signUp(page);
  const dialog = page.getByRole("dialog", { name: /VS Code dan CLI/ });
  const revoke = dialog.getByRole("button", { name: /Cabut akses CLI/ });
  await expect(dialog.getByText("TERM-2345")).toBeVisible();
  await expect(dialog).toContainText("Belum ada editor");
  await expect(dialog.getByLabel("Kode dari CLI")).toBeHidden();
  expect(page.url()).not.toContain("TERM");
  await dialog.getByRole("button", { name: "Izinkan" }).click();
  await expect(revoke).toBeVisible();
  await expect(dialog.getByText("TERM-2345")).toHaveCount(0);

  await page.goto("/cli/TERM-2345");
  await dialog.getByRole("button", { name: "Bukan saya" }).click();
  await expect(dialog.getByLabel("Kode dari CLI")).toHaveValue("");
  await expect(revoke).toHaveCount(1);
  // Anything other than a code is ignored.
  await page.goto("/cli/<b>x");
  await expect(dialog.getByLabel("Kode dari CLI")).toHaveValue("");
  await expect(dialog.getByRole("button", { name: "Izinkan" })).toHaveCount(0);
});
