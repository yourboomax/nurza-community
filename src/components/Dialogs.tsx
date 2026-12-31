import {useEffect,useRef,useState,type FormEvent} from 'react'
import {HardDrive,ArrowLeft,Bookmark,ChevronDown,ChevronRight,History,Image as ImageIcon,Clock3,Settings2,Globe,FileText,Link2,MessageCircle,Monitor,Search,ShieldCheck,X} from 'lucide-react'
import {api,errorText,type Device} from '../services/api'
import {Storage} from './Storage'
import {EditorLinks} from './EditorLinks'
import {Preferences} from './Preferences'
import {makeLink} from '../services/files'
import {go} from '../lib/navigation'
import {focusChat,isMac} from '../lib/actions'
import {promptGroups} from './chat/prompts'
import type {Language} from '../guide/language'
import type {Common} from '../chat/useSession'
import type {Overlay} from '../types'

export type Theme='light'|'dark'|'system'
const titles={search:'Cari chat',settings:'Pengaturan',preferences:'Memori & akses offline',saved:'Jawaban tersimpan',files:'Lampiran',storage:'Berkas akun',privacy:'Privasi',rename:'Ubah nama chat',delete:'Hapus chat ini?',clear:'Hapus semua chat?',removeAccount:'Hapus akun?',link:'Tambahkan tautan',examples:'Contoh pertanyaan',editor:'VS Code dan CLI',sessions:'Perangkat aktif',shortcuts:'Pintasan keyboard',about:'Tentang NURZA',logout:'Keluar dari NURZA?'}
type Props=Common&{lang:Language;page:Exclude<Overlay,null>;id?:string;initialFile?:File;inSettings:boolean}
export function Dialogs({model:m,modal,page,id,initialFile,inSettings,lang}:Props){
 const en=lang==='en'
 const tr=(id:string,english:string)=>en?english:id
 const english:Partial<Record<keyof typeof titles,string>>={
  preferences:'Memory and offline access',storage:'Account files',editor:'VS Code and CLI',sessions:'Active sessions',
  privacy:'Privacy',logout:'Log out of NURZA?',delete:'Delete this chat?',clear:'Delete all chats?',removeAccount:'Delete account?',
  link:'Add a link',examples:'Sample prompts',saved:'Saved answers',files:'Attachments',search:'Search chats',
  shortcuts:'Keyboard shortcuts',rename:'Rename chat',settings:'Settings',about:'About NURZA',
 }
 const title=en?english[page]||titles[page]:titles[page]
 const ref=useRef<HTMLDialogElement>(null)
 const t=m.data.threads.find(c=>c.id===id)
 const [value,set]=useState(page==='rename'?t?.title||'':'')
 const [devices,list]=useState<Device[]>([])
 const [all,everywhere]=useState(false)
 const [error,fail]=useState(''),[busy,loading]=useState(false)
 const close=()=>modal(null)
 const account=m.account
 const danger=['clear','removeAccount','delete'].includes(page)
 const search=page==='search'||page==='saved'||page==='files'
 const needle=value.trim().toLocaleLowerCase()
 const hits=search?m.data.threads.flatMap(c=>{
  if(c.archived&&page==='search')return []
  const title=c.title.toLocaleLowerCase().includes(needle)
  const rows=c.entries.flatMap(e=>{
   const text=page==='files'?(e.illustrated?'Gambar NURZA · PNG':e.files?.map(f=>f.name).join(', ')):e.body
   if(!text||(page==='saved'&&!e.saved))return []
   const index=text.toLocaleLowerCase().indexOf(needle)
   if(!title&&index===-1)return []
   return [{id:c.id,entry:e.id,title:c.title,body:(index>35?'…':'')+text.slice(Math.max(0,index-34),Math.max(0,index-34)+140)}]
  })
  return page==='search'?rows.slice(0,1):rows
 }):[]
 useEffect(()=>{
  const d=ref.current!
  d.showModal()
  if(page==='privacy')d.querySelector<HTMLButtonElement>('.close')?.focus({preventScroll:true})
  const field=d.querySelector('input')
  if(field){field.focus();if(page==='rename')field.select()}
  return()=>d.close()
 },[page])
 useEffect(()=>{
  if(page!=='sessions'||!account)return
  let live=true
  loading(true)
  api.devices(account.id).then(items=>{if(live)list(items)}).catch(err=>{if(live)fail(errorText(err))}).finally(()=>{if(live)loading(false)})
  return()=>{live=false}
 },[account,page])
 async function submit(e:FormEvent){
  e.preventDefault();if(busy)return
  fail('');loading(true)
  const text=value.trim()
  try{
   if(page==='rename'&&t){
     if(!text){fail(tr("Nama chat tidak boleh kosong.", "Enter a chat name."));return}
     m.patch(t.id,{title:text})
   }
   if(page==='delete'&&t)m.remove(t.id)
   if(page==='clear')m.clear()
   if(page==='removeAccount')await m.logout(false,text)
   if(page==='logout')await m.logout(all)
   if(page==='link'){
     try{if(!m.attach([makeLink(value)])){fail(en?'Remove an attachment and try again.':'Lampiran penuh atau kedaluwarsa. Lepas salah satu dan coba lagi.');return}}
     catch{fail(en?'Enter a valid HTTPS URL.':'Masukkan alamat HTTPS yang valid.');return}
     focusChat()
   }
   close()
  }catch(error){fail(errorText(error))}
  finally{loading(false)}
 }
 async function revoke(id:string){
   if(!account)return
   try{loading(true);await api.revoke(account.id,id);list(devices.filter(d=>d.id!==id))}
   catch(err){fail(errorText(err))}
   finally{loading(false)}
 }
 const actions=(label:string,disabled=false)=><div className="actions">
  <button type="button" className="secondary" onClick={close}>{en?'Cancel':'Batal'}</button>
  <button className={danger?'danger':'primary'} disabled={busy||disabled}>{busy?(en?'Processing…':'Memproses…'):label}</button>
 </div>
 return <dialog lang={en?'en':'id'} ref={ref} className={'pop-window '+page} aria-labelledby="modal-title" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current)close()}}>
  <div className="pop-content">
   <div className="dialog-heading">
    {['preferences','editor','sessions','shortcuts','clear','removeAccount'].includes(page)&&<button className="icon-btn" onClick={()=>inSettings?close():modal('settings')} aria-label={tr('Kembali','Back')}><ArrowLeft/></button>}
    <h2 id="modal-title">{title}</h2>
    <button className="close icon-btn" type="button" aria-label={en?'Close':'Tutup'} onClick={close}><X/></button>
   </div>
   {page==='storage'&&account&&!m.privateChat&&<Storage en={en} onAttached={inSettings?()=>go(m.data.current?'/chat/'+m.data.current:'/chat',true):undefined} key={account.id} model={m} owner={account.id} initialFile={initialFile} close={close}/>}
   {page==='files'&&account&&!m.privateChat&&<button className="storage-shortcut" onClick={()=>modal('storage')}><HardDrive size={19}/>{tr('Berkas akun','Account files')} <span>200 MB</span><ChevronRight size={17}/></button>}
   {search&&<>
     <label className="result-query"><Search size={19}/><input value={value} onChange={e=>set(e.target.value)} type="search" aria-label={tr('Kata kunci','Keyword')} placeholder={page==='files'?tr("Cari nama berkas atau chat", "Search files or chats"):tr("Cari di percakapan Anda", "Search your conversations")}/></label>
     <div className="result-list">
      {hits.length?hits.slice(0,80).map(h=><button key={h.id+h.entry} onClick={()=>{
       m.choose(h.id);close();requestAnimationFrame(()=>document.getElementById('entry-'+h.entry)?.scrollIntoView({block:'center'}))
      }}>
       {page==='files'?<FileText/>:page==='saved'?<Bookmark/>:<MessageCircle/>}
       <span><b>{h.title}</b><small>{h.body}</small></span>
      </button>):<p>{needle?tr("Tidak ada hasil yang cocok.", "No matching results."):page==='files'?tr("Nama berkas yang Anda gunakan akan muncul di sini.", "File names from your conversations will appear here."):page==='saved'?tr("Pilih ikon penanda di bawah jawaban untuk menyimpannya.", "Select the bookmark icon below an answer to save it."):tr("Belum ada percakapan. Ketik pertanyaan untuk memulai.", "No chats yet. Ask a question to get started.")}</p>}
     </div>
     {page==='files'&&<small>{tr('Riwayat mencatat nama berkas.','History includes file names.')} {account?tr("Gunakan Berkas akun untuk menyimpan dan melampirkan kembali berkas pilihan Anda.", "Use Account files to save and reuse attachments."):tr("Untuk membacanya lagi setelah memuat ulang, unggah ulang berkasnya.", "Upload the file again to read it after a reload.")}</small>}
   </>}
   {page==='preferences'&&account&&!m.privateChat&&<Preferences en={en} key={account.id} owner={account.id} threads={m.data.threads} onChange={m.dismissMemory}/>}
   {page==='editor'&&account&&!m.privateChat&&<EditorLinks en={en} key={account.id} owner={account.id} name={account.name} initial={id?.startsWith("cli")?"cli":"vscode"} request={id?.split(":")[1]}/>}
   {page==='sessions'&&<div className="devices">{devices.map(d=><div key={d.id}><Monitor/><span>{d.label}<small>{d.current?tr('Perangkat ini','This device'):new Date(d.seen).toLocaleString(en?'en-US':'id-ID')}</small></span>{!d.current&&<button className="secondary" onClick={()=>void revoke(d.id)} disabled={busy}>{tr('Keluar','Sign out')}</button>}</div>)}{busy&&<small>{tr('Memuat…','Loading…')}</small>}</div>}
   {page==='privacy'&&<>
    <p className="privacy-summary">{m.privateChat?tr('Chat sementara tidak muncul di riwayat.','Temporary chats stay out of history.'):account?tr('Riwayat chat Anda tersimpan di akun NURZA.','Chat history is stored in your NURZA account.'):tr('Sebagai tamu, riwayat chat Anda tersimpan di browser ini.','Guest chat history is stored in this browser.')}</p>
    <div className="privacy-topics">
     <details name="privacy"><summary><History/>{tr("Riwayat chat","Chat history")}<ChevronDown/></summary>
      <p>{tr("Orang yang memakai profil browser yang sama bisa membaca riwayat tamu. Untuk menghapus chat, buka menu di samping judulnya. Pilih Pengaturan untuk menghapus semua chat.","People using the same browser profile can read guest history. Use the menu beside a chat to delete it. Use Data controls in Settings to delete all chats.")}</p>
      {m.identity.accounts&&<p>{tr("Chat akun tersimpan di server UNH. Saat mendaftar, Anda bisa memilih untuk memindahkan riwayat teks tamu ke akun.","Account chats are stored on UNH servers. You can transfer guest chat text to your account when you sign up.")}</p>}
     </details>
     <details name="privacy"><summary><Clock3/>{tr("Chat sementara","Temporary chat")}<ChevronDown/></summary>
      <p>{tr("Pesan tidak masuk riwayat. Chat hilang saat ditutup atau halaman dimuat ulang. Batas pesan tamu tetap berlaku.","Messages stay out of history. Closing or reloading the page clears the chat. Guest message limits still apply.")}</p>
     </details>
     <details name="privacy"><summary><ImageIcon/>{tr("Gambar dan lampiran","Images and attachments")}<ChevronDown/></summary>
      <p>{tr("NURZA mengirim teks atau gambar dari lampiran yang diperlukan untuk menjawab. Riwayat hanya mencatat nama dan informasi berkas.","NURZA sends the text or images needed to answer your question. History stores file names and details.")}</p>
      <p>{tr("Jika Anda memilih Simpan ke akun, berkas asli disimpan terpisah hingga Anda menghapus berkas atau akun. Batas total 200 MB per akun. Menghapus chat tidak menghapus berkas akun.","Save to account stores the original file separately until you delete the file or account. Each account has 200 MB. Deleting a chat leaves account files in place.")}</p>
      <p>{tr("Di situs publik, tamu dapat membuat satu gambar per profil browser. Setelah masuk, Anda dapat membuat tiga gambar per hari. Jatah akun diperbarui pukul 00.00 WIB. Hanya gambar yang berhasil dibuat yang dihitung.","On the public site, guests can create one image per browser profile. Signed-in users can create three per day, resetting at midnight in Jakarta. Only successful images count.")}</p>
      <p>{tr("Unduh gambar buatan NURZA agar tidak hilang. Browser ini menyimpannya hingga 24 jam. Gambar akun dihapus dari browser saat Anda keluar dan tidak muncul di perangkat lain. Di chat sementara, gambar hanya ada di tab ini.","Download generated images to keep them. This browser stores them for up to 24 hours. Account images are removed on sign-out and do not sync to other devices. Temporary chat images stay in this tab.")}</p>
     </details>
     <details name="privacy"><summary><Globe/>{tr("Cara data digunakan","How data is used")}<ChevronDown/></summary>
      <p>{tr("Pesan, konteks dan lampiran yang diperlukan dikirim ke penyedia AI. Penyedia dapat menyimpan data sesuai kebijakannya. Hindari kata sandi dan data pribadi.","Messages, context and relevant attachments are sent to the AI provider, which may retain data according to its policies. Keep passwords and personal information out of chats.")}</p>
      <p>{tr('Jika Anda mengaktifkan personalisasi, gaya dan instruksi khusus beserta keterangan diri yang Anda isi dapat ikut dikirim ke model saat chat teks biasa. Matikan di Personalisasi kapan saja.','If you enable personalization, your tone, instructions, and details about you may be sent to the model in regular text chats. You can turn this off in Personalization at any time.')}</p>
      <p>{tr("Riset, Otomatis dan Reasoning dapat mengirim kata kunci ke mesin pencari. Tulis “tanpa pencarian web” untuk melewati pencarian di mode Otomatis atau Reasoning.","Research, Automatic and Reasoning can send keywords to search engines. Turn off Web search in Browser settings to prevent searches.")}</p>
      <p>{tr("Monitor menyimpan metrik layanan dan kategori risiko selama 30 hari tanpa isi chat, berkas, identitas akun atau alamat IP.","The monitor retains service metrics and risk categories for 30 days. It excludes chat text, files, account identity and IP addresses.")}</p>
      <p>{tr("Untuk keamanan akun, waktu masuk, alamat IP dan jenis perangkat dicatat terpisah selama 30 hari dan dapat dilihat pengelola NURZA yang berwenang.","Authorized NURZA administrators can review sign-in times, IP addresses, and device types in separate security logs for 30 days.")}</p>
      <p>{tr("Jika Anda memilih Laporkan jawaban, developer dapat membaca alasan dan catatan Anda. Cuplikan bisa disunting dan hanya dikirim jika Anda mencentangnya lalu mengirim laporan. Laporan tersimpan terpisah hingga 30 hari meski chat dihapus.","Developers can read your reason and comments when you report an answer. You can edit the excerpt, which is included only if you select it and submit. Separate reports are kept for up to 30 days, even if you delete the chat.")}</p>
     </details>
     {m.identity.authMode==='public'&&<details name="privacy"><summary><ShieldCheck/>{tr("Akses dan keamanan","Access and security")}<ChevronDown/></summary>
      <p>{tr("Cookie menandai batas 10 pesan tamu per profil browser. Menghapus riwayat tidak mengisi ulang jatah. NURZA membatasi permintaan per jaringan dan perangkat untuk mencegah penyalahgunaan.","Cookies track the limit of 10 guest messages per browser profile. Clearing history does not reset this limit. NURZA limits requests by network and device to prevent abuse.")}</p>
      <p>{tr("Sesi masuk berlaku hingga 30 hari. Anda bisa mengeluarkan perangkat lain lewat Pengaturan.","Sessions last up to 30 days. You can sign other devices out in Settings.")}</p>
      {m.identity.emailLogin&&<p>{tr("Resend mengirim kode masuk dan notifikasi keamanan ke email Anda tanpa isi chat.","Resend delivers sign-in codes and security notices by email. They exclude chat content.")}</p>}
      {m.identity.googleLogin&&<p>{tr("Tombol masuk dimuat dari Google. NURZA memakai ID Google, nama, dan email terverifikasi untuk mengenali akun. Isi chat tidak dikirim untuk login.","Google supplies the sign-in button. NURZA uses your Google ID, name, and verified email to recognize your account. Chat text is excluded from sign-in.")}</p>}
     </details>}
    </div>
    <div className="privacy-actions">
      <a href="/privasi.html" target="_blank" rel="noreferrer">{tr("Kebijakan privasi lengkap","Full privacy policy")}</a>
      {!inSettings&&<button type="button" className="secondary" onClick={()=>modal('settings')}><Settings2 size={16}/>{tr('Pengaturan','Settings')}</button>}
    </div>
   </>}
   {page==='shortcuts'&&<div className="keys">{[...(m.device.shortcuts?[[tr('Cari chat','Search chats'),isMac()?'⌘ K':'Ctrl K'],[tr('Chat baru','New chat'),isMac()?'⇧ ⌘ O':'Ctrl Shift O'],[tr('Pengaturan','Settings'),isMac()?'⌘ ,':'Ctrl ,']]:[]),[tr('Kirim pesan','Send message'),m.device.enter?'Enter':isMac()?'⌘ Enter':'Ctrl Enter'],[tr('Baris baru','New line'),'Shift Enter'],[tr('Tutup menu','Close menu'),'Esc']].map(([label,key])=><p key={key}>{label} <kbd>{key}</kbd></p>)}</div>}
   {page==='examples'&&<div className="examples-list">{promptGroups[lang].filter(p=>(p.mode!=='image'||(m.identity.pictures&&m.device.images))&&(p.mode!=='research'||m.device.web)).map(({mode,label,icon:Icon,items})=><div key={label}><h3><Icon size={18}/>{label}</h3>{items.map(text=><button key={text} onClick={()=>{m.update({draft:text});m.setMode(mode);close();focusChat()}}>{text}</button>)}</div>)}</div>}
   {page==='rename'&&<form onSubmit={submit}><label>{tr('Nama chat','Chat name')}<input required value={value} maxLength={100} onChange={e=>set(e.target.value)}/></label>{actions(tr('Simpan','Save'),!value.trim())}</form>}
   {page==='link'&&<form onSubmit={submit}><label><span><Link2 size={16}/> {en?'Public URL':'Tautan publik'}</span><input type="url" placeholder={en?'https://example.org/article':'https://contoh.id/artikel'} maxLength={2000} required value={value} onChange={e=>set(e.target.value)}/></label><p>{en?'Use a public page that opens without signing in. Leave out access codes and private links.':'Gunakan halaman tanpa login. Jangan sertakan kode akses atau tautan privat.'}</p>{actions(en?'Add':'Tambahkan',!value.trim())}</form>}
   {page==='logout'&&<form onSubmit={submit}><p>{tr("Riwayat akun Anda tetap tersimpan.","Your account history will be kept.")}</p><label className="checkbox"><input type="checkbox" checked={all} onChange={e=>everywhere(e.target.checked)}/> {tr('Keluar di semua perangkat','Sign out of all devices')}</label>{actions(tr('Keluar','Log out'))}</form>}
   {danger&&<form onSubmit={submit}>
    <p>{en?(page==='delete'?'“'+(t?.title||'')+'” and all its messages will be deleted.':page==='clear'?'All chats, including pinned and archived chats and saved answers, will be deleted. Account files will be kept.':'You will be signed out everywhere. Your account, chats, profile and account files will be deleted.')+' This cannot be undone.':<>{page==='delete'?'“'+(t?.title||'')+'” beserta semua pesannya akan dihapus.':page==='clear'?'Seluruh riwayat, termasuk chat yang disematkan dan jawaban tersimpan, akan dihapus. Berkas akun tetap tersedia.':'Semua sesi akan diakhiri. Akun, semua percakapan dan berkas akun Anda akan dihapus.'} Tindakan ini tidak dapat dibatalkan.</>}</p>
    {page==='removeAccount'&&<label>{tr('Masukkan','Type')} {account?.email||account?.username} {tr('untuk mengonfirmasi','to confirm')}<input required type={account?.email?'email':'text'} autoComplete="off" value={value} onChange={e=>set(e.target.value)}/></label>}
    {actions(page==='delete'?tr('Hapus chat','Delete chat'):page==='clear'?tr('Hapus semua','Delete all'):tr('Hapus akun','Delete account'),page==='removeAccount'&&value.trim().toLowerCase()!==(account?.email||account?.username))}
   </form>}
   {error&&<div role="alert" className="inline-error">{error}</div>}
  </div>
 </dialog>
}
