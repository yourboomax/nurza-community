import {useEffect,useLayoutEffect,useState,lazy,Suspense} from 'react'
import {AnimatePresence,motion,MotionConfig} from 'motion/react'
import {Labels,useReaderLanguage} from './guide/language'
import {Home} from './pages/Home'
import {PublicAccess,Recovery} from './pages/Access'
import {AccountPage,Welcome} from './pages/Account'
import {readLocal} from './services/local'
import {go,useRoute} from './lib/navigation'
import {focusChat} from './lib/actions'
import {useSession} from './chat/useSession'

import type {Overlay} from './types'
import type {Theme} from './components/Dialogs'

const Settings=lazy(()=>import('./settings/Settings'))
const Workspace=lazy(()=>import('./pages/Chat').then(m=>({default:m.Workspace})))
const Dialogs=lazy(()=>import('./components/Dialogs').then(m=>({default:m.Dialogs})))
const Docs=lazy(()=>import('./pages/Docs'))
const Install=lazy(()=>import('./pages/Install'))
const Updates=lazy(()=>import('./pages/Updates'))
const Features=lazy(()=>import('./pages/Features'))
const loading=<main className="loading" aria-label="Memuat NURZA" role="status"><i/></main>
export function App(){
 const path=useRoute()
 const [route,hash='']=path.split('#')
 const [,page='',id='']=route.split('/')
 const language=useReaderLanguage()
 const m=useSession(language.lang)
 // This hint only avoids a flash of the public page. Authentication is checked by the server.
 const [expectedMember]=useState(()=>readLocal<boolean>('nurza:member',false)===true)
 const memberHome=page===''&&!hash&&(m.account||(!m.ready&&expectedMember))
 const [chatTheme,setChatTheme]=useState<Theme|null>(()=>{
   try{const v=localStorage.getItem('nurza:theme');if(v==='dark'||v==='system'||v==='light')return v}catch{}
   return null
 })
 function setTheme(next:Theme){
   setChatTheme(next)
   try{localStorage.setItem('nurza:theme',next)}catch{}
 }
 useEffect(()=>{
   function update(event:StorageEvent){
     if(event.key!==null && event.key!=='nurza:theme')return
     const value=event.newValue
     setChatTheme(value==='light'||value==='dark'||value==='system'?value:null)
   }
   window.addEventListener('storage',update)
   return()=>window.removeEventListener('storage',update)
 },[])
 const [popup,show]=useState<{type:Overlay;target?:string;file?:File}>({type:null})
 const settings=page==='settings'||page==='pengaturan'
 function modal(type:Overlay,target?:string,file?:File){
   if(type==='settings'){
     show({type:null})
     if(!settings||target)go('/settings/'+(target||'account'))
   }else show({type,target,file})
 }
 const common={model:m,modal}
 const embed=page==='embed'||page==='kampus'
 const auth=page==='masuk'||page==='daftar'||page==='konfirmasi'
 const reading=page==='pasang'||page==='docs'||page==='fitur'||page==='pembaruan'
 const publicPage=reading||auth||(page===''&&!memberHome)
 const theme=publicPage?language.scheme:chatTheme??(embed?'light':language.scheme)
 useLayoutEffect(()=>{
   const system=matchMedia('(prefers-color-scheme: dark)')
   function apply(){
     const dark=theme==='dark'||(theme==='system'&&system.matches)
     document.documentElement.dataset.theme=dark?'dark':'light'
     document.querySelector('meta[name=theme-color]')?.setAttribute('content',dark?'#0b0b0d':'#ffffff')
   }
   system.addEventListener('change',apply);apply()
   return()=>system.removeEventListener('change',apply)
 },[theme])
 useLayoutEffect(()=>{
   if(page==='konfirmasi'&&hash)history.replaceState(null,'',route)
   modal(null)
   if(!m.ready)return
   // Terminal atau editor dapat mengisi kodenya. Pengguna tetap membandingkan dan menyetujui.
   // Bentuk /chat#cli masih dipakai oleh CLI dan ekstensi versi lama.
   const client=page==='chat'?hash:page
   if((client==='cli'||client==='vscode')&&m.identity.accounts){
     const code=page==='chat'?'':id.toUpperCase().replace('-','')
     try{sessionStorage.setItem('nurza:editor-intent',JSON.stringify({until:Date.now()+300000,kind:client,code}))}catch{}
     go(m.account?'/chat':'/masuk',true)
     return
   }
   if(page===''&&!hash&&m.account){go('/chat',true);return}
   if(m.privateChat&&page!=='chat'&&!embed&&!settings)m.choose('',false)
   if(page==='chat'&&id!==m.data.current&&(!m.privateChat||id))m.choose(id,false)
   if(auth&&(!m.identity.accounts||m.account||page==='konfirmasi'&&m.identity.authMode==='public'))go('/chat',true)
   if(!settings&&!reading&&!auth&&!embed&&page!==''&&page!=='chat')go('/',true)
 },[path,m.ready,m.account?.id])
 useEffect(()=>{
   if(!m.ready||!m.account||m.privateChat||m.welcome||m.recoveryCode||page!=='chat'||hash)return
   try{
     const intent=JSON.parse(sessionStorage.getItem('nurza:editor-intent')||'null')
     sessionStorage.removeItem('nurza:editor-intent')
     if(intent?.until>Date.now())show({type:'editor',target:(intent.kind==='cli'?'cli':'vscode')+':'+(/^[A-HJ-NP-Z2-9]{8}$/.test(intent.code)?intent.code:'')})
   }catch{}
 },[page,hash,m.ready,m.account?.id,m.welcome,m.recoveryCode,m.privateChat])
 useEffect(()=>{
   if(reading||settings)return
   const heading=page==='chat'?m.current&&!m.privateChat?m.current.title:'Chat':page==='daftar'?'Buat akun':auth?'Masuk':''
   document.title=heading?heading+' · NURZA':'NURZA · Universitas Nurdin Hamzah'
 },[page,m.current?.title,m.privateChat])
 useEffect(()=>{
  if(reading||settings||!m.device.shortcuts)return
  function keyboard(e:KeyboardEvent){
    if(!(e.metaKey||e.ctrlKey)||embed||document.querySelector('dialog[open]')||auth)return
    if(e.key===','&&page==='chat'){e.preventDefault();modal('settings');return}
    if(e.key.toLowerCase()==='k'&&!m.privateChat){e.preventDefault();modal('search')}
    if(e.shiftKey&&e.key.toLowerCase()==='o'){e.preventDefault();m.choose();focusChat()}
  }
  window.addEventListener('keydown',keyboard)
  return()=>window.removeEventListener('keydown',keyboard)
 },[m.privateChat,auth,embed,m.account,reading,settings,page,m.device.shortcuts])
 useEffect(()=>{
   const lost=()=>m.notify('Tidak ada koneksi internet. Draf Anda masih di sini.')
   window.addEventListener('offline',lost)
   return()=>window.removeEventListener('offline',lost)
 },[])
 return <MotionConfig reducedMotion={m.device.motion?'user':'always'}>
  <Suspense fallback={loading}>
    {memberHome?loading:
     page===''?<Home {...common} language={language} hash={hash}/>:
     page==='docs'?<Docs model={m} language={language} route={route} hash={hash}/>:
     page==='pasang'?<Install model={m} language={language} hash={hash}/>:
     page==='pembaruan'?<Updates model={m} language={language}/>:
     page==='fitur'?<Features model={m} language={language} hash={hash}/>:
     !m.ready?loading:
     settings?<Settings {...common} storageOpen={popup.type==='storage'} key={m.account?.id||'guest'} section={id} language={language} theme={theme} onTheme={setTheme}/>:
     auth?m.identity.accounts&&!m.account?(m.identity.authMode==='public'?(page==='konfirmasi'?loading:<PublicAccess {...common} page={page} key={page}/>):<AccountPage {...common} key={page} page={page} token={hash}/>):loading:<Labels.Provider value={language.labels}><Workspace {...common} embed={embed} en={language.lang==='en'}/></Labels.Provider>}
  </Suspense>
  {popup.type&&<Suspense fallback={null}><Dialogs {...common} lang={language.lang} page={popup.type} id={popup.target} initialFile={popup.file} key={popup.type} inSettings={settings}/></Suspense>}
  {!m.welcome&&m.recoveryCode&&m.account&&<Recovery model={m}/>}
  {m.welcome&&<Welcome name={m.welcome} done={m.endWelcome}/>}
  <AnimatePresence>{m.notice&&<motion.div className="notice" role="status" key={m.notice} initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} exit={{opacity:0,y:8}}>{m.notice}</motion.div>}</AnimatePresence>
 </MotionConfig>
}
