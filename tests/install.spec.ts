import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { randomUUID } from 'node:crypto'

test.beforeEach(async ({ context, baseURL }) => {
  await context.route('**/*', (route) =>
    new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort(),
  )
})

async function offer(page: Page, outcome: 'dismissed' | 'accepted' | 'error' | 'installed') {
  return page.evaluate((result) => {
    const event = new Event('beforeinstallprompt', { cancelable: true })
    const choice = { outcome: result === 'dismissed' ? 'dismissed' : 'accepted' }
    Object.assign(event, {
      userChoice: Promise.resolve(choice),
      async prompt() {
        document.body.dataset.calls = String(Number(document.body.dataset.calls || 0) + 1)
        if (result === 'error') throw Error('no prompt')
        if (result === 'installed') window.dispatchEvent(new Event('appinstalled'))
        if (result !== 'accepted') return choice
      },
    })
    return !window.dispatchEvent(event)
  }, outcome)
}

test('Keep an early install offer until a click, allow a retry and wait for confirmation', async ({
  page,
}) => {
  await page.goto('/')
  const link = page.locator('.landing-hero').getByRole('link', { name: 'Pasang aplikasi' })
  await expect(link).toBeInViewport()
  expect(await offer(page, 'dismissed')).toBe(true)
  await page.getByLabel('Pesan untuk NURZA').fill('Draf untuk uji lokal')
  await link.click()
  await expect(page).toHaveURL(/\/pasang$/)
  const action = page.getByRole('button', { name: 'Pasang di perangkat ini' })
  await expect(action).toBeVisible()
  await expect(page.locator('body')).not.toHaveAttribute('data-calls', /.+/)
  await action.click()
  await expect(page.locator('.install-status')).toContainText('dibatalkan')
  await expect(action).toHaveCount(0)
  await expect(page.locator('.install-steps')).toBeVisible()
  await page.goBack()
  await expect(page.getByLabel('Pesan untuk NURZA')).toHaveValue('Draf untuk uji lokal')
  await link.click()
  await expect(action).toHaveCount(0)
  await offer(page, 'error')
  await action.click()
  await expect(page.locator('.install-status')).toContainText('tidak terbuka')
  await offer(page, 'accepted')
  await action.click()
  await expect(page.locator('.install-status')).toContainText('Permintaan diterima')
  await expect(page.locator('body')).toHaveAttribute('data-calls', '3')
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
  await expect(page.locator('.install-status')).toContainText('sudah terpasang')
  await page.locator('.install').getByRole('link', { name: 'Buka chat' }).click()
  await expect(page.locator('.desk-top')).toBeVisible()
  await expect(page.locator('.side-install')).toHaveCount(0)
})

test('The installation signal wins if the browser fires it before prompt resolves', async ({
  page,
}) => {
  await page.goto('/pasang')
  await expect(page.locator('.install-steps')).toBeVisible()
  await offer(page, 'installed')
  await page.getByRole('button', { name: 'Pasang di perangkat ini' }).click()
  await expect(page.locator('.install-status')).toContainText('sudah terpasang')
  await expect(page.locator('body')).toHaveAttribute('data-calls', '1')
  expect(await offer(page, 'accepted')).toBe(false)
  await expect(page.getByRole('button', { name: 'Pasang di perangkat ini' })).toHaveCount(0)
})

