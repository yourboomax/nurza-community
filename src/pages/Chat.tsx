import {useEffect,useRef,useState,type MouseEvent} from 'react'
import {motion} from 'motion/react'
import {Invitation} from '../components/Invitation'
import {Folder,FolderInput,FolderMinus,Grid2X2,Lightbulb,HatGlasses,Bookmark,Check,ChevronDown,CircleDashed,Download,Ellipsis,FileText,Home,KeyRound,LogOut,Menu,PanelLeft,Pencil,Pin,PinOff,Search,Settings,ShieldCheck,SquarePen,Trash2,UserRound,X} from 'lucide-react'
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
function groups(history:Chat[]){
 const sections=[{name:'Disematkan',items:history.filter(t=>t.pinned)},{name:'Terbaru',items:history.filter(t=>!t.pinned)}]
 return sections.filter(group=>group.items.length)
}
export function Workspace({model:m,modal,embed=false}:Common&{embed?:boolean}){
 const [small,resize]=useState(()=>matchMedia(medium).matches)
 const [show,drawer]=useState(false)
 const [fold,collapse]=useState(()=>readLocal('nurza:fold',false))
 const [menu,drop]=useState<MenuState>(null)
 const [editor,editProject]=useState<Chat|'new'|null>(null)
 const side=useRef<HTMLElement>(null),trigger=useRef<HTMLButtonElement>(null)
 const narrow=small||embed
 const compact=fold&&!narrow
 const temporary=m.privateChat
 const initial=m.account?.name.trim().split(/\s+/)[0]||''
 const context=menu?.kind==='more'?m.data.threads.find(c=>c.id===menu.thread):undefined
 const project=temporary?undefined:m.current?m.current.project:m.data.project
 const names=[...new Set(m.data.threads.flatMap(t=>t.project?[t.project]:[]))]
 const list=project?m.data.threads.filter(t=>t.project===project):m.data.threads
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
   const height=m.data.threads.find(t=>t.id===id)?.project?290:245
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
   <button title="Chat baru" aria-label="Chat baru" className="new-chat" aria-current={!m.current&&!project?'page':undefined} onClick={()=>choose()}><SquarePen/><span>Obrolan baru</span></button>
   {!temporary&&<>
     {compact&&<button aria-label="Cari chat" title="Cari chat" onClick={()=>overlay('search')}><Search/></button>}
     <button title="Ide dan contoh" aria-label="Ide dan contoh" onClick={()=>overlay('examples')}><Lightbulb/><span>Ide dan contoh</span></button>
     <button title="Tersimpan" aria-label="Tersimpan" onClick={()=>overlay('saved')}><Bookmark/><span>Tersimpan</span></button>
     <button title="Lampiran" aria-label="Lampiran" onClick={()=>overlay('files')}><FileText/><span>Lampiran</span></button>
     <div className="more-tools" data-menu="">
       <button title="Lainnya" aria-label="Lainnya" aria-expanded={menu?.kind==='more-tools'} onClick={()=>drop(menu?.kind==='more-tools'?null:{kind:'more-tools'})}><Grid2X2/><span>Lainnya</span></button>
       {menu?.kind==='more-tools'&&<div className="popup">
          <button onClick={()=>{drawer(false);drop({kind:'mode'})}}>Pilih mode chat</button>
          <a href="/docs" target={m.data.files.length?'_blank':undefined} rel="noreferrer" onClick={()=>drop(null)}>Bantuan</a>
          <button onClick={()=>overlay('shortcuts')}>Pintasan keyboard</button>
          <button onClick={()=>overlay('settings')}>Pengaturan</button>
          <button onClick={()=>overlay('privacy')}>Privasi</button>
       </div>}
     </div>
   </>}
 </>)
 return <div className={'workspace'+(compact?' collapsed':'')+(show?' expanded':'')+(embed?' embed':'')}>
   {!embed&&<>
     {show&&<button className="drawer-shade" aria-label="Tutup navigasi" onClick={()=>drawer(false)} tabIndex={-1}/>}
     <aside ref={side} className="sidebar" aria-label="Navigasi chat" inert={small&&!show}>
       <div className="side-top">
        <>{!compact&&<Brand to={m.account?'/chat':'/'} onHome={m.account?()=>choose():undefined}/>}
        {!compact&&!temporary&&<button className="icon-btn sidebar-search" aria-label="Cari chat" title="Cari chat" onClick={()=>overlay('search')}><Search/></button>}</>
        <button className="icon-btn" title={compact?'Buka sidebar':'Tutup sidebar'} aria-label={compact?'Buka sidebar':'Tutup sidebar'} onClick={toggle}>{small?<X/>:<PanelLeft/>}</button>
       </div>
       <nav aria-label="Menu chat">{nav}</nav>
       {!compact&&<div className="history" onScroll={()=>{if(menu?.kind==='more')drop(null)}}>
         {!temporary&&<Projects names={names} selected={project} create={()=>editProject('new')} choose={newInProject}/>}
         {temporary?<div className="side-empty"><CircleDashed/>Chat ini tidak muncul di riwayat.<button onClick={m.ephemeral}>Kembali ke riwayat</button></div>:
           list.length?groups(list).map(group=><section key={group.name}>
             <h2>{group.name}</h2>
             {group.items.map(t=><div key={t.id} className={'history-row'+(t.id===m.data.current?' selected':'')}>
              <button title={menu?.kind==='profile'?undefined:t.title} onClick={()=>choose(t.id)} aria-current={t.id===m.data.current?'page':undefined}>
               {t.pinned&&<Pin size={14}/>}<span>{t.title}</span>{t.entries.at(-1)?.pending&&<i/>}
              </button>
              <button data-menu="" className="icon-btn" onClick={e=>more(e,t.id)} aria-label={'Opsi '+t.title} aria-expanded={context?.id===t.id}><Ellipsis/></button>
             </div>)}
           </section>):<><h2>Terbaru</h2><div className="side-empty">{project?'Kirim pesan untuk menyimpan proyek ini.':'Belum ada obrolan'}</div></>}
       </div>}
       <div data-menu="" className="side-bottom">
          {menu?.kind==='profile'&&<div className="popup profile-popup">
            {m.account&&<small>{m.account.email||'@'+m.account.username}</small>}
            {m.account?<button onClick={()=>choose()}><SquarePen/>Obrolan baru</button>:<a href="/"><Home/>Beranda</a>}<button onClick={()=>overlay('settings')}><Settings/>Pengaturan</button>
            <button onClick={()=>overlay('privacy')}><ShieldCheck/>Privasi</button>
            {m.account?<button onClick={()=>overlay('logout')}><LogOut/>Keluar</button>:m.identity.accounts&&<a href="/masuk"><KeyRound/>Masuk</a>}
          </div>}
          <button aria-expanded={menu?.kind==='profile'} className="profile" onClick={()=>drop(menu?.kind==='profile'?null:{kind:'profile'})} title="Menu pengguna">
            <span className={'avatar'+(m.account?' signed':'')}>{initial?initial[0].toLocaleUpperCase():<UserRound/>}</span>
            {!compact&&<><span>{m.account?.name||'Tamu'}<small>{m.account?'Akun NURZA':'Di browser ini'}</small></span><Ellipsis/></>}
          </button>
       </div>
       {menu?.kind==='more'&&context&&<div className="popup thread-menu" data-menu="" style={{left:menu.left,top:menu.top}}>
         <button onClick={()=>{drop(null);m.patch(context.id,{pinned:!context.pinned})}}>{context.pinned?<PinOff/>:<Pin/>}{context.pinned?'Lepas sematan':'Sematkan'}</button>
         <button onClick={()=>{drop(null);editProject(context)}}><FolderInput/>Pindahkan ke proyek</button>
         {context.project&&<button onClick={()=>{drop(null);m.patch(context.id,{project:undefined})}}><FolderMinus/>Keluarkan dari proyek</button>}
         <button onClick={()=>overlay('rename',context.id)}><Pencil/>Ubah nama</button>
         <button onClick={()=>{drop(null);saveTranscript(context)}}><Download/>Unduh chat</button>
         <hr/><button className="danger-text" onClick={()=>overlay('delete',context.id)}><Trash2/>Hapus chat</button>
       </div>}
     </aside>
   </>}
   {editor&&!embed&&<ProjectEditor names={names} thread={editor==='new'?undefined:editor} close={()=>editProject(null)} accept={assign}/>}
   <main className="desk"  inert={small&&show}>
     <header className="desk-top">
       {!embed&&small&&<button ref={trigger} className="icon-btn" aria-label="Buka sidebar" onClick={toggle}><Menu/></button>}
       {embed?<a href="/" className="brand" target="_blank" rel="noreferrer"><Mark size={28}/>NURZA</a>:<div data-menu="" className={'desk-modes'+(m.mode==='chat'?' default-mode':'')}>
         <button aria-label="Pilih mode NURZA" onClick={()=>drop(menu?.kind==='mode'?null:{kind:'mode'})} aria-expanded={menu?.kind==='mode'}>NURZA{m.mode!=='chat'&&<span>{modes[m.mode].label}</span>}<ChevronDown size={16}/></button>
         {menu?.kind==='mode'&&<div className="popup">{(Object.keys(modes) as Mode[]).filter(k=>k!=='image'||m.identity.pictures).map(k=><button key={k} onClick={()=>{m.setMode(k);drop(null);focusChat()}}><span>{modes[k].label}<small>{k==='image'&&m.identity.pictures==='native'?'Gambar realistis atau sesuai gaya pilihan Anda':modes[k].hint}</small></span>{k===m.mode&&<Check/>}</button>)}</div>}
       </div>}
       {project&&!embed&&<div className="current-project">
          <button title="Chat baru dalam proyek" onClick={()=>newInProject(project)}><Folder size={17}/><span dir="auto">{project}</span></button>
          <button title="Keluar dari proyek" aria-label="Keluar dari proyek" onClick={()=>newInProject()}><X size={15}/></button>
       </div>}
       <div className="desk-actions">
        {embed?<a className="secondary" href={m.current?'/chat/'+m.current.id:'/chat'} target="_blank" rel="noreferrer">Buka di NURZA</a>:<>
          {!m.account&&m.identity.accounts&&<a className="primary" href="/masuk">Masuk</a>}
          {m.current&&!m.privateChat&&<button className="icon-btn download" aria-label="Unduh chat" title="Unduh chat" onClick={()=>saveTranscript(m.current!)}><Download/></button>}
          <button className={'icon-btn temporary'+(temporary?' active':'')} aria-pressed={temporary} aria-label="Chat sementara" title="Chat sementara" onClick={()=>{drop(null);m.ephemeral()}}><HatGlasses/>{temporary&&<span>Sementara</span>}</button>
          <button className="icon-btn" title="Pengaturan" aria-label="Pengaturan" onClick={()=>overlay('settings')}><Settings/></button>
        </>}
       </div>
     </header>
     {m.syncError&&<aside className="connection-message" role="alert">{m.syncError} <button onClick={()=>location.reload()}>Muat ulang</button></aside>}
     {m.ready&&!m.connected&&<aside className="connection-message" role="alert">Koneksi ke NURZA terputus. <button onClick={()=>void m.refresh()}>Sambungkan lagi</button></aside>}
     {m.current?<Thread model={m}/>:null}
     <div className={m.current?'compose-dock':'start-area'}>
       {!m.current&&<motion.div className="greeting" initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} transition={{duration:.4}}>
         {temporary?<CircleDashed size={44}/>:embed?<Current sphere/>:<Mark size={50}/>}
         {m.exhausted?<h1>Siap untuk lanjut?</h1>:!temporary&&!embed?<Invitation page="desk" name={initial} key={m.round}/>:<h1>{temporary?'Chat sementara':'Tanya NURZA'}</h1>}
         {temporary&&<p>Chat ini tidak masuk riwayat dan akan hilang setelah Anda meninggalkannya.</p>}
       </motion.div>}
       <Composer model={m} modal={modal} compact={embed} empty={!m.current}/>
       {!embed&&!temporary&&!m.current&&!m.data.draft&&!m.data.files.length&&m.mode==='chat'&&<Suggestions model={m}/>}
     </div>
     <div className="desk-foot">NURZA bisa keliru. Periksa informasi penting. {!embed&&<button onClick={()=>overlay('privacy')}>Privasi</button>}</div>
   </main>
 </div>
}
