import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// Intersepsi tes harus menangani permintaan jaringan juga setelah reload.
test.use({serviceWorkers: 'block'})

test('Pembaruan tersedia tanpa login, dua bahasa, filter dan catatan cadangan',async({page,baseURL})=>{
  const note={product:'cli',version:'1.2.3',tag:'v1.2.3',date:'2027-01-01T03:00:00Z',id:{title:'Rilis contoh',detail:'Catatan lokal'},en:{title:'Sample release',detail:'Local note'}}
  await page.route('**/*',route=>new URL(route.request().url()).origin===baseURL?route.continue():route.abort())
  let offline=false
  await page.route('**/api/updates',route=>offline?route.fulfill({status:503,json:{code:'unavailable'}}):route.fulfill({json:[note,note]}))
  await page.goto('/pembaruan')
  await expect(page.getByRole('heading',{name:'Rilis contoh'})).toHaveCount(1)
  await expect(page.getByText('Terminal 0.5.0',{exact:true})).toBeVisible()
  await expect(page.getByText('VS Code 0.4.1',{exact:true})).toBeVisible()
  await page.getByRole('button',{name:'VS Code',exact:true}).click()
  await expect(page.getByRole('article')).toHaveCount(1)
  await page.getByRole('button',{name:/English/}).click()
  await expect(page.getByRole('heading',{level:1})).toHaveText('NURZA updates')
  await page.getByRole('button',{name:'All',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Sample release'})).toBeVisible()
  const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()
  expect(results.violations.map(x=>x.id)).toEqual([])
  offline=true
  await page.reload()
  await expect(page.locator('.update-notice')).toContainText('saved notes',{timeout:10000})
  await page.setViewportSize({width:320,height:720})
  await expect(page.getByText('Terminal 0.5.0',{exact:true})).toBeVisible()
  expect(await page.locator('.reader').evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true)
})


test('Terminal: panduan dua bahasa, salin perintah dan akses penggunaan',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{async writeText(text:string){document.body.dataset.copied=text}}}))
  await page.goto('/docs/terminal')
  await expect(page.getByRole('heading',{level:1})).toHaveText('Terminal dan VS Code')
  await page.locator('.guide-command').first().getByRole('button').click()
  await expect(page.locator('body')).toHaveAttribute('data-copied','curl -fsSL https://nurza.ai.id/install.sh | sh')
  await page.getByRole('button',{name:/English/}).click()
  await expect(page.getByRole('heading',{level:1})).toHaveText('Terminal and VS Code')
  await expect(page.getByRole('link',{name:'Open Usage'})).toHaveAttribute('href','/settings/usage')
  await expect(page.getByRole('link',{name:'Download the VS Code extension'})).toHaveAttribute('href',/nurza-vscode.vsix$/)
  await page.setViewportSize({width:320,height:750})
  expect(await page.locator('.reader').evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true)
})