test('Manual guidance, native status, language, accessibility and narrow layouts', async ({
  page,
}) => {
  await page.goto('/pasang')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pasang NURZA')
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
    'href',
    'https://nurza.ai.id/pasang',
  )
  const steps = page.locator('.install-steps')
  const choose = async (name: string) => page.getByRole('button', { name, exact: true }).click()
  await choose('Mac')
  await page.getByLabel('Pilih browser').selectOption('Safari')
  await expect(steps).toContainText('Add to Dock')
  await choose('iPhone / iPad')
  await expect(steps).toContainText('Tambah ke Layar Utama')
  await choose('Android')
  await expect(steps).toContainText('Tambahkan ke layar utama')
  await choose('Linux')
  await page.getByLabel('Pilih browser').selectOption('Chrome')
  await expect(steps).toContainText('Instal halaman sebagai aplikasi')
  await choose('Windows')
  await page.getByLabel('Pilih browser').selectOption('Edge')
  await expect(steps).toContainText('edge://apps')
  await page.getByRole('button', { name: /English/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Install NURZA')
  await expect(steps).toContainText('Install this site as an app')
  await page.getByText('Is this a native desktop app?').click()
  await expect(page.getByText(/No official desktop installer/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Desktop source code' })).toHaveAttribute(
    'href',
    /nurza-community\/tree\/main\/desktop$/,
  )
  await expect(page.locator('a[href$=".dmg"],a[href$=".exe"],a[download]')).toHaveCount(0)
  await page.setViewportSize({ width: 320, height: 720 })
  expect(await page.locator('.reader').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(
    true,
  )
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(results.violations.map((v) => v.id)).toEqual([])
  await page.getByRole('link', { name: 'Terminal and VS Code guide' }).click()
  await expect(page).toHaveURL(/\/docs\/terminal$/)
})

test('Member sidebar opens isolated instructions and preserves the draft', async ({
  page,
  context,
}) => {
  await page.goto('/daftar')
  await page.getByLabel('Nama panggilan').fill('Nadia')
  await page.getByLabel('Email', { exact: true }).fill(randomUUID() + '@example.com')
  await page.getByRole('button', { name: 'Lanjutkan', exact: true }).click()
  await page.getByRole('link', { name: 'Buka tautan uji' }).click()
  await page.getByRole('button', { name: 'Konfirmasi dan lanjutkan' }).click()
  await page.getByText('Lewati', { exact: true }).click()
  const input = page.getByLabel('Pesan untuk NURZA')
  await input.fill('Pesan lokal yang belum dikirim')
  const toggle = page.getByRole('button', { name: 'Buka sidebar' })
  if (await toggle.isVisible()) await toggle.click()
  const link = page.locator('.sidebar').getByRole('link', { name: 'Pasang aplikasi' })
  await expect(link).toHaveAttribute('href', '/pasang')
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  const pending = context.waitForEvent('page')
  await link.click()
  const guide = await pending
  await expect(guide.locator('h1')).toHaveText('Pasang NURZA')
  expect(await guide.evaluate(() => [window.opener === null, document.referrer])).toEqual([
    true,
    '',
  ])
  await guide.close()
  await expect(input).toHaveValue('Pesan lokal yang belum dikirim')
})

test('Installed web apps launch chat even if the device saved the instruction URL', async ({
  page,
}) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
  await page.goto('/pasang')
  await expect(page).toHaveURL(/\/chat$/)
  await expect(page.locator('.desk-top')).toBeVisible()
  await expect(page.locator('.side-install')).toHaveCount(0)
  await page.goto('/')
  await expect(page.locator('.landing-hero')).toBeVisible()
  await expect(page.locator('a[href="/pasang"]')).toHaveCount(0)
})

test('Web manifest points to a real chat shortcut with both icon sizes', async ({
  page,
  request,
}) => {
  await page.goto('/pasang')
  await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href', '/app.webmanifest')
  const manifest = await (await request.get('/app.webmanifest')).json()
  expect(manifest).toMatchObject({
    id: '/',
    start_url: '/chat',
    display: 'standalone',
    scope: '/',
    short_name: 'NURZA',
  })
  for (const size of [192, 512]) {
    const src = manifest.icons.find(
      (item: { sizes: string }) => item.sizes === size + 'x' + size,
    ).src
    expect(src).toBe('/app-' + size + '.png')
    expect(
      await page.evaluate(async (url) => {
        const icon = new Image()
        icon.src = url
        await icon.decode()
        return [icon.naturalWidth, icon.naturalHeight]
      }, String(src)),
    ).toEqual([size, size])
  }
})

test('Beta status is visible before installation and in chat, with no native download', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.landing-beta')).toContainText('Masih dalam tahap pengembangan')
  await expect(page.locator('.landing-beta .beta-badge')).toBeInViewport()
  await page.goto('/chat')
  await expect(page.locator('.desk-foot .beta-badge')).toHaveText('Beta')
  await expect(page.locator('.desk-foot')).toContainText('masih dalam tahap pengembangan')
  await page.goto('/pasang')
  await expect(page.locator('.install-beta')).toContainText('NURZA Desktop masih dalam tahap pengembangan')
  await page.getByRole('button', { name: /English/ }).click()
  await expect(page.locator('.install-beta')).toContainText('NURZA Desktop is still in development')
  await expect(page.locator('a[download], a[href$=".dmg"], a[href$=".exe"]')).toHaveCount(0)
  await page.goto('/pembaruan')
  await expect(page.getByRole('heading', { name: 'NURZA Beta is still in development' })).toBeVisible()
  await page.goto('/')
  await expect(page.locator('.landing-beta')).toContainText('Still in development')
})

test('Desktop Beta explains the native folder permission, undo and CLI history in both languages', async ({ page }) => {
  await page.goto('/pasang')
  const guide = page.locator('.install-beta')
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({width, height:780})
    const link = guide.getByRole('link', { name: 'Panduan Desktop Beta', exact: true })
    await expect(link).toBeVisible()
    const layout = await link.evaluate((a) => {
      const bounds = a.getBoundingClientRect()
      const parent = a.parentElement!.getBoundingClientRect()
      return {
        height: bounds.height,
        centerOffset: Math.abs(bounds.x + bounds.width / 2 - (parent.x + parent.width / 2)),
        trailing: parent.bottom - bounds.bottom,
      }
    })
    expect(layout.height).toBeGreaterThanOrEqual(44)
    expect(layout.centerOffset).toBeLessThan(1)
    expect(layout.trailing).toBeLessThan(1)
  }
  await page.setViewportSize({width:390, height:844})
  await guide.getByRole('link').click()
  await expect(page).toHaveURL(/\/docs\/desktop$/)
  await expect(page.getByRole('heading', {level:1})).toHaveText('NURZA Desktop Beta')
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://nurza.ai.id/docs/desktop')
  const content=page.locator('main.guide-main')
  await expect(content).toContainText('Belum ada penginstal native')
  await expect(content).toContainText('Izinkan semua edit tugas ini')
  await expect(content).toContainText('Satu sesi dapat mencakup beberapa tugas')
  const source=content.getByRole('link',{ name:/GitHub/ })
  await expect(source).toHaveAttribute('href', 'https://github.com/yourboomax/nurza-community/tree/main/desktop')
  await expect(source).toHaveAttribute('rel',/noreferrer/)
  const screenshot=page.locator('.guide-desktop img')
  await screenshot.scrollIntoViewIfNeeded()
  await expect.poll(()=>screenshot.evaluate((img: HTMLImageElement)=>img.naturalWidth)).toBe(1220)
  const fullSize = content.getByRole('link', {name:/ukuran penuh di tab baru/})
  await expect(fullSize).toHaveAttribute('href', (await screenshot.getAttribute('src'))!)
  await expect(fullSize).toHaveAttribute('rel', /noreferrer/)
  const [example] = await Promise.all([page.waitForEvent('popup'), fullSize.click()])
  await expect.poll(() => example.locator('img').first().evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBe(1220)
  expect(await example.evaluate(() => window.opener === null)).toBe(true)
  await example.close()
  await expect(page).toHaveURL(/\/docs\/desktop$/)
  await expect(page.locator('a[download],a[href$=".dmg"],a[href$=".exe"]')).toHaveCount(0)
  await page.getByRole('button', { name: /English/ }).click()
  await expect(content).toContainText('no public native installer')
  await expect(content.getByRole('link',{name:/full-size example in a new tab/})).toBeVisible()
  await expect(content).toContainText('Commands and MCP tools still require separate approval')
  await page.setViewportSize({width:320,height:740})
  expect(await page.locator('.reader').evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true)
  const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()
  expect(result.violations.map(x=>x.id)).toEqual([])
  await content.locator('.guide-related a[href="/docs/terminal"]').click()
  await expect(content).toContainText('Allow all edits for one task')
  await expect(content).toContainText('Continue a task with /resume')
  await expect(content).toContainText('NURZA_NO_HISTORY=1')
  await page.getByRole('button',{name:/Indonesia/}).click()
  await expect(content).toContainText('Edit dan Otomatis kembali ke Tanya dulu')
})
