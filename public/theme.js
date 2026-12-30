// Match the first paint to the public site or to an explicit chat preference.
{
  const root = document.documentElement
  const embedded = /^\/(embed|kampus)(?:\/|$)/.test(location.pathname)
  const chat = embedded || /^\/chat(?:\/|$)/.test(location.pathname)
  let theme = embedded ? 'light' : 'dark'
  try {
    if (!embedded && localStorage.getItem('nurza:reader-theme') === '"light"') theme = 'light'
    const preference = chat && localStorage.getItem('nurza:theme')
    if (preference === 'light' || preference === 'dark') theme = preference
    if (preference === 'system') theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    if (root.hasAttribute('data-reader-language') && localStorage.getItem('nurza:reader-language') === '"en"') {
      root.lang = 'en'
    }
  } catch { /* Storage can be unavailable in a private window. */ }
  root.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0b0b0d' : '#ffffff')
}
