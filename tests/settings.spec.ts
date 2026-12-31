import { expect, test, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'

test.beforeEach(async ({ context, baseURL }) => {
  await context.route('**/*', (route) =>
    new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort(),
  )
})
async function register(page: Page) {
  await page.goto('/daftar')
  await page.getByLabel('Nama panggilan').fill('Nadia')
  await page.getByLabel('Email', { exact: true }).fill(randomUUID() + '@example.com')
  await page.getByRole('button', { name: 'Lanjutkan', exact: true }).click()
  await page.getByRole('link', { name: 'Buka tautan uji' }).click()
  await page.getByRole('button', { name: 'Konfirmasi dan lanjutkan' }).click()
  await page.getByText('Lewati', { exact: true }).click()
  await expect(page.getByLabel('Alat, Otomatis')).toBeVisible()
}
async function menu(page: Page) {
  await expect(page.locator('#set-title')).toBeVisible()
  const toggle = page.getByRole('button', { name: /Buka menu pengaturan|Open settings menu/ })
  if (await toggle.isVisible()) await toggle.click()
  const nav = page.getByRole('navigation', { name: /Pengaturan|Settings/ })
  await expect(nav).toBeVisible()
  return nav
}
async function section(page: Page, name: string) {
  const nav = await menu(page)
  await nav.getByRole('button', { name, exact: true }).click()
  await expect(page.locator('#set-title')).toHaveText(name)
}
async function edit(page: Page, label: string, value: string) {
  await page.getByRole('button', { name: 'Ubah ' + label }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('textbox').fill(value)
  await dialog.getByRole('button', { name: 'Simpan', exact: true }).click()
  await expect(dialog).not.toBeVisible()
}

test('Guest settings keep the draft, theme and language, and can search both languages', async ({
  page,
}) => {
  await page.goto('/chat')
  const draft = page.getByLabel('Pesan untuk NURZA')
  await draft.fill('Draf yang belum dikirim')
  await page.locator('.desk-actions [aria-label="Pengaturan"]').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Akun')
  await edit(page, 'nama tampilan', 'Langit')
  await expect(page.locator('.set-identity strong')).toHaveText('Langit')
  await section(page, 'Umum')
  await page.getByLabel('Bahasa tampilan').selectOption('en')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  const nav = await menu(page)
  const search = nav.getByRole('searchbox')
  await search.fill('zzzz-test')
  await expect(nav.getByRole('status')).toContainText('No matching settings')
  await search.press('Escape')
  await expect(search).toHaveValue('')
  await search.fill('warna aksen')
  await search.press('Enter')
  await expect(page.locator('#set-title')).toHaveText('Appearance')
  await page.getByRole('button', { name: 'Light', exact: true }).click()
  await page.getByRole('button', { name: 'Blue', exact: true }).click()
  await page.getByLabel('Chat text size').selectOption('large')
  await page.getByRole('switch', { name: 'Interface animations' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce')
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/chat$/)
  await expect(page.getByLabel('Message NURZA')).toHaveValue('Draf yang belum dikirim')
  await expect(page.locator('.desk-actions [aria-label="Settings"]')).toBeVisible()
  await page.goto('/pengaturan/tampilan')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Appearance')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'blue')
  await expect(page.locator('html')).toHaveAttribute('data-chat-text', 'large')
  await section(page, 'Account')
  await expect(page.locator('.set-identity strong')).toHaveText('Langit')
  await expect(page.getByRole('button', { name: 'Edit photo' })).toHaveCount(0)
})

test('Profile edits, photo validation and personalization survive reload without browser persistence', async ({
  page,
}) => {
  await register(page)
  const open = page.getByLabel('Buka sidebar')
  if (await open.isVisible()) await open.click()
  await page.getByTitle('Menu pengguna').click()
  const avatar = await page.locator('.profile-summary .account-avatar').boundingBox()
  expect(avatar?.width).toBeGreaterThan(24)
  expect(avatar?.width).toBe(avatar?.height)
  await page.locator('.profile-popup').getByRole('button', { name: 'Profil', exact: true }).click()
  await expect(page.locator('#set-title')).toHaveText('Profil')
  await page.getByRole('button', { name: 'Ubah nama pengguna' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('textbox').fill('nama tidak valid')
  await dialog.getByRole('button', { name: 'Simpan' }).click()
  await expect(dialog.getByRole('alert')).toContainText('3–32')
  await dialog.getByRole('textbox').fill('Rimba_27')
  await dialog.getByRole('button', { name: 'Simpan' }).click()
  await expect(page.locator('.set-identity p')).toHaveText('@rimba_27')
  await edit(page, 'nama tampilan', 'Nadia Putri')
  const picture = await page.locator('.set-identity .account-avatar').screenshot()
  await page.getByRole('button', { name: 'Ubah foto' }).click()
  const file = dialog.locator('input[type=file]')
  await file.setInputFiles({
    name: 'test.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg/>'),
  })
  await expect(dialog.getByRole('alert')).toContainText('WebP')
  await file.setInputFiles({ name: 'avatar.png', mimeType: 'image/png', buffer: picture })
  await expect(dialog.locator('img')).toHaveAttribute('src', /^data:image\/jpeg;base64,/)
  await dialog.getByRole('button', { name: 'Simpan' }).click()
  await expect(page.locator('.set-identity img')).toBeVisible()
  await section(page, 'Personalisasi')
  const toggle = page.getByRole('switch', { name: 'Gunakan personalisasi' })
  await expect(toggle).not.toBeChecked()
  await toggle.click()
  await expect(toggle).toBeChecked()
  await page.getByLabel('Gaya dan nada dasar').selectOption('concise')
  await expect(page.getByLabel('Gaya dan nada dasar')).toHaveValue('concise')
  await edit(page, 'nama panggilan', 'Rimba')
  await page.getByRole('button', { name: 'Ubah instruksi khusus' }).click()
  await dialog.getByRole('textbox').fill('private@example.com')
  await dialog.getByRole('button', { name: 'Simpan' }).click()
  await expect(dialog.getByRole('alert')).toContainText('sensitif')
  await dialog.getByRole('textbox').fill('Jelaskan memakai contoh ilustrasi.')
  await dialog.getByRole('button', { name: 'Simpan' }).click()
  await expect(dialog).not.toBeVisible()
  await page.reload()
  await expect(toggle).toBeChecked()
  await expect(page.getByLabel('Gaya dan nada dasar')).toHaveValue('concise')
  await expect(page.getByRole('button', { name: 'Ubah instruksi khusus' })).toContainText(
    'contoh ilustrasi',
  )
  await expect(page.getByRole('button', { name: 'Ubah nama panggilan' })).toContainText('Rimba')
  await section(page, 'Akun')
  await expect(page.locator('.set-identity img')).toBeVisible()
  await expect(page.locator('.set-identity strong')).toHaveText('Nadia Putri')
  await page.getByRole('button', { name: 'Ubah foto' }).click()
  await dialog.getByRole('button', { name: 'Hapus foto' }).click()
  await dialog.getByRole('button', { name: 'Biru' }).click()
  await dialog.getByRole('button', { name: 'Simpan' }).click()
  await expect(page.locator('.set-identity .account-avatar')).toHaveAttribute('data-color', 'ocean')
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toMatch(
    /rimba_27|contoh ilustrasi|data:image\/jpeg|Nadia Putri/,
  )
})

test('A stale tab cannot overwrite an updated profile', async ({ page, context }) => {
  await register(page)
  await page.goto('/settings/account')
  await page.getByRole('button', { name: 'Ubah nama tampilan' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('textbox').fill('Versi lama')
  const other = await context.newPage()
  await other.goto('/settings/profile')
  await edit(other, 'nama tampilan', 'Versi baru')
  await page.bringToFront()
  await expect(page.locator('.set-identity strong')).toHaveText('Versi baru')
  await dialog.getByRole('button', { name: 'Simpan' }).click()
  await expect(dialog.getByRole('alert')).toContainText('Profil berubah')
  await dialog.getByRole('button', { name: 'Muat ulang profil' }).click()
  await expect(dialog).not.toBeVisible()
  await page.reload()
  await expect(page.locator('.set-identity strong')).toHaveText('Versi baru')
  await other.close()
})

test('Archive, export and restore chats while preserving temporary chat privacy', async ({ page }) => {
  await page.goto('/chat')
  const message = page.getByLabel('Pesan untuk NURZA')
  await message.fill('Jelaskan warna langit')
  await page.getByLabel('Kirim pesan').click()
  await expect(page.locator('.bot .message-actions')).toBeVisible()
  await page.locator('.desk-actions [aria-label="Pengaturan"]').click()
  await section(page, 'Kontrol data')
  const dialog = page.getByRole('dialog')
  await page.getByRole('button', { name: 'Arsipkan semua', exact: true }).click()
  await dialog.getByRole('button', { name: 'Arsipkan', exact: true }).click()
  await page.reload()
  await expect(page.getByRole('link', { name: /Kelola · 1/ })).toBeVisible()
  await page.getByRole('button', { name: 'Ekspor', exact: true }).click()
  const download = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'Unduh JSON' }).click()
  const data = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  expect(data.chats).toHaveLength(1)
  expect(data.chats[0].archived).toBe(true)
  expect(data.chats[0].entries[0].body).toBe('Jelaskan warna langit')
  await page.getByRole('link', { name: /Kelola · 1/ }).click()
  await page.getByRole('button', { name: 'Pulihkan' }).click()
  await expect(page.getByText(/Belum ada arsip/)).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByLabel('Chat sementara', { exact: true }).click()
  await message.fill('Pertanyaan pribadi')
  await page.locator('.desk-actions [aria-label="Pengaturan"]').click()
  await section(page, 'Kontrol data')
  await expect(page.getByRole('main')).toContainText('Kembali ke riwayat')
  await expect(page.getByRole('button', { name: 'Ekspor' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByLabel('Chat sementara', { exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(message).toHaveValue('Pertanyaan pribadi')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Pertanyaan pribadi')
})

test('English settings include device, memory, file and data actions', async ({ page }) => {
  await register(page)
  await page.goto('/settings/general')
  await page.getByLabel('Bahasa tampilan').selectOption('en')
  await section(page, 'Security and login')
  const dialog = page.getByRole('dialog')
  const close = () => dialog.getByRole('button', { name: 'Close', exact: true }).click()
  await page.getByRole('button', { name: 'Manage devices' }).click()
  await expect(dialog).toHaveAccessibleName('Active sessions')
  await expect(dialog).toContainText('This device')
  await close()
  await page.getByRole('button', { name: 'Log out', exact: true }).click()
  await expect(dialog).toHaveAccessibleName('Log out of NURZA?')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await section(page, 'Personalization')
  await page.getByRole('button', { name: 'Memory and offline access' }).click()
  await expect(dialog.getByLabel('Automatic memory')).toBeVisible()
  await dialog.getByLabel('Automatic memory').selectOption('off')
  await expect(dialog.getByRole('status')).toContainText('Existing notes')
  await close()
  await section(page, 'Connections')
  await page.getByRole('button', { name: 'Connect CLI' }).click()
  await expect(dialog.getByLabel('Code from CLI')).toBeVisible()
  await close()
  await section(page, 'NURZA storage')
  const meter = page.locator('main progress')
  await expect(meter).toHaveAttribute('value', '0')
  await page.getByRole('button', { name: 'Manage files' }).click()
  await dialog.getByLabel('Choose a file for your account').setInputFiles({
    name: 'sample.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Sample'),
  })
  await dialog.getByRole('button', { name: 'Save to account' }).click()
  await expect(dialog.getByRole('meter')).toHaveAttribute('value', '6')
  await close()
  await expect(meter).toHaveAttribute('value', '6')
  await section(page, 'Data controls')
  await page.getByRole('button', { name: 'Details', exact: true }).click()
  await expect(dialog).toHaveAccessibleName('Privacy')
  await dialog.getByText('How data is used', { exact: true }).click()
  await expect(dialog).toContainText('If you enable personalization')
  await close()
  await section(page, 'Account')
  await page.getByRole('button', { name: 'Delete account' }).click()
  await expect(dialog.getByRole('button', { name: 'Delete account' })).toBeDisabled()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.locator('.set-identity strong')).toHaveText('Nadia')
})

test('The original of an unsent attachment survives visiting Settings and can be reused from Storage', async ({
  page,
}) => {
  await register(page)
  const message = page.getByLabel('Pesan untuk NURZA')
  await message.fill('Draf contoh')
  await page.getByLabel('Tambah berkas', { exact: true }).setInputFiles({
    name: 'draft.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Berkas uji lokal'),
  })
  const save = page.getByLabel('Simpan draft.txt ke akun')
  await expect(save).toBeVisible()
  const settings = page.locator('.desk-actions [aria-label="Pengaturan"]')
  await settings.click()
  await expect(page.locator('#set-title')).toHaveText('Akun')
  await page.keyboard.press('Escape')
  await expect(message).toHaveValue('Draf contoh')
  await save.click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Simpan ke akun' }).click()
  await expect(dialog.getByRole('listitem')).toContainText('draft.txt')
  await dialog.getByRole('button', { name: 'Tutup', exact: true }).click()
  await page.getByLabel('Lepas draft.txt').click()
  await settings.click()
  await section(page, 'Penyimpanan NURZA')
  await page.getByRole('button', { name: 'Kelola berkas' }).click()
  await dialog.getByRole('button', { name: 'Lampirkan draft.txt' }).click()
  await expect(page).toHaveURL(/\/chat$/)
  await expect(message).toHaveValue('Draf contoh')
  await expect(page.getByLabel('Lepas draft.txt')).toBeVisible()
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(
    'Berkas uji lokal',
  )
})

test('Device controls update the actual available tools and message payload', async ({ page }) => {
  await page.goto('/settings/family')
  await page.getByRole('switch', { name: 'Pencarian web' }).click()
  await page.getByRole('switch', { name: 'Pembuatan gambar' }).click()
  await page.getByRole('switch', { name: 'Samarkan riwayat di sidebar' }).click()
  await section(page, 'Keyboard')
  await page.getByLabel('Kirim pesan').selectOption('control')
  await page.keyboard.press('Escape')
  await page.getByLabel('Alat, Otomatis').click()
  await expect(page.locator('.tool-menu.tools')).toContainText('Reasoning')
  await expect(page.locator('.tool-menu.tools')).not.toContainText(/Riset|Buat gambar|Tambahkan tautan/)
  await page.keyboard.press('Escape')
  const input = page.getByLabel('Pesan untuk NURZA')
  await input.fill('Contoh pertanyaan uji')
  await input.press('End')
  await input.press('Enter')
  await expect(input).toHaveValue('Contoh pertanyaan uji\n')
  const sending = page.waitForRequest(
    (req) => req.url().endsWith('/api/chat') && req.method() === 'POST',
  )
  await input.press('Control+Enter')
  expect((await sending).postDataJSON()).toMatchObject({ noWeb: true, noImages: true })
  await expect(page.locator('.bot .message-actions')).toBeVisible()
  const open = page.getByLabel('Buka sidebar')
  if (await open.isVisible()) await open.click()
  await expect(page.locator('.history')).toContainText('Percakapan')
  await expect(page.locator('.history')).not.toContainText('Contoh pertanyaan uji')
})

test('Keyboard search finds the profile and Help only links to available pages', async ({ page }) => {
  await page.goto('/settings/general')
  await expect(page.locator('#set-title')).toHaveText('Umum')
  await page.keyboard.press('/')
  const search = page.getByRole('searchbox')
  await expect(search).toBeFocused()
  const updates = page.getByRole('link', { name: 'Pembaruan', exact: true })
  await expect(page.getByRole('link', { name: 'Panduan NURZA' })).toHaveAttribute('href', '/docs')
  if (existsSync(new URL('../src/pages/Updates.tsx', import.meta.url))) {
    await expect(updates).toHaveAttribute('href', '/pembaruan')
    await expect(updates).toHaveAttribute('rel', 'noopener noreferrer')
  } else {
    await expect(updates).toHaveCount(0)
  }
  await search.fill('ganti nama pengguna')
  await search.press('ArrowDown')
  const profile = page.getByRole('button', { name: 'Tamu', exact: true })
  await expect(profile).toBeFocused()
  await profile.press('ArrowUp')
  await expect(search).toBeFocused()
  await search.fill('edit profile')
  await search.press('Enter')
  await expect(page.locator('#set-title')).toHaveText('Profil')
  await expect(page.getByRole('button', { name: /Ubah nama tampilan/ })).toBeVisible()
})

test.describe('Account usage fixtures', () => {
  // Use Playwright's request interception for this scenario. Other settings tests run with the worker.
  test.use({ serviceWorkers: 'block' })
  test('Usage separates estimates from reported tokens, validates data and respects the active account', async ({
    page,
  }) => {
    const counts = {
      requests: 17,
      tokens: 1234,
      estimatedTokens: 56,
      unreported: 2,
      failed: 1,
      stopped: 0,
    }
    const monthly = {
      requests: 58,
      tokens: 2345,
      estimatedTokens: 175,
      unreported: 6,
      failed: 3,
      stopped: 2,
    }
    const fixture = {
      today: counts,
      month: monthly,
      breakdown: [
        { ...counts, channel: 'agent', effort: 'high' },
        {
          requests: 41,
          tokens: 1111,
          estimatedTokens: 119,
          unreported: 4,
          failed: 2,
          stopped: 2,
          channel: 'web',
          effort: 'other',
        },
      ],
      limits: {
        hour: { used: 4, limit: 300, resetAt: null },
        day: { used: 17, limit: 1200, resetAt: Date.UTC(2026, 11, 31, 17, 0) },
      },
    }
    let owner = ''
    let hits = 0
    let mode = 'normal'
    await page.context().route('**/api/account/usage', async (route) => {
      const req = route.request()
      owner = (await req.headerValue('x-nurza-account')) || ''
      hits++
      expect(req.method()).toBe('GET')
      // WebKit attaches HttpOnly cookies after the route handler runs.
      const cookies = await page.context().cookies(req.url())
      expect(cookies.some((cookie) => cookie.name === 'nurza_demo' && cookie.httpOnly)).toBe(true)
      expect(req.postData()).toBeNull()
      if (mode === 'unavailable') await route.fulfill({ status: 404, json: {} })
      else if (mode === 'bad')
        await route.fulfill({ json: { today: counts, month: { ...monthly, tokens: -1 } } })
      else if (mode === 'old')
        await route.fulfill({
          json: {
            today: { ...counts, estimatedTokens: undefined },
            month: { ...monthly, estimatedTokens: 0 },
            breakdown: [],
          },
        })
      else await route.fulfill({ json: fixture })
    })
    await page.goto('/settings/usage')
    await expect(page.getByText('Pesan tamu tersisa')).toBeVisible()
    expect(hits).toBe(0)
    await register(page)
    await page.goto('/settings/usage')
    const table = page.getByRole('table', { name: 'Pemakaian akun' })
    await expect(table).toBeVisible()
    const session = await page.request.get('/api/session', { headers: { 'X-Nurza': 'chat' } })
    expect(owner).toMatch(/^[0-9a-f-]{36}$/i)
    expect(owner).toBe((await session.json()).account.id)
    expect(hits).toBe(1)
    await expect(table.getByRole('row', { name: /Token dilaporkan/ }).getByRole('cell')).toHaveText([
      '1.234',
      '2.345',
    ])
    await expect(table.getByRole('row', { name: /Estimasi token/ }).getByRole('cell')).toHaveText([
      '56',
      '175',
    ])
    await expect(page.getByRole('heading', { name: 'Batas permintaan agen' })).toBeVisible()
    await expect(page.getByRole('progressbar', { name: 'Per jam' })).toHaveAttribute('value', '4')
    await expect(page.getByRole('progressbar', { name: 'Per hari' })).toHaveAttribute('max', '1200')
    await expect(page.locator('.set-usage-limit time')).toHaveCount(1)
    await expect(page.locator('.set-usage-limit time')).toHaveAttribute(
      'datetime',
      '2026-12-31T17:00:00.000Z',
    )
    const agent = page.locator('details').filter({ hasText: 'Agen · Tinggi' })
    await agent.locator('summary').click()
    await expect(agent.locator('dd')).toHaveText(['1.234', '56', '2', '1', '0'])
    await section(page, 'Umum')
    await page.getByLabel('Bahasa tampilan').selectOption('en')
    await section(page, 'Usage')
    await expect(page.getByRole('table', { name: 'Account usage' })).toContainText('1,234')
    mode = 'bad'
    await page.getByRole('button', { name: 'Refresh usage' }).click()
    await expect(page.getByRole('alert')).toContainText('Could not refresh usage.')
    mode = 'old'
    await page.getByRole('button', { name: 'Retry' }).click()
    await expect(page.getByRole('alert')).not.toBeVisible()
    await expect(page.getByText('Estimated tokens')).toHaveCount(0)
    await expect(page.getByText('Reported tokens')).toBeVisible()
    mode = 'unavailable'
    await page.getByRole('button', { name: 'Refresh usage' }).click()
    await expect(page.getByText(/This service does not provide/)).toBeVisible()
    await expect(page.getByRole('table')).toHaveCount(0)
    await expect(page.getByText('Saved chats', { exact: true })).toBeVisible()
  })
})
