try {
  const preference = localStorage.getItem('nurza:theme')
  document.documentElement.dataset.theme = preference === 'dark' || (preference === 'system' && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light'
} catch { /* Default light palette. */ }
