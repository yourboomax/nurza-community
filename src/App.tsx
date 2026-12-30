import {useEffect,useLayoutEffect,useState,lazy,Suspense} from 'react'
import {AnimatePresence,motion} from 'motion/react'
import {Home} from './pages/Home'
import {PublicAccess,Recovery} from './pages/Access'
import {AccountPage,Welcome} from './pages/Account'
import {readLocal} from './services/local'
import {go,useRoute} from './lib/navigation'
import {focusChat} from './lib/actions'
import {useSession} from './chat/useSession'

import type {Overlay} from './types'
import type {Theme} from './components/Dialogs'

const Workspace=lazy(()=>import('./pages/Chat').then(m=>({default:m.Workspace})))
const Dialogs=lazy(()=>import('./components/Dialogs').then(m=>({default:m.Dialogs})))
const loading=<main className="loading" aria-label="Memuat NURZA" role="status"><i/></main>
export function App(){
 const path=useRoute()
 const [route,hash='']=path.split('#')
 const [,page='',id='']=route.split('/')
 const m=useSession()
 // This hint only avoids a flash of the public page. Authentication is checked by the server.
 const [expectedMember]=useState(()=>readLocal<boolean>('nurza:member',false)===true)
 const memberHome=page===''&&!hash&&(m.account||(!m.ready&&expectedMember))
 const [theme,set]=useState<Theme>(()=>{
   try{const v=localStorage.getItem('nurza:theme');if(v==='dark'||v==='system')return v}catch{}
   return 'light'
 })
 const [popup,show]=useState<{type:Overlay;target?:string;file?:File}>({type:null})
 const modal=(type:Overlay,target?:string,file?:File)=>show({type,target,file})
 const common={model:m,modal}
 const embed=page==='embed'||page==='kampus'
 const auth=page==='masuk'||page==='daftar'||page==='konfirmasi'
 useEffect(()=>{
   const system=matchMedia('(prefers-color-scheme: dark)')
   function apply(){
     const dark=theme==='dark'||(theme==='system'&&system.matches)
     document.documentElement.dataset.theme=dark?'dark':'light'
     document.querySelector('meta[name=theme-color]')?.setAttribute('content',dark?'#18191c':'#ffffff')
   }
   try{localStorage.setItem('nurza:theme',theme)}catch{}
   system.addEventListener('change',apply);apply()
   return()=>system.removeEventListener('change',apply)
 },[theme])
 useLayoutEffect(()=>{
   if(page==='konfirmasi'&&hash)history.replaceState(null,'',route)
   modal(null)
   if(!m.ready)return
   if(page==='chat'&&(hash==='vscode'||hash==='cli')&&m.identity.accounts){
     try{sessionStorage.setItem('nurza:editor-intent',JSON.stringify({until:Date.now()+300000,kind:hash}))}catch{}
     go(m.account?'/chat':'/masuk',true)
     return
   }
   if(page===''&&!hash&&m.account){go('/chat',true);return}
   if(m.privateChat&&page!=='chat'&&!embed)m.choose('',false)
   if(page==='chat'&&id!==m.data.current&&(!m.privateChat||id))m.choose(id,false)
   if(auth&&(!m.identity.accounts||m.account||page==='konfirmasi'&&m.identity.authMode==='public'))go('/chat',true)
   if(!['','chat','embed','kampus','masuk','daftar','konfirmasi'].includes(page))go('/',true)
 },[path,m.ready,m.account?.id])
 useEffect(()=>{
   if(!m.ready||!m.account||m.privateChat||m.welcome||m.recoveryCode||page!=='chat'||hash)return
   try{
     const intent=JSON.parse(sessionStorage.getItem('nurza:editor-intent')||'null')
     sessionStorage.removeItem('nurza:editor-intent')
     if(intent?.until>Date.now())show({type:'editor',target:intent.kind==='cli'?'cli':'vscode'})
   }catch{}
 },[page,hash,m.ready,m.account?.id,m.welcome,m.recoveryCode,m.privateChat])
 useEffect(()=>{
   const heading=page==='chat'?m.current&&!m.privateChat?m.current.title:'Chat':page==='daftar'?'Buat akun':auth?'Masuk':''
   document.title=heading?heading+' · NURZA':'NURZA · Universitas Nurdin Hamzah'
 },[page,m.current?.title,m.privateChat])
 useEffect(()=>{
  function keyboard(e:KeyboardEvent){
    if(!(e.metaKey||e.ctrlKey)||embed||document.querySelector('dialog[open]')||auth)return
    if(e.key.toLowerCase()==='k'&&!m.privateChat){e.preventDefault();modal('search')}
    if(e.shiftKey&&e.key.toLowerCase()==='o'){e.preventDefault();m.choose();focusChat()}
  }
  window.addEventListener('keydown',keyboard)
  return()=>window.removeEventListener('keydown',keyboard)
 },[m.privateChat,auth,embed,m.account])
 useEffect(()=>{
   const lost=()=>m.notify('Tidak ada koneksi internet. Draf Anda masih di sini.')
   window.addEventListener('offline',lost)
   return()=>window.removeEventListener('offline',lost)
 },[])
 return <>
  <Suspense fallback={loading}>
    {memberHome?loading:page===''?<Home {...common} hash={hash}/>:!m.ready?loading:auth?m.identity.accounts&&!m.account?(m.identity.authMode==='public'?(page==='konfirmasi'?loading:<PublicAccess {...common} page={page} key={page}/>):<AccountPage {...common} key={page} page={page} token={hash}/>):loading:<Workspace {...common} embed={embed}/>}
  </Suspense>
  {popup.type&&<Suspense fallback={null}><Dialogs {...common} page={popup.type} id={popup.target} initialFile={popup.file} key={popup.type} theme={theme} onTheme={set}/></Suspense>}
  {!m.welcome&&m.recoveryCode&&m.account&&<Recovery model={m}/>}
  {m.welcome&&<Welcome name={m.welcome} done={m.endWelcome}/>}
  <AnimatePresence>{m.notice&&<motion.div className="notice" role="status" key={m.notice} initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} exit={{opacity:0,y:8}}>{m.notice}</motion.div>}</AnimatePresence>
 </>
}
