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
  await expect(page.getByText('NURZA CLI 0.5.0',{exact:true})).toBeVisible()
  await expect(page.getByRole('heading',{name:'Jalankan Laravel dan React sambil melanjutkan percakapan'})).toBeVisible()
  await expect(page.getByRole('link',{name:'Panduan Desktop Beta'})).toHaveAttribute('href','/docs/desktop')
  await expect(page.getByRole('heading',{name:'Panduan NURZA Desktop Beta untuk mengedit proyek'})).toBeVisible()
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
  await expect(page.getByRole('complementary',{name:'NURZA CLI'}).getByText('v0.8.0',{exact:true})).toBeVisible()
  const preview=page.getByRole('article').filter({hasText:'NURZA CLI 0.8.0'})
  await expect(preview).toHaveCount(1)
  await expect(preview.getByRole('heading',{name:'Run Laravel and React while you keep working'})).toBeVisible()
  await expect(preview.getByRole('link',{name:'View release v0.8.0'})).toHaveAttribute('href','https://github.com/yourboomax/nurza-community/releases/tag/v0.8.0')
  await expect(page.getByRole('article').filter({hasText:'NURZA CLI 0.7.0'})).toHaveCount(1)
  await expect(page.getByRole('article').filter({hasText:'NURZA CLI 0.6.1'})).toHaveCount(1)
  await page.setViewportSize({width:320,height:720})
  await expect(page.getByText('NURZA CLI 0.5.0',{exact:true})).toBeVisible()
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
  await expect(page.getByRole('heading',{name:'Command menu and usage'})).toBeVisible()
  await expect(page.getByRole('heading',{name:'Preview a local site with /preview'})).toBeVisible()
  await expect(page.getByText('For Laravel with Vite', {exact:false})).toBeVisible()
  await expect(page.getByText('/preview logs', {exact:true})).toBeVisible()
  await expect(page.getByRole('link',{name:'Open Usage'})).toHaveAttribute('href','/settings/usage')
  await expect(page.getByRole('link',{name:'Download the VS Code extension'})).toHaveAttribute('href',/nurza-vscode.vsix$/)
  await page.setViewportSize({width:320,height:750})
  expect(await page.locator('.reader').evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true)
})

test('CLI installers and base URL stay separate from remote release text', async ({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{async writeText(text:string){document.body.dataset.copied=text}}}))
  await page.route('**/api/updates',route=>route.fulfill({json:[{
    product:'cli',version:'1.2.3',tag:'v1.2.3',date:'2027-01-01T03:00:00Z',
    id:{title:'Rilis contoh',detail:'Perintah contoh tidak boleh disalin.'},
    en:{title:'Sample release',detail:'Example text must not be copied.'},
  }]}))
  await page.goto('/pembaruan')
  const panel=page.getByRole('complementary',{name:'NURZA CLI'})
  await expect(panel.getByText('v1.2.3',{exact:true})).toBeVisible()
  await expect(page.getByRole('heading',{name:'31 Desember 2026',exact:true})).toHaveCount(1)
  for (const [option,command] of [
    ['macOS / Linux','curl -fsSL https://nurza.ai.id/install.sh | sh'],
    ['Windows','irm https://nurza.ai.id/install.ps1 | iex'],
    ['Perbarui','nurza update'],
  ]) {
    await panel.getByRole('button',{name:option,exact:true}).click()
    await expect(panel.locator('.cli-shell code')).toHaveText(command)
    await panel.getByRole('button',{name:'Salin perintah'}).click()
    await expect(page.locator('body')).toHaveAttribute('data-copied',command)
  }
  await panel.getByRole('button',{name:'Salin alamat'}).click()
  await expect(page.locator('body')).toHaveAttribute('data-copied','https://nurza.ai.id/api/editor')
  await page.getByRole('button',{name:'Web', exact:true}).click()
  await expect(panel).toHaveCount(0)
  await expect(page.getByRole('heading',{name:'Panduan NURZA Desktop Beta untuk mengedit proyek'})).toBeVisible()
  await page.getByRole('button',{name:'CLI', exact:true}).click()
  await expect(panel).toBeVisible()
  await expect(page.getByRole('link',{name:'Panduan Desktop Beta'})).toHaveAttribute('href','/docs/desktop')
  await expect(page.getByRole('heading',{name:'Panduan NURZA Desktop Beta untuk mengedit proyek'})).toHaveCount(0)
  await expect(page.getByText('VS Code 0.4.1',{exact:true})).toHaveCount(0)
  await page.getByRole('button',{name:/English/}).first().click()
  await panel.getByRole('button',{name:'Copy URL'}).click()
  await expect(page.locator('body')).toHaveAttribute('data-copied','https://nurza.ai.id/api/editor')
  await panel.getByRole('link',{name:'CLI basics'}).click()
  await expect(page).toHaveURL(/\/docs\/terminal#dasar-cli$/)
  await expect(page.getByRole('heading',{name:'Basic commands and API address'})).toBeInViewport()
  await expect(page.getByText('https://nurza.ai.id/api/editor',{exact:true})).toBeVisible()
})
