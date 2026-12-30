import { sandbox } from './sandbox/api.mjs'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Tesseract menentukan sendiri nama berkas bahasa. Versikan direktorinya agar
// cache aset tidak menggabungkan worker lama dengan engine yang baru.
const ocrAssets = {
 'worker.js':'tesseract.js/dist/worker.min.js',
 'core.js':'tesseract.js-core/tesseract-core-lstm.wasm.js',
 'ind.traineddata.gz':'@tesseract.js-data/ind/4.0.0_best_int/ind.traineddata.gz',
 'LICENSE.txt':'tesseract.js-core/LICENSE',
 'worker.js.LICENSE.txt':'tesseract.js/dist/worker.min.js.LICENSE.txt'
}
const ocrFiles=Object.entries(ocrAssets).map(([name,file])=>({name,source:readFileSync(new URL('./node_modules/'+file,import.meta.url))}))
const version=createHash('sha256')
for(const {source} of ocrFiles)version.update(source)
const ocrDir='assets/ocr-'+version.digest('hex').slice(0,12)+'/'
let cover:string
export default defineConfig({
 define:{'import.meta.env.OCR_DIR':JSON.stringify('/'+ocrDir)},
 plugins:[react(),{
  name:"local-simulation",
  configureServer(server){server.middlewares.use(sandbox())},
  configurePreviewServer(server){server.middlewares.use(sandbox())},
 },{
  // Block server-only runtime imports even if a future client feature tries one.
  name:'client-boundary',
  enforce:'pre',
  transform(_,id){
   const local=id.replaceAll('\\','/').split('?')[0]
   if(!local.includes('/node_modules/')&&/^\/(?:sandbox|tests|docs|desktop|extensions|scripts)\//.test(local.slice(process.cwd().length)))this.error('Modul privat tidak boleh masuk ke web.')
  }
 },{
  name:'ocr-local',
  configureServer(server){
   server.middlewares.use((req,res,next)=>{
    const asset=ocrFiles.find(f=>req.url==='/'+ocrDir+f.name)
    if(!asset)return next()
    res.setHeader('Content-Type',asset.name.endsWith('.js')?'application/javascript':'application/octet-stream')
    res.end(asset.source)
   })
  },
  buildStart(){if(!this.meta.watchMode)for(const {name,source} of ocrFiles)this.emitFile({type:'asset',fileName:ocrDir+name,source})}
 },{
  name:'versioned-share-card',
  apply:'build',
  buildStart(){
   const source=readFileSync(new URL('./public/nurza-chat.jpg',import.meta.url))
   const version=createHash('sha256').update(source).digest('hex').slice(0,12)
   cover='assets/nurza-chat-'+version+'.jpg'
   this.emitFile({type:'asset',fileName:cover,source})
  },
  transformIndexHtml(html){return html.replaceAll('https://nurza.ai.id/nurza-chat.jpg','https://nurza.ai.id/'+cover)}
 }],
 server:{fs:{strict:true,deny:['.env','.env.*','*.{crt,pem,key}','**/.git/**','**/{sandbox,tests,docs,examples,desktop,extensions,scripts,.local}/**']}},
 build:{sourcemap:false,target:'es2022',rollupOptions:{output:{onlyExplicitManualChunks:true,manualChunks(id){
  if(id.includes('/node_modules/unpdf/'))return 'pdf-reader'
  if(id.includes('/node_modules/react-dom/'))return 'react-dom'
 }}}}
})
