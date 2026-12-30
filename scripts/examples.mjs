import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root=fileURLToPath(new URL('../examples/',import.meta.url))
const ensure=(test,message)=>{if(!test)throw Error(message)}
function fields(obj,keys){
  ensure(obj && typeof obj==='object' && !Array.isArray(obj) &&
    Object.keys(obj).sort().join('|')===keys.split(' ').sort().join('|'),'Unexpected or missing fields')
}
function publicText(text){
  ensure(typeof text==='string' && text.trim().length>=4 && text.length<=1200,'Use 4–1200 characters per field')
  ensure(!/[\u0000-\u0008\u000B-\u001F\u007F\u202A-\u202E\u2066-\u2069]|[\w.+-]+@[\w.-]+\.\w+|(?:https?:\/\/|www\.)|(?:\d[ .-]?){12,}|(?:api[_ -]?key|password|token|secret)\s*[:=]\s*\S+/iu.test(text),
    'Remove personal information, credentials and inline URLs')
}

export function validate(item){
  const sourced=Object.hasOwn(item??{},'reference')
  fields(item,'question expected contrast '+(sourced?'reference':'reason'))
  fields(item.contrast,'question expected')
  for(const example of [item,item.contrast]){
    publicText(example.question)
    publicText(example.expected)
  }
  const plain=text=>text.normalize('NFKC').replace(/[\p{P}\s]/gu,'').toLowerCase()
  ensure(plain(item.question)!==plain(item.contrast.question),'Change the follow-up assumption')
  if(!sourced){publicText(item.reason);return}
  fields(item.reference,'url section checked')
  const {url,section,checked}=item.reference
  publicText(section)
  ensure(typeof url==='string' && /^https:\/\/[a-z0-9.-]+(?:\/[^\s?#\\]*)?$/i.test(url) && url.length<=450,'Use a clean public HTTPS reference')
  const domain=new URL(url).hostname
  ensure(/\.[a-z]{2,}$/i.test(domain) && !/\.(?:local|localhost|test|internal|example|invalid|lan)$/i.test(domain),'Use a public documentation hostname')
  const date=new Date(checked)
  ensure(typeof checked==='string' && Number.isFinite(+date) && date.toISOString().slice(0,10)===checked && checked<=new Date(Date.now()+14*3600e3).toISOString().slice(0,10),
    'Use the actual date of access in YYYY-MM-DD')
}

export function inspect(){
  let count=0
  for(const folder of ['en','id']){
    const dir=resolve(root,folder)
    ensure(lstatSync(dir).isDirectory(),'Expected a language directory')
    for(const entry of readdirSync(dir,{withFileTypes:true})){
      ensure(entry.isFile() && /^[a-z0-9]+(?:-[a-z0-9]+)*\.json$/.test(entry.name),'Use lower-case, hyphenated JSON file names')
      const file=resolve(dir,entry.name)
      ensure(lstatSync(file).size<=16000,'Example is too large')
      try{validate(JSON.parse(readFileSync(file,'utf8')))}
      catch(error){throw Error(folder+'/'+entry.name+' · '+(error instanceof SyntaxError?'Invalid JSON':error.message))}
      count++
    }
  }
  ensure(count>0,'No examples to review')
  return count
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url))
  console.log('Validated %d community examples. Source accuracy requires human review.',inspect())
