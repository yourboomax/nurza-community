import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {dirname,join,normalize} from 'node:path'

const paths=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean)
const files=new Set(paths)
const broken=[]
let count=0
for(const required of ['README.md','README.id.md','SECURITY.md','CONTRIBUTING.md','CODE_OF_CONDUCT.md','LICENSE','docs/README.md','examples/README.md'])
  if (!files.has(required)) broken.push(required)
for(const file of files){
  if(!file.endsWith('.md'))continue
  const doc=readFileSync(file,'utf8').replace(/```[^]*?```/g,'')
  for(const item of doc.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]+")?\)|(?:href|src)="([^"]+)"/g)){
    const href=item[1]||item[2]
    if(/^https:\/\//.test(href) || /^http:\/\/(?:localhost|127\.0\.0\.1)(?::[0-9]+)?\//.test(href))continue
    const [address,heading]=href.split('#')
    const name=address?normalize(join(dirname(file),decodeURIComponent(address))).replaceAll('\\','/').replace(/\/$/,''):file
    if(!files.has(name)&&!paths.some(s=>s.startsWith(name+'/')))broken.push(file+' → '+name)
    else if(heading&&name.endsWith('.md')){
      const md=readFileSync(name,'utf8')
      const ids=Array.from(md.matchAll(/^#+\s+(.+)$/gm),m=>m[1].trim().toLowerCase().replace(/[^\p{L}\d\s-]/gu,'').replace(/\s+/g,'-'))
      if(!ids.includes(heading))broken.push(file+' → '+href)
    }
    count++
  }
}
if(broken.length)throw Error('Fix documentation links\n'+broken.join('\n'))
console.log('Verified %d local references.',count)
