import {useEffect,useRef,useState,type MouseEvent} from 'react'
import {motion} from 'motion/react'
import {InstallLink} from '../components/InstallLink'
import {Invitation} from '../components/Invitation'
import {Avatar} from '../settings/Avatar'
import {AngsoDuo} from '../vision/AngsoDuo'
import {Archive,ArchiveRestore,SlidersHorizontal,CircleHelp,Folder,FolderInput,FolderMinus,Grid2X2,Lightbulb,HatGlasses,Bookmark,Check,ChevronDown,CircleDashed,Download,Ellipsis,FileText,Home,KeyRound,LogOut,Menu,PanelLeft,Pencil,Pin,PinOff,Search,Settings,ShieldCheck,SquarePen,Trash2,UserRound,X} from 'lucide-react'
import {Brand,Mark} from '../components/Brand'
import {Current} from '../components/Current'
import {ProjectEditor,Projects} from '../components/chat/Projects'
import {Composer,Suggestions} from '../components/chat/Composer'
import {Thread} from '../components/chat/Thread'
import {readLocal,writeLocal} from '../services/local'
import {focusChat,saveTranscript} from '../lib/actions'
import {modes,type Mode} from '../modes'
import type {Common} from '../chat/useSession'
import type {Chat,Overlay} from '../types'

