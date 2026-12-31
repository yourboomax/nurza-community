// Debug-only WebKit integration with an in-memory model and a disposable project.
;(async () => {
  const waitFor = async (selector, includes = '') => {
    for (let i = 0; i < 160; i++) {
      const node = document.querySelector(selector)
      if (node && !node.disabled && node.textContent.includes(includes)) return node
      if (document.querySelector('[role=alert]')) throw Error('native request failed')
      await new Promise((resolve) => setTimeout(resolve, 40))
    }
    throw Error('timed out waiting for ' + selector)
  }
  const click = async (selector, includes) => (await waitFor(selector, includes)).click()
  const escape = () =>
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))
  const untilClosed = async () => {
    for (let i = 0; i < 60; i++) {
      if (!document.querySelector('dialog[open]')) return
      await new Promise((resolve) => setTimeout(resolve, 25))
    }
    throw Error('dialog is still open')
  }
  let step = 0
  try {
    step = 1
    await click('.choose')
    await waitFor('dialog[open] .path', 'Taman Jambi')
    escape()
    await untilClosed()
    step = 2
    await click('.choose')
    await click('dialog[open] .primary', 'Izinkan folder')
    const field = await waitFor('textarea')
    await waitFor('.filelist button[title="sum.js"]', 'sum.js')
    if (document.querySelector('.filelist').textContent.includes('.env')) throw Error('private file')
    step = 3
    const input = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set
    input.call(field, 'Perbaiki penjumlahan')
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await click('.bottom button', 'Pemakaian akun')
    await waitFor('dialog[open] .usage', 'Data uji lokal')
    escape()
    await untilClosed()
    if (field.value !== 'Perbaiki penjumlahan') throw Error('draft lost')
    step = 4
    await click('.send')
    await waitFor('dialog[open] .diff .remove', 'a - b')
    await waitFor('dialog[open] .diff .add', 'a + b')
    await click('dialog[open] .allow-edits', 'Izinkan semua edit tugas ini')
    await waitFor('dialog[open] .command', 'echo test')
    if (document.querySelector('dialog .allow-edits')) throw Error('command approval scope')
    escape()
    await untilClosed()
    step = 5
    await waitFor('.answer', 'Selesai menguji')
    await waitFor('.tabs button b', '3')
    await click('.filelist button[title="tests/sum.test.js"]')
    await waitFor('dialog[open] .preview', 'assert(sum')
    escape()
    await untilClosed()
    await click('.filelist button[title="sum.js"]', 'sum.js')
    await waitFor('dialog[open] .preview', 'a + b')
    escape()
    await untilClosed()
    step = 6
    await click('[aria-label="Urungkan perubahan sesi terakhir"]')
    await click('dialog[open] .primary', 'Urungkan perubahan')
    await untilClosed()
    await waitFor('.plan', '3 berkas dikembalikan')
    await click('.tabs button', 'Berkas')
    await click('.filelist button[title="sum.js"]', 'sum.js')
    await waitFor('dialog[open] .preview', 'a - b')
    escape()
    await untilClosed()
    await click('.filelist button[title="obsolete.txt"]')
    await waitFor('dialog[open] .preview', 'old example')
    if (document.querySelector('.filelist button[title="tests/sum.test.js"]'))
      throw Error('undo failed')
    document.title = 'NURZA_WORKSPACE_READY'
  } catch {
    document.title = 'NURZA_WORKSPACE_FAILED_' + step
  }
})()
