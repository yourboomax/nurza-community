// These checks use the production UI and a deterministic IPC peer. The Rust
// smoke test separately drives WKWebView and the real local folder worker.
import { chromium, webkit, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { preview } from 'vite'
import { fileURLToPath } from 'node:url'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const assets = fileURLToPath(new URL('../dist', import.meta.url))
const server = await preview({
  configFile: false,
  root: fileURLToPath(new URL('../', import.meta.url)),
  build: { outDir: assets },
  preview: { host: '127.0.0.1', port: 0 },
})
const origin = 'http://127.0.0.1:' + server.httpServer.address().port
const captures = process.env.NURZA_UI_CAPTURE
if (captures) await mkdir(captures, { recursive: true })
const project = {
  name: 'Taman Jambi',
  path: '~/Proyek/Taman Jambi',
  sandbox: true,
  changed: [],
  undo: [],
}
const init = () => {
  const handlers = new Map()
  window.actions = []
  window.__TAURI_INTERNALS__ = {
    transformCallback(fn) {
      const id = handlers.size + 1
      handlers.set(id, fn)
      return id
    },
    unregisterCallback(id) {
      handlers.delete(id)
    },
    async invoke(name, args) {
      if (name === 'subscribe') {
        let index = 0
        window.report = (...events) =>
          events.forEach((message) => handlers.get(args.events.id)({ message, index: index++ }))
        window.report({ type: 'state', folder: null, connected: true })
        return
      }
      if (name !== 'workspace') throw new Error('unexpected command')
      window.actions.push(args.action)
    },
  }
}

async function check(type, width, height, colorScheme) {
  const base = type.name() + '-' + width
  const browser = await type.launch(
    type === chromium ? { channel: process.env.CI ? 'chromium' : 'chrome' } : {},
  )
  try {
    const context = await browser.newContext({
      viewport: { width, height },
      colorScheme,
      reducedMotion: 'reduce',
    })
    await context.addInitScript(init)
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    const external = []
    await page.route('**/*', (route) => {
      if (new URL(route.request().url()).origin === origin) return route.continue()
      external.push(route.request().url())
      return route.abort()
    })
    const report = async (...events) => page.evaluate((messages) => window.report(...messages), events)
    const actions = async (type) =>
      page.evaluate((kind) => window.actions.filter((action) => action.type === kind), type)
    const last = async (type) => (await actions(type)).at(-1)
    const button = (name) => page.getByRole('button', { name, exact: true })
    const idle = { type: 'idle', ok: true, stopped: false }
    const state = { type: 'state', folder: project, connected: true }
    const shot = async (view) => {
      await page.evaluate(() => document.fonts.ready)
      if (captures)
        await page.screenshot({
          path: captures + '/' + base + '-' + view + '.png',
          animations: 'disabled',
        })
      const overflow = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            'body,main,.bar,.work,.status,.tools,.welcome,.modal-content,.timeline,.thread',
          ),
        ]
          .filter((e) => e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.className || e.tagName),
      )
      assert.deepEqual(overflow, [], base + ' ' + view + ' overflow: ' + overflow)
    }
    const a11y = async (view) => {
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze()
      const issues = result.violations.map((r) => [
        r.id,
        r.nodes.map((n) => [n.target, n.failureSummary]).slice(0, 2),
      ])
      assert.deepEqual(issues, [], base + ' ' + view + ' ' + JSON.stringify(issues))
    }
    const openSidebar = async () => {
      if (!(await page.locator('aside').count())) await button('Tampilkan panel').click()
    }
    const escape = async () => page.keyboard.press('Escape')
    const dialog = page.locator('dialog[open]')
    const draft = page.getByRole('textbox', { name: 'Tugas untuk NURZA' })
    await page.goto(origin + '/workspace.html')
    await expect(button('Pilih folder proyek')).toBeEnabled()
    await shot('welcome')
    await a11y('welcome')
    await button('Pilih folder proyek').click()
    assert.deepEqual(await last('pick'), { type: 'pick' })
    await report({ type: 'review', id: 1, detail: { kind: 'folder', path: project.path } })
    await expect(dialog).toContainText('Izinkan akses')
    await escape()
    await expect(dialog).toHaveCount(0)
    assert.deepEqual(await last('answer'), { type: 'answer', id: 1, allow: false })
    await report(idle)
    await button('Pilih folder proyek').click()
    await report({ type: 'review', id: 2, detail: { kind: 'folder', path: project.path } })
    await button('Izinkan folder').click()
    assert.equal((await last('answer')).allow, true)
    await report(
      { type: 'clear', folderChanged: true },
      {
        type: 'files',
        files: [
          'src/sum.js',
          'src/app.js',
          'src/components/Navigation.tsx',
          'tests/sum.test.js',
          'index.html',
          'package.json',
          'README.md',
        ],
      },
      state,
      idle,
    )
    await expect(draft).toBeVisible()
    await shot('project')
    await a11y('project')
    await draft.fill('/')
    await expect(page.getByRole('option', { name: /usage/ })).toHaveAttribute('aria-selected', 'true')
    await draft.press('ArrowDown')
    await expect(page.getByRole('option', { name: /folder/ })).toHaveAttribute('aria-selected', 'true')
    await draft.press('Tab')
    await expect(draft).toHaveValue('/folder')
    await escape()
    await expect(draft).toHaveValue('')
    await draft.fill('/')
    await draft.press('Enter')
    await expect(dialog).toContainText('Memuat pemakaian')
    await report({ type: 'usage', text: 'Pemakaian akun · WIB' })
    await expect(dialog.locator('.usage')).toBeVisible()
    await escape()
    await expect(dialog).toHaveCount(0)
    await draft.fill('/preview')
    await draft.press('Enter')
    await expect(dialog).toContainText('Pratinjau lokal')
    await expect(dialog).toContainText('Laravel, React')
    await shot('preview-start')
    await a11y('preview-start')
    await button('Mulai pratinjau').click()
    assert.deepEqual(await last('startPreview'), { type: 'startPreview', mode: 'ask' })
    await report({
      type: 'review',
      id: 71,
      detail: {
        kind: 'agent',
        question: 'Jalankan pratinjau di proyek asli pada 127.0.0.1?',
        items: [
          {
            kind: 'command',
            command: 'php artisan serve --host 127.0.0.1 --port 12345 --no-reload --tries=1\nnode node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173 --strictPort',
            reason: 'Kode proyek dapat membaca .env dan mengakses basis data dengan izin akunmu.',
            elevated: true,
          },
        ],
      },
    })
    await expect(dialog).toContainText('php artisan serve')
    await expect(dialog).toContainText('vite/bin/vite.js')
    await shot('preview-approval')
    await a11y('preview-approval')
    await button('Izinkan akses penuh sekali').click()
    assert.deepEqual(await last('answer'), { type: 'answer', id: 71, allow: true })
    const live = {
      ...state,
      folder: { ...project, site: 'http://127.0.0.1:12345/', framework: 'Laravel · Vite' },
    }
    await report(live, idle)
    await expect(dialog).toContainText('http://127.0.0.1:12345/')
    await expect(dialog).toContainText('Laravel · Vite')
    await expect(button('Perbarui')).toHaveCount(0)
    await shot('preview-ready')
    await a11y('preview-ready')
    await button('Lihat log').click()
    assert.deepEqual(await last('previewLogs'), { type: 'previewLogs' })
    await report({ type: 'previewLogs', text: 'Log pratinjau lokal\nServer siap' }, live, idle)
    await expect(dialog).toContainText('Server siap')
    await escape()
    await draft.fill('/preview status')
    await draft.press('Enter')
    await button('Buka di browser').click()
    assert.deepEqual(await last('openPreview'), { type: 'openPreview' })
    await report(live, idle)
    await draft.fill('/preview status')
    await draft.press('Enter')
    await expect(dialog).toContainText('http://127.0.0.1:12345/')
    await button('Hentikan pratinjau').click()
    assert.deepEqual(await last('stopPreview'), { type: 'stopPreview' })
    await report(state, idle)
    await expect(dialog).toHaveCount(0)
    await report({ ...state, folder: { ...project, site: 'http://127.0.0.1:12346/' } })
    await draft.fill('/preview status')
    await draft.press('Enter')
    await expect(button('Perbarui')).toBeVisible()
    await expect(button('Lihat log')).toHaveCount(0)
    await escape()
    await report(state)
    await draft.fill('/preview logs')
    await draft.press('Enter')
    assert.deepEqual(await last('previewLogs'), { type: 'previewLogs' })
    await report({ type: 'previewLogs', text: 'Laravel demo log' }, idle)
    await expect(dialog).toContainText('Laravel demo log')
    await shot('preview-log')
    await a11y('preview-log')
    await escape()
    await draft.fill('/folder /private/example')
    await draft.press('Enter')
    await expect(page.getByRole('alert')).toContainText('tanpa jalur')
    assert.equal((await actions('task')).length, 0)
    await button('Tutup pesan').click()
    await draft.fill('Draf yang belum dikirim')
    await escape()
    await expect(draft).toHaveValue('Draf yang belum dikirim')
    await openSidebar()
    await button('Pemakaian akun').click()
    await expect(dialog).toContainText('Memuat pemakaian')
    await escape()
    await report({ type: 'usage', text: 'LATE_PRIVATE' })
    await expect(dialog).toHaveCount(0)
    await expect(draft).toHaveValue('Draf yang belum dikirim')
    assert.equal((await actions('stop')).length, 0)
    await openSidebar()
    await page.locator('.filelist button').first().click()
    assert.deepEqual(await last('preview'), { type: 'preview', index: 0 })
    await report(
      {
        type: 'preview',
        name: 'src/sum.js',
        text: '1 | const x = "<img src=https://example.invalid/injection>";',
      },
      idle,
    )
    await expect(dialog).toContainText('<img src=')
    await expect(dialog.locator('img')).toHaveCount(0)
    await escape()
    await expect(draft).toHaveValue('Draf yang belum dikirim')
    await draft.fill('/effort high')
    await draft.press('Enter')
    await expect(page.getByLabel('Penalaran')).toHaveValue('high')
    await draft.fill('Perbaiki fungsi penjumlahan dan jalankan tesnya.')
    await draft.press('Enter')
    await expect(button('Hentikan tugas')).toBeVisible()
    assert.deepEqual(await last('task'), {
      type: 'task',
      text: 'Perbaiki fungsi penjumlahan dan jalankan tesnya.',
      effort: 'high',
      mode: 'ask',
      mcp: false,
    })
    await report(
      {
        type: 'plan',
        steps: [
          ['Baca kode dan tes terkait', 'completed'],
          ['Perbaiki fungsi penjumlahan', 'in_progress'],
          ['Jalankan tes', 'pending'],
        ],
      },
      { type: 'note', text: 'Membaca src/sum.js' },
      { type: 'text', text: 'Fungsi `sum` mengurangi kedua nilai. Saya akan mengganti operatornya.' },
      { type: 'textEnd' },
    )
    await draft.fill('/')
    await draft.press('Escape')
    await expect(page.getByRole('listbox')).toHaveCount(0)
    assert.equal((await actions('stop')).length, 0)
    await draft.fill('Cek juga angka negatif')
    await openSidebar()
    await button('Pemakaian akun').click()
    await report({ type: 'usage', text: 'Pemakaian akun · WIB\nLangkah agen · 1 jam: 2/300' })
    await expect(dialog).toContainText('2/300')
    await escape()
    await expect(dialog).toHaveCount(0)
    await expect(button('Hentikan tugas')).toBeVisible()
    assert.equal((await actions('stop')).length, 0)
    await expect(draft).toHaveValue('Cek juga angka negatif')
    const detail = {
      kind: 'agent',
      question: 'Izinkan perubahan ini?',
      items: [
        {
          kind: 'change',
          action: 'edit',
          name: 'src/sum.js',
          bytes: 42,
          lines: [
            ['@', 'baris 1'],
            [' ', 'export function sum(a, b) {'],
            ['-', '  return a - b;'],
            ['+', '  return a + b;'],
            [' ', '}'],
          ],
        },
      ],
    }
    // A review that arrives during a slow usage fetch must wait behind Usage.
    await openSidebar()
    await button('Pemakaian akun').click()
    const answerCount = (await actions('answer')).length
    await report({ type: 'review', id: 3, detail, editable: true })
    await expect(dialog).toHaveCount(1)
    await expect(dialog).toContainText('Ada permintaan izin')
    await expect(dialog.locator('.diff')).toHaveCount(0)
    await page.keyboard.down('Escape')
    await expect(dialog.locator('.diff')).toBeVisible()
    for (const key of ['Enter', ' ']) {
      const cancelled = await dialog
        .locator('.primary')
        .evaluate(
          (button, key) =>
            !button.dispatchEvent(
              new KeyboardEvent('keydown', { key, repeat: true, bubbles: true, cancelable: true }),
            ),
          key,
        )
      assert.equal(cancelled, true)
    }
    await page.keyboard.down('Escape')
    await page.keyboard.up('Escape')
    await report({ type: 'usage', text: 'LATE_PRIVATE' })
    await expect(dialog).not.toContainText('LATE_PRIVATE')
    assert.equal((await actions('answer')).length, answerCount)
    assert.equal((await actions('stop')).length, 0)
    await expect(draft).toHaveValue('Cek juga angka negatif')
    await expect(dialog.locator('.add')).toContainText('a + b')
    await shot('edit')
    await a11y('edit')
    await escape()
    await expect(dialog).toHaveCount(0)
    assert.deepEqual(await last('answer'), { type: 'answer', id: 3, allow: false })
    assert.equal((await actions('stop')).length, 0)
    await report({ type: 'review', id: 4, detail, editable: true })
    await button('Izinkan semua edit tugas ini').click()
    assert.deepEqual(await last('allowTaskEdits'), { type: 'allowTaskEdits', id: 4 })
    await report({
      type: 'review',
      id: 5,
      detail: {
        kind: 'agent',
        question: 'Jalankan perintah?',
        items: [
          { kind: 'command', command: 'npm test', reason: 'Periksa tes penjumlahan', elevated: true },
        ],
      },
    })
    await expect(dialog).toContainText('Akses penuh perangkat')
    await expect(button('Izinkan semua edit tugas ini')).toHaveCount(0)
    await escape()
    assert.deepEqual(await last('answer'), { type: 'answer', id: 5, allow: false })
    await report(
      {
        type: 'text',
        text: '[link](https://example.invalid/) ![x](https://example.invalid/x) <script>throw 1</script>',
      },
      { type: 'textEnd' },
    )
    await expect(page.locator('.answer .prose a,.answer .prose img,.answer .prose script')).toHaveCount(
      0,
    )
    if (width < 860) {
      await openSidebar()
      await escape()
      await expect(page.locator('aside')).toHaveCount(0)
      assert.equal((await actions('stop')).length, 0)
    }
    await page.keyboard.down('Escape')
    await page.keyboard.down('Escape')
    await page.keyboard.up('Escape')
    await escape()
    assert.equal((await actions('stop')).length, 1)
    await report(
      { ...state, folder: { ...project, changed: ['src/sum.js'], undo: ['src/sum.js'] } },
      { ...idle, stopped: true, ok: false },
    )
    await expect(page.locator('.timeline')).toContainText('Tugas dihentikan')
    await expect(draft).toHaveValue('Cek juga angka negatif')
    await escape()
    assert.equal((await actions('stop')).length, 1)
    await button('Urungkan perubahan sesi terakhir').click()
    await report({ type: 'review', id: 6, detail: { kind: 'undo', names: ['src/sum.js'] } })
    await expect(dialog).toContainText('Urungkan perubahan satu sesi?')
    await escape()
    await expect(dialog).toHaveCount(0)
    assert.deepEqual(await last('answer'), { type: 'answer', id: 6, allow: false })
    await report(idle)
    await page.getByLabel('Izin agen').selectOption('plan')
    await draft.fill('Pelajari proyek')
    await draft.press('Enter')
    assert.equal((await last('task')).mode, 'plan')
    await report({ type: 'text', text: 'Hasil pemeriksaan kode.' }, { type: 'textEnd' }, state, idle)
    await button('Tutup folder').click()
    await dialog.locator('button.primary').click()
    await report(
      { type: 'clear', folderChanged: true },
      { type: 'files', files: [] },
      { ...state, folder: null },
      idle,
    )
    await expect(button('Pilih folder proyek')).toBeEnabled()
    await expect(page.locator('body')).not.toContainText('LATE_PRIVATE')
    assert.deepEqual(errors, [])
    assert.deepEqual(external, [])
    console.log('OK', base, colorScheme, 'permissions · drafts · usage · stop · project')
  } finally {
    await browser.close()
  }
}
try {
  for (const type of [chromium, webkit]) {
    for (const size of [
      [1220, 810, 'light'],
      [580, 510, 'dark'],
    ])
      await check(type, ...size)
  }
} finally {
  await server.close()
}
