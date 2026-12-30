import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page, baseURL }) => {
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === baseURL
      ? route.continue()
      : route.abort(),
  );
});

async function navigate(page: Page, name: string) {
  const menu = page.getByRole("button", { name: /Buka menu|Open menu/ });
  if (await menu.isVisible()) await menu.click();
  await page
    .getByRole("navigation", { name: /Navigasi utama|Main navigation/ })
    .getByRole("link", { name, exact: true })
    .click();
}

test("The campus link opens the university illustration and the chat action, including on reload", async ({
  page,
  isMobile,
}) => {
  if (!isMobile) await page.setViewportSize({ width: 1440, height: 778 });
  await page.goto("/#kampus");
  const campus = page.locator("#kampus");
  const chat = campus.getByRole("link", { name: "Buka chat" });
  const checkLocation = async () => {
    await expect(campus).toBeFocused();
    await expect(campus).toBeInViewport({ ratio: 0.98 });
    await expect(campus.getByRole("heading")).toContainText("AI dari Jambi");
    await expect(
      campus.getByAltText(/Ilustrasi kampus.*dua gedung/),
    ).toHaveJSProperty("complete", true);
    await expect
      .poll(() =>
        campus
          .locator(":scope > img")
          .evaluate((img: HTMLImageElement) => img.naturalWidth),
      )
      .toBeGreaterThan(1000);
    await expect(chat).toBeInViewport({ ratio: 1 });
    await expect(chat.locator("svg")).toHaveCount(0);
    await expect(page.locator("#faq-title")).not.toBeInViewport();
  };
  await checkLocation();
  await page.reload();
  await checkLocation();
  await navigate(page, "Panduan");
  await expect(page).toHaveURL(/\/docs$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Mengenal NURZA",
  );
  await navigate(page, "Tentang");
  await expect(page).toHaveURL(/\/#kampus$/);
  await checkLocation();
  await chat.click();
  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.getByLabel("Pesan untuk NURZA")).toBeInViewport();
  await expect(page.locator(".greeting .n-mark")).toBeVisible();
});

test("A language change keeps the draft, attachment, and response mode intact", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /English/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "What’s on your mind today?",
  );
  const box = page.getByRole("textbox", { name: "Message NURZA" });
  await expect(box).toHaveAttribute("placeholder", "Ask anything");
  await page.getByRole("button", { name: /Attachments and tools/ }).click();
  await page.getByRole("button", { name: "Add a link" }).click();
  await expect(page.getByRole("dialog", { name: "Add a link" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Help me write" }).click();
  await page.getByRole("button", { name: /email to apply/ }).click();
  await expect(box).toHaveValue(/internship/);
  const draft = await box.inputValue();
  await page.getByRole("button", { name: "Response mode, Automatic" }).click();
  await page.getByRole("button", { name: "Research", exact: true }).click();
  await page.getByLabel("Attach files").setInputFiles({
    name: "batik.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Angso Duo"),
  });
  await expect(
    page.getByRole("button", { name: "Remove batik.txt" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Bahasa Indonesia/ }).click();
  await expect(page.getByLabel("Pesan untuk NURZA")).toHaveValue(draft);
  await expect(
    page.getByRole("button", { name: "Mode jawaban, Riset" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Lepas batik.txt" }),
  ).toBeVisible();
  await expect(page.locator(".bot")).toHaveCount(0);
});

test("The story loads on demand, seeks to a selected chapter, and pauses offscreen", async ({
  page,
}) => {
  const media: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "media") media.push(request.url());
  });
  await page.goto("/#cerita");
  const story = page.locator("#cerita");
  const video = story.locator("video");
  await expect(story.getByRole("heading", { level: 2 })).toBeInViewport();
  await expect(story.locator(".chapter button")).toHaveCount(5);
  await expect(video).not.toHaveAttribute("src", /.+/);
  expect(media).toHaveLength(0);
  const chapter = story.getByRole("button", { name: "Dari kain ke kode" });
  await chapter.click();
  await expect(chapter).toHaveAttribute("aria-expanded", "true");
  await expect(story.locator(".chapter p:visible")).toContainText("komputer");
  await expect(video).toHaveAttribute("src", /angso.*\.mp4/);
  const supported = await video.evaluate((el: HTMLVideoElement) =>
    el.canPlayType('video/mp4; codecs="avc1.42E01E"'),
  );
  if (!supported) {
    await expect(story.getByRole("status")).toContainText(
      "Film tidak tersedia",
    );
    return;
  }
  await expect
    .poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime), {
      timeout: 10000,
    })
    .toBeCloseTo(8.85, 1);
  await story.getByRole("button", { name: "Putar cerita" }).click();
  await expect(
    story.getByRole("button", { name: "Jeda cerita" }),
  ).toBeVisible();
  await expect
    .poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime))
    .toBeGreaterThan(8.95);
  await navigate(page, "Tentang");
  await expect(page.locator("#kampus")).toBeInViewport();
  await expect(video).toHaveJSProperty("paused", true);
});

test("The short film and the FAQ use the selected language and link to the right article", async ({
  page,
}) => {
  await page.goto("/#visi");
  await page.getByRole("button", { name: /English/ }).click();
  await page.getByRole("button", { name: /Play film/ }).click();
  const film = page.getByRole("dialog", { name: /banks of the Batanghari/ });
  await expect(film.locator("video")).toHaveCount(1);
  await film.getByText("Read the story").click();
  await expect(film.locator("details")).toContainText("Why do rivers bend?");
  await film.getByRole("button", { name: "Close film" }).click();
  await expect(page.locator(".film-dialog video")).toHaveCount(0);
  await page
    .locator(".landing-footer")
    .getByRole("link", { name: "FAQ" })
    .click();
  await expect(page.locator("#faq-title")).toBeInViewport();
  const faq = page.locator("#dokumentasi");
  await faq.getByRole("button", { name: /Which files/ }).click();
  await faq.getByRole("link", { name: "Formats and file size limits" }).click();
  await expect(page).toHaveURL(/\/docs\/berkas$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("The home spectrum remains visible on devices without WebGL and respects the selected theme", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value(this: HTMLCanvasElement, ...args: unknown[]) {
        return args[0] === "webgl" ? null : Reflect.apply(original, this, args);
      },
    });
  });
  await page.goto("/");
  const field = page.locator(".landing-hero .river-field");
  const canvas = field.locator("canvas[data-still]");
  await expect(field).toHaveAttribute("aria-hidden", "true");
  await expect(canvas).toBeInViewport();
  await expect(canvas).toHaveCSS("background-image", /spectrum-dark/);
  const light = page.getByRole("button", { name: "Gunakan tema terang" });
  if (!(await light.isVisible()))
    await page.getByRole("button", { name: "Buka menu" }).click();
  await light.click();
  await page.keyboard.press("Escape");
  await expect(canvas).toHaveCSS("background-image", /spectrum-light/);
  await expect(page.getByLabel("Pesan untuk NURZA")).toBeInViewport();
});
