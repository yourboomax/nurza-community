// Debug-only WebKit integration with an in-memory model and a disposable project.
;(async () => {
  // Hidden WebKit windows can coalesce every timer to one second. Observe the
  // actual transition, with a deadline only for reporting a missing event.
  const until = (probe) => new Promise((resolve, reject) => {
    const observer = new MutationObserver(check)
    function finish(value, error) {
      clearTimeout(deadline)
      observer.disconnect()
      if (error) reject(error)
      else resolve(value)
    }
    function check() {
      const value = probe()
      if (value) finish(value)
      else if (document.querySelector('[role=alert]')) finish(null, Error('native request failed'))
    }
    const deadline = setTimeout(() => finish(null, Error('missing event')), 10000)
    observer.observe(document.documentElement, {
      subtree: true, childList: true, characterData: true, attributes: true,
    })
    check()
  })
  const waitFor = (selector, includes = '') => until(() => {
    const node = document.querySelector(selector)
    return node && !node.disabled && node.textContent.includes(includes) && node
  })
  const click = async (selector, includes) => (await waitFor(selector, includes)).click()
  const escape = () =>
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))
  const untilClosed = () => until(() => !document.querySelector('dialog[open]'))
  let step = 0
  const mark = (number) => {
    step = number
    document.title = 'NURZA_WORKSPACE_STEP_' + number
  }
  try {
    mark(1)
    await click('.choose')
    await waitFor('dialog[open] .path', 'Taman Jambi')
    escape()
    await untilClosed()
    mark(2)
    await click('.choose')
    await click('dialog[open] .primary', 'Izinkan folder')
    const field = await waitFor('textarea')
    await waitFor('.filelist button[title="sum.js"]', 'sum.js')
    if (document.querySelector('.filelist').textContent.includes('.env')) throw Error('private file')
    mark(3)
    const input = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set
    input.call(field, 'Perbaiki penjumlahan')
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await click('.bottom button', 'Pemakaian akun')
    await waitFor('dialog[open] .usage', 'Data uji lokal')
    escape()
    await untilClosed()
    if (field.value !== 'Perbaiki penjumlahan') throw Error('draft lost')
    mark(4)
    await click('.send')
    await waitFor('dialog[open] .diff .remove', 'a - b')
    await waitFor('dialog[open] .diff .add', 'a + b')
    await click('dialog[open] .allow-edits', 'Izinkan semua edit tugas ini')
    await waitFor('dialog[open] .command', 'echo test')
    if (document.querySelector('dialog .allow-edits')) throw Error('command approval scope')
    escape()
    await untilClosed()
    mark(5)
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
    mark(6)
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