type MenuState={kind:'more';thread:string;left:number;top:number}|{kind:'profile'|'mode'|'more-tools'}|null
const medium='(max-width: 800px)'
function groups(history:Chat[],en:boolean){
 const sections=[{name:en?'Pinned':'Disematkan',items:history.filter(t=>t.pinned)},{name:en?'Recent':'Terbaru',items:history.filter(t=>!t.pinned)}]
 return sections.filter(group=>group.items.length)
}
export function Workspace({model:m,modal,embed=false,en=false}:Common&{embed?:boolean;en?:boolean}){
 const tr=(id:string,english:string)=>en?english:id
 useEffect(()=>{
   const prev=document.documentElement.lang
   document.documentElement.lang=en?'en':'id'
   return()=>{ document.documentElement.lang=prev }
 },[en])
 const modeLabel=(mode:Mode)=>tr(modes[mode].label,({chat:'Automatic',image:'Create image',research:'Research',coding:'Coding',reasoning:'Reasoning'})[mode])
 const modeHint=(mode:Mode)=>tr(modes[mode].hint,({chat:'Everyday questions',image:'Illustrations from a prompt or reference image',research:'Compare information from web sources',coding:'Understand and improve code',reasoning:'Work through complex problems'})[mode])
 const [small,resize]=useState(()=>matchMedia(medium).matches)
 const [show,drawer]=useState(false)
 const [fold,collapse]=useState(()=>readLocal('nurza:fold',false))
 const [menu,drop]=useState<MenuState>(null)
 const [editor,editProject]=useState<Chat|'new'|null>(null)
 const side=useRef<HTMLElement>(null),trigger=useRef<HTMLButtonElement>(null)
 const narrow=small||embed
 const compact=fold&&!narrow
 const temporary=m.privateChat
 const display=m.account?.name||m.device.guestName
 const initial=(m.profile?.personalize&&m.profile.nickname)||display?.trim().split(/\s+/)[0]||''
 const profileId=m.profile?.handle?'@'+m.profile.handle:m.device.hidePreviews?tr('Akun NURZA','NURZA account'):m.account?.email||(m.account?.username?'@'+m.account.username:'')
 const context=menu?.kind==='more'?m.data.threads.find(c=>c.id===menu.thread):undefined
 const project=temporary?undefined:m.current?m.current.project:m.data.project
 const active=m.data.threads.filter(t=>!t.archived)
 const names=[...new Set(active.flatMap(t=>t.project?[t.project]:[]))]
 const list=project?active.filter(t=>t.project===project):active
 function assign(value:string){
   if(editor==='new')newInProject(value)
   else if(editor)m.patch(editor.id,{project:value})
   editProject(null);drop(null)
 }
 function newInProject(value?:string){
   drawer(false);drop(null);m.choose('',true,value);focusChat()
 }
 function toggle(){
   drop(null)
   if(narrow)drawer(!show)
   else {writeLocal('nurza:fold',!fold);collapse(!fold)}
 }
 function overlay(type:Overlay,id?:string){drawer(false);drop(null);modal(type,id)}
 function choose(id=''){drawer(false);drop(null);m.choose(id);focusChat()}
 function more(e:MouseEvent<HTMLButtonElement>,id:string){
   const b=e.currentTarget.getBoundingClientRect()
   const height=m.data.threads.find(t=>t.id===id)?.project?340:290
   drop(menu?.kind==='more'&&menu.thread===id?null:{kind:'more',thread:id,left:Math.min(b.left,innerWidth-217),top:Math.max(8,Math.min(innerHeight-height-12,b.bottom+4))})
 }
 useEffect(()=>{
   const query=matchMedia(medium)
   function arrange(){resize(query.matches);drawer(false);drop(null)}
   query.addEventListener('change',arrange)
   return()=>query.removeEventListener('change',arrange)
 },[])
 useEffect(()=>{
   const click=(e:PointerEvent)=>{if(!(e.target as HTMLElement).closest('[data-menu]'))drop(null)}
   const key=(e:KeyboardEvent)=>{
     if(e.key!=='Escape'||document.querySelector('dialog[open]'))return
     if(menu)drop(null)
     else if(show){drawer(false);trigger.current?.focus()}
   }
   if(menu)document.addEventListener('pointerdown',click)
   window.addEventListener('keydown',key)
   return()=>{document.removeEventListener('pointerdown',click);window.removeEventListener('keydown',key)}
 },[menu,show])
 useEffect(()=>{if(show)side.current?.querySelector<HTMLButtonElement>('button')?.focus()},[show])
 useEffect(()=>{drawer(false);drop(null)},[m.data.current,temporary])
 const nav=(<>
   <button title={tr('Chat baru','New chat')} aria-label={tr('Chat baru','New chat')} className="new-chat" aria-current={!m.current&&!project?'page':undefined} onClick={()=>choose()}><SquarePen/><span>{tr('Obrolan baru','New chat')}</span></button>
   {!temporary&&<>
     {compact&&<button aria-label={tr('Cari chat','Search chats')} title={tr('Cari chat','Search chats')} onClick={()=>overlay('search')}><Search/></button>}
     <button title={tr('Ide dan contoh','Ideas and examples')} aria-label={tr('Ide dan contoh','Ideas and examples')} onClick={()=>overlay('examples')}><Lightbulb/><span>{tr('Ide dan contoh','Ideas and examples')}</span></button>
     <button title={tr('Tersimpan','Saved')} aria-label={tr('Tersimpan','Saved')} onClick={()=>overlay('saved')}><Bookmark/><span>{tr('Tersimpan','Saved')}</span></button>
     <button title={tr('Lampiran','Attachments')} aria-label={tr('Lampiran','Attachments')} onClick={()=>overlay('files')}><FileText/><span>{tr('Lampiran','Attachments')}</span></button>
     <div className="more-tools" data-menu="">
       <button title={tr('Lainnya','More')} aria-label={tr('Lainnya','More')} aria-expanded={menu?.kind==='more-tools'} onClick={()=>drop(menu?.kind==='more-tools'?null:{kind:'more-tools'})}><Grid2X2/><span>{tr('Lainnya','More')}</span></button>
       {menu?.kind==='more-tools'&&<div className="popup">
          <button onClick={()=>{drawer(false);drop({kind:'mode'})}}>{tr('Pilih mode chat','Choose chat mode')}</button>
          <a href="/pembaruan" target={m.data.files.length?'_blank':undefined} rel="noreferrer" onClick={()=>drop(null)}>{tr('Pembaruan','Updates')}</a>
          <a href="/docs" target={m.data.files.length?'_blank':undefined} rel="noreferrer" onClick={()=>drop(null)}>{tr('Bantuan','Help')}</a>
          <button onClick={()=>overlay('shortcuts')}>{tr('Pintasan keyboard','Keyboard shortcuts')}</button>
          <button onClick={()=>overlay('settings')}>{tr('Pengaturan','Settings')}</button>
          <button onClick={()=>overlay('privacy')}>{tr('Privasi','Privacy')}</button>
       </div>}
     </div>
   </>}
 </>)
 return <div lang={en?'en':'id'} className={'workspace'+(compact?' collapsed':'')+(show?' expanded':'')+(embed?' embed':'')}>
   {!embed&&<>
     {show&&<button className="drawer-shade" aria-label={tr('Tutup navigasi','Close navigation')} onClick={()=>drawer(false)} tabIndex={-1}/>}
     <aside ref={side} className="sidebar" aria-label={tr('Navigasi chat','Chat navigation')} inert={small&&!show}>
       <div className="side-top">
        <>{!compact&&<Brand to={m.account?'/chat':'/'} onHome={m.account?()=>choose():undefined}/>}
        {!compact&&!temporary&&<button className="icon-btn sidebar-search" aria-label={tr('Cari chat','Search chats')} title={tr('Cari chat','Search chats')} onClick={()=>overlay('search')}><Search/></button>}</>
        <button className="icon-btn" title={compact?tr('Buka sidebar','Open sidebar'):tr('Tutup sidebar','Close sidebar')} aria-label={compact?tr('Buka sidebar','Open sidebar'):tr('Tutup sidebar','Close sidebar')} onClick={toggle}>{small?<X/>:<PanelLeft/>}</button>
       </div>
       <nav aria-label={tr('Menu chat','Chat menu')}>{nav}</nav>
       {!compact&&<div className="history" onScroll={()=>{if(menu?.kind==='more')drop(null)}}>
         {!temporary&&<Projects names={names} selected={project} create={()=>editProject('new')} choose={newInProject}/>}
         {temporary?<div className="side-empty"><CircleDashed/>{tr('Chat ini tidak muncul di riwayat.','This chat will not appear in history.')}<button onClick={m.ephemeral}>{tr('Kembali ke riwayat','Back to history')}</button></div>:
           list.length?groups(list,en).map(group=><section key={group.name}>
             <h2>{group.name}</h2>
             {group.items.map(t=><div key={t.id} className={'history-row'+(t.id===m.data.current?' selected':'')}>
              <button title={menu?.kind==='profile'||m.device.hidePreviews?undefined:t.title} onClick={()=>choose(t.id)} aria-current={t.id===m.data.current?'page':undefined}>
               {t.pinned&&<Pin size={14}/>}<span>{m.device.hidePreviews?tr('Percakapan','Conversation'):t.title}</span>{t.entries.at(-1)?.pending&&<i/>}
              </button>
              <button data-menu="" className="icon-btn" onClick={e=>more(e,t.id)} aria-label={m.device.hidePreviews?tr('Opsi percakapan','Conversation options'):tr('Opsi ','Options for ')+t.title} aria-expanded={context?.id===t.id}><Ellipsis/></button>
             </div>)}
           </section>):<><h2>{tr('Terbaru','Recent')}</h2><div className="side-empty">{project?tr('Kirim pesan untuk menyimpan proyek ini.','Send a message to save this project.'):tr('Belum ada obrolan','No chats yet')}</div></>}
       </div>}
       <InstallLink label={tr('Pasang aplikasi','Install app')} className="side-install" newTab/>
       <div data-menu="" className="side-bottom">
          {menu?.kind==='profile'&&<div className="popup profile-popup" lang={en?'en':'id'}>
            <button className="profile-summary" onClick={()=>overlay('settings','profile')}><Avatar name={display} profile={m.profile}/><span><b>{display||tr('Tamu','Guest')}</b><small>{profileId||tr('Edit profil','Edit profile')}</small></span></button>
            <hr/>
            <button onClick={()=>overlay('settings','personalization')}><SlidersHorizontal/>{tr('Personalisasi','Personalization')}</button>
            <button onClick={()=>overlay('settings','profile')}><UserRound/>{tr('Profil','Profile')}</button>
            <button onClick={()=>overlay('settings')}><Settings/>{tr('Pengaturan','Settings')}</button>
            <hr/>
            {!m.account&&<a href="/"><Home/>{tr('Beranda','Home')}</a>}
            <a target="_blank" rel="noreferrer" href="/docs"><CircleHelp/>{tr('Bantuan','Help')}</a>
            <button onClick={()=>overlay('privacy')}><ShieldCheck/>{tr('Privasi','Privacy')}</button>
            {m.account?<button onClick={()=>overlay('logout')}><LogOut/>{tr('Keluar','Log out')}</button>:m.identity.accounts&&<a href="/masuk"><KeyRound/>{tr('Masuk','Sign in')}</a>}
          </div>}
          <button aria-expanded={menu?.kind==='profile'} className="profile" onClick={()=>drop(menu?.kind==='profile'?null:{kind:'profile'})} title={tr('Menu pengguna','User menu')}>
            <Avatar name={display} profile={m.profile}/>
            {!compact&&<><span className="account-title">{display||tr('Tamu','Guest')}<small>{m.profile?.handle?'@'+m.profile.handle:m.account?tr('Akun NURZA','NURZA account'):tr('Di browser ini','In this browser')}</small></span><Ellipsis/></>}
          </button>
       </div>
       {menu?.kind==='more'&&context&&<div className="popup thread-menu" data-menu="" style={{left:menu.left,top:menu.top}}>
         <button onClick={()=>{drop(null);m.patch(context.id,{pinned:!context.pinned})}}>{context.pinned?<PinOff/>:<Pin/>}{context.pinned?tr('Lepas sematan','Unpin'):tr('Sematkan','Pin')}</button>
         <button onClick={()=>{drop(null);editProject(context)}}><FolderInput/>{tr('Pindahkan ke proyek','Move to project')}</button>
         {context.project&&<button onClick={()=>{drop(null);m.patch(context.id,{project:undefined})}}><FolderMinus/>{tr('Keluarkan dari proyek','Remove from project')}</button>}
         <button onClick={()=>overlay('rename',context.id)}><Pencil/>{tr('Ubah nama','Rename')}</button>
         <button onClick={()=>{drop(null);saveTranscript(context)}}><Download/>{tr('Unduh chat','Download chat')}</button>
         <button disabled={!!context.entries.at(-1)?.pending} onClick={()=>{drop(null);m.archive([context.id],!context.archived)}}>{context.archived?<ArchiveRestore/>:<Archive/>}{context.archived?tr('Keluarkan dari arsip','Unarchive'):tr('Arsipkan','Archive')}</button>
         <hr/><button className="danger-text" onClick={()=>overlay('delete',context.id)}><Trash2/>{tr('Hapus chat','Delete chat')}</button>
       </div>}
     </aside>
   </>}
   {editor&&!embed&&<ProjectEditor names={names} thread={editor==='new'?undefined:editor} close={()=>editProject(null)} accept={assign}/>}
   <main className="desk"  inert={small&&show}>
     <header className="desk-top">
       {!embed&&small&&<button ref={trigger} className="icon-btn" aria-label={tr('Buka sidebar','Open sidebar')} onClick={toggle}><Menu/></button>}
       {embed?<a href="/" className="brand" target="_blank" rel="noreferrer"><Mark size={28}/>NURZA</a>:<div data-menu="" className={'desk-modes'+(m.mode==='chat'?' default-mode':'')}>
         <button aria-label={tr('Pilih mode NURZA','Choose NURZA mode')} onClick={()=>drop(menu?.kind==='mode'?null:{kind:'mode'})} aria-expanded={menu?.kind==='mode'}>NURZA{m.mode!=='chat'&&<span>{modeLabel(m.mode)}</span>}<ChevronDown size={16}/></button>
         {menu?.kind==='mode'&&<div className="popup">{(Object.keys(modes) as Mode[]).filter(k=>(k!=='image'||(m.identity.pictures&&m.device.images))&&(k!=='research'||m.device.web)).map(k=><button key={k} onClick={()=>{m.setMode(k);drop(null);focusChat()}}><span>{modeLabel(k)}<small>{k==='image'&&m.identity.pictures==='native'?tr('Gambar realistis atau sesuai gaya pilihan Anda','Realistic images or a style you choose'):modeHint(k)}</small></span>{k===m.mode&&<Check/>}</button>)}</div>}
       </div>}
       {project&&!embed&&<div className="current-project">
          <button title={tr('Chat baru dalam proyek','New project chat')} onClick={()=>newInProject(project)}><Folder size={17}/><span dir="auto">{project}</span></button>
          <button title={tr('Keluar dari proyek','Leave project')} aria-label={tr('Keluar dari proyek','Leave project')} onClick={()=>newInProject()}><X size={15}/></button>
       </div>}
       <div className="desk-actions">
        {embed?<a className="secondary" href={m.current?'/chat/'+m.current.id:'/chat'} target="_blank" rel="noreferrer">{tr('Buka di NURZA','Open in NURZA')}</a>:<>
          {!m.account&&m.identity.accounts&&<a className="primary" href="/masuk">{tr('Masuk','Sign in')}</a>}
          {m.current&&!m.privateChat&&<button className="icon-btn download" aria-label={tr('Unduh chat','Download chat')} title={tr('Unduh chat','Download chat')} onClick={()=>saveTranscript(m.current!)}><Download/></button>}
          <button className={'icon-btn temporary'+(temporary?' active':'')} aria-pressed={temporary} aria-label={tr('Chat sementara','Temporary chat')} title={tr('Chat sementara','Temporary chat')} onClick={()=>{drop(null);m.ephemeral()}}><HatGlasses/>{temporary&&<span>{tr('Sementara','Temporary')}</span>}</button>
          <button className="icon-btn" title={tr('Pengaturan','Settings')} aria-label={tr('Pengaturan','Settings')} onClick={()=>overlay('settings')}><Settings/></button>
        </>}
       </div>
     </header>
     {m.syncError&&<aside className="connection-message" role="alert">{m.syncError} <button onClick={()=>location.reload()}>{tr('Muat ulang','Reload')}</button></aside>}
     {m.ready&&!m.connected&&<aside className="connection-message" role="alert">{tr('Koneksi ke NURZA terputus.','Disconnected from NURZA.')} <button onClick={()=>void m.refresh()}>{tr('Sambungkan lagi','Reconnect')}</button></aside>}
     {m.current?<Thread model={m}/>:null}
     <div className={m.current?'compose-dock':'start-area'}>
       {!m.current&&<motion.div className="greeting" initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} transition={{duration:.4}}>
         {temporary?<CircleDashed size={44}/>:embed||m.device.companion==='orb'?<Current sphere/>:m.device.companion==='angso'?<span className="companion-angso"><AngsoDuo/></span>:<Mark size={50}/>}
         {m.exhausted?<h1>{tr('Siap untuk lanjut?','Ready to continue?')}</h1>:!temporary&&!embed?<Invitation page="desk" name={initial} key={m.round}/>:<h1>{temporary?tr('Chat sementara','Temporary chat'):tr('Tanya NURZA','Ask NURZA')}</h1>}
         {temporary&&<p>{tr('Chat ini tidak masuk riwayat dan akan hilang setelah Anda meninggalkannya.','This chat stays out of history and will disappear when you leave it.')}</p>}
       </motion.div>}
       <Composer model={m} modal={modal} compact={embed} empty={!m.current}/>
       {m.device.suggestions&&!embed&&!temporary&&!m.current&&!m.data.draft&&!m.data.files.length&&m.mode==='chat'&&<Suggestions model={m}/>}
     </div>
     <div className="desk-foot"><strong className="beta-badge">Beta</strong> {tr('NURZA masih dalam tahap pengembangan. Periksa jawaban penting.','NURZA is still in development. Check important answers.')} {!embed&&<button onClick={()=>overlay('privacy')}>{tr('Privasi','Privacy')}</button>}</div>
   </main>
 </div>
}
