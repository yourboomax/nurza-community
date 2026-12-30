import {useEffect,useRef,useState,type FormEvent} from 'react'
import {HardDrive,ArrowLeft,UsersRound,BookOpen,Bookmark,ChevronDown,ChevronRight,History,Image as ImageIcon,Clock3,Settings2,Globe,FileText,Keyboard,Link2,LogOut,MessageCircle,Monitor,Search,ShieldCheck,Trash2,X} from 'lucide-react'
import {api,errorText,type Device} from '../services/api'
import {Storage} from './Storage'
import {EditorLinks} from './EditorLinks'
import {Preferences} from './Preferences'
import {makeLink} from '../services/files'
import {focusChat,isMac} from '../lib/actions'
import {promptGroups} from './chat/prompts'
import type {Language} from '../guide/language'
import type {Common} from '../chat/useSession'
import type {Overlay} from '../types'

export type Theme='light'|'dark'|'system'
const titles={search:'Cari chat',settings:'Pengaturan',preferences:'Memori & akses offline',saved:'Jawaban tersimpan',files:'Lampiran',storage:'Berkas akun',privacy:'Privasi',rename:'Ubah nama chat',delete:'Hapus chat ini?',clear:'Hapus semua chat?',removeAccount:'Hapus akun?',link:'Tambahkan tautan',examples:'Contoh pertanyaan',editor:'VS Code dan CLI',sessions:'Perangkat aktif',shortcuts:'Pintasan keyboard',about:'Tentang NURZA',logout:'Keluar dari NURZA?'}
type Props=Common&{lang:Language;page:Exclude<Overlay,null>;id?:string;initialFile?:File;theme:Theme;onTheme:(t:Theme)=>void}
export function Dialogs({model:m,modal,page,id,initialFile,theme,onTheme,lang}:Props){
 const en=lang==='en'&&(page==='link'||page==='examples')
 const title=en?(page==='link'?'Add a link':'Sample prompts'):titles[page]
 const ref=useRef<HTMLDialogElement>(null)
 const t=m.data.threads.find(c=>c.id===id)
 const [value,set]=useState(page==='rename'?t?.title||'':page==='settings'?m.account?.name||'':'')
 const [devices,list]=useState<Device[]>([])
 const [all,everywhere]=useState(false)
 const [error,fail]=useState(''),[busy,loading]=useState(false)
 const close=()=>modal(null)
 const account=m.account
 const danger=['clear','removeAccount','delete'].includes(page)
 const search=page==='search'||page==='saved'||page==='files'
 const needle=value.trim().toLocaleLowerCase()
 const hits=search?m.data.threads.flatMap(c=>{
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
   if(page==='settings'&&account){
     if(!text){fail('Nama tidak boleh kosong.');return}
     await m.rename(text)
   }
   if(page==='rename'&&t){
     if(!text){fail('Nama chat tidak boleh kosong.');return}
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
 return <dialog ref={ref} className={'pop-window '+page} aria-labelledby="modal-title" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current)close()}}>
  <div className="pop-content">
   <div className="dialog-heading">
    {['preferences','editor','sessions','shortcuts','clear','removeAccount'].includes(page)&&<button className="icon-btn" onClick={()=>modal('settings')} aria-label="Kembali"><ArrowLeft/></button>}
    <h2 id="modal-title">{title}</h2>
    <button className="close icon-btn" type="button" aria-label={en?'Close':'Tutup'} onClick={close}><X/></button>
   </div>
   {page==='storage'&&account&&!m.privateChat&&<Storage key={account.id} model={m} owner={account.id} initialFile={initialFile} close={close}/>}
   {page==='files'&&account&&!m.privateChat&&<button className="storage-shortcut" onClick={()=>modal('storage')}><HardDrive size={19}/>Berkas akun <span>200 MB</span><ChevronRight size={17}/></button>}
   {search&&<>
     <label className="result-query"><Search size={19}/><input value={value} onChange={e=>set(e.target.value)} type="search" aria-label="Kata kunci" placeholder={page==='files'?'Cari nama berkas atau chat':'Cari di percakapan Anda'}/></label>
     <div className="result-list">
      {hits.length?hits.slice(0,80).map(h=><button key={h.id+h.entry} onClick={()=>{
       m.choose(h.id);close();requestAnimationFrame(()=>document.getElementById('entry-'+h.entry)?.scrollIntoView({block:'center'}))
      }}>
       {page==='files'?<FileText/>:page==='saved'?<Bookmark/>:<MessageCircle/>}
       <span><b>{h.title}</b><small>{h.body}</small></span>
      </button>):<p>{needle?'Tidak ada hasil yang cocok.':page==='files'?'Nama berkas yang Anda gunakan akan muncul di sini.':page==='saved'?'Pilih ikon penanda di bawah jawaban untuk menyimpannya.':'Belum ada percakapan. Ketik pertanyaan untuk memulai.'}</p>}
     </div>
     {page==='files'&&<small>Riwayat mencatat nama berkas. {account?'Gunakan Berkas akun untuk menyimpan dan melampirkan kembali berkas pilihan Anda.':'Untuk membacanya lagi setelah memuat ulang, unggah ulang berkasnya.'}</small>}
   </>}
   {page==='settings'&&<>
     {account?<form className="settings-name" onSubmit={submit}>
       <label>Nama panggilan<input value={value} onChange={e=>set(e.target.value)} maxLength={48} required/></label>
       <button className="secondary" disabled={!value.trim()||value===account.name||busy}>Simpan</button><small>{account.email||'@'+account.username}</small>
     </form>:<p>Anda mengobrol sebagai tamu. Riwayat hanya tersimpan di browser ini.{m.identity.accounts&&<> <a href="/daftar" onClick={close}>Buat akun</a></>}</p>}
     <div className="settings-list">
       <label>Tampilan<select value={theme} onChange={e=>onTheme(e.target.value as Theme)}><option value="light">Terang</option><option value="dark">Gelap</option><option value="system">Ikuti sistem</option></select></label>
       <button onClick={()=>modal('privacy')}><ShieldCheck/>Privasi<ChevronRight/></button>
       {account&&!m.privateChat&&<button onClick={()=>modal('storage')}><HardDrive/>Berkas akun<ChevronRight/></button>}
       {account&&!m.privateChat&&<button onClick={()=>modal('preferences')}><History/>Memori &amp; akses offline<ChevronRight/></button>}
       {account&&!m.privateChat&&<button onClick={()=>modal('editor')}><Monitor/>VS Code dan CLI<ChevronRight/></button>}
       {account&&<button onClick={()=>modal('sessions')}><Monitor/>Perangkat aktif<ChevronRight/></button>}
       <button onClick={()=>modal('shortcuts')}><Keyboard/>Pintasan keyboard<ChevronRight/></button>
       <a href="/docs" target={m.privateChat||m.data.files.length?'_blank':undefined} rel="noreferrer" onClick={close}><BookOpen/>Panduan NURZA<ChevronRight/></a>
       <a href="https://github.com/yourboomax/nurza-community" target="_blank" rel="noopener noreferrer" aria-label="NURZA Community di GitHub, buka tab baru"><UsersRound/>NURZA Community<ChevronRight/></a>
       {!m.privateChat&&!!m.data.threads.length&&<button onClick={()=>modal('clear')} className="danger-text"><Trash2/>Hapus semua chat</button>}
       {account&&<><button onClick={()=>modal('logout')}><LogOut/>Keluar</button><button onClick={()=>modal('removeAccount')} className="danger-text"><Trash2/>Hapus akun</button></>}
     </div>
   </>}
   {page==='preferences'&&account&&!m.privateChat&&<Preferences key={account.id} owner={account.id} threads={m.data.threads} onChange={m.dismissMemory}/>}
   {page==='editor'&&account&&!m.privateChat&&<EditorLinks key={account.id} owner={account.id} name={account.name} initial={id?.startsWith("cli")?"cli":"vscode"} request={id?.split(":")[1]}/>}
   {page==='sessions'&&<div className="devices">{devices.map(d=><div key={d.id}><Monitor/><span>{d.label}<small>{d.current?'Perangkat ini':new Date(d.seen).toLocaleString('id-ID')}</small></span>{!d.current&&<button className="secondary" onClick={()=>void revoke(d.id)} disabled={busy}>Keluar</button>}</div>)}{busy&&<small>Memuat…</small>}</div>}
   {page==='privacy'&&<>
    <p className="privacy-summary">{m.privateChat?'Chat sementara tidak muncul di riwayat.':account?'Riwayat chat Anda tersimpan di akun NURZA.':'Sebagai tamu, riwayat chat Anda tersimpan di browser ini.'}</p>
    <div className="privacy-topics">
     <details name="privacy"><summary><History/>Riwayat chat<ChevronDown/></summary>
      <p>Orang yang memakai profil browser yang sama bisa membaca riwayat tamu. Untuk menghapus chat, buka menu di samping judulnya. Pilih Pengaturan untuk menghapus semua chat.</p>
      {m.identity.accounts&&<p>Chat akun tersimpan di server UNH. Saat mendaftar, Anda bisa memilih untuk memindahkan riwayat teks tamu ke akun.</p>}
     </details>
     <details name="privacy"><summary><Clock3/>Chat sementara<ChevronDown/></summary>
      <p>Pesan tidak masuk riwayat. Chat hilang saat ditutup atau halaman dimuat ulang. Batas pesan tamu tetap berlaku.</p>
     </details>
     <details name="privacy"><summary><ImageIcon/>Gambar dan lampiran<ChevronDown/></summary>
      <p>NURZA mengirim teks atau gambar dari lampiran yang diperlukan untuk menjawab. Riwayat hanya mencatat nama dan informasi berkas.</p>
      <p>Jika Anda memilih Simpan ke akun, berkas asli disimpan terpisah hingga Anda menghapus berkas atau akun. Batas total 200 MB per akun. Menghapus chat tidak menghapus berkas akun.</p>
      <p>Di situs publik, tamu dapat membuat satu gambar per profil browser. Setelah masuk, Anda dapat membuat tiga gambar per hari. Jatah akun diperbarui pukul 00.00 WIB. Hanya gambar yang berhasil dibuat yang dihitung.</p>
      <p>Unduh gambar buatan NURZA agar tidak hilang. Browser ini menyimpannya hingga 24 jam. Gambar akun dihapus dari browser saat Anda keluar dan tidak muncul di perangkat lain. Di chat sementara, gambar hanya ada di tab ini.</p>
     </details>
     <details name="privacy"><summary><Globe/>Cara data digunakan<ChevronDown/></summary>
      <p>Pesan, konteks dan lampiran yang diperlukan dikirim ke penyedia AI. Penyedia dapat menyimpan data sesuai kebijakannya. Hindari kata sandi dan data pribadi.</p>
      <p>Riset, Otomatis dan Reasoning dapat mengirim kata kunci ke mesin pencari. Tulis “tanpa pencarian web” untuk melewati pencarian di mode Otomatis atau Reasoning.</p>
      <p>Monitor menyimpan metrik layanan dan kategori risiko selama 30 hari tanpa isi chat, berkas, identitas akun atau alamat IP.</p>
      <p>Untuk keamanan akun, waktu masuk, alamat IP dan jenis perangkat dicatat terpisah selama 30 hari dan dapat dilihat pengelola NURZA yang berwenang.</p>
      <p>Jika Anda memilih Laporkan jawaban, developer dapat membaca alasan dan catatan Anda. Cuplikan bisa disunting dan hanya dikirim jika Anda mencentangnya lalu mengirim laporan. Laporan tersimpan terpisah hingga 30 hari meski chat dihapus.</p>
     </details>
     {m.identity.authMode==='public'&&<details name="privacy"><summary><ShieldCheck/>Akses dan keamanan<ChevronDown/></summary>
      <p>Cookie menandai batas 10 pesan tamu per profil browser. Menghapus riwayat tidak mengisi ulang jatah. NURZA membatasi permintaan per jaringan dan perangkat untuk mencegah penyalahgunaan.</p>
      <p>Sesi masuk berlaku hingga 30 hari. Anda bisa mengeluarkan perangkat lain lewat Pengaturan.</p>
      {m.identity.emailLogin&&<p>Resend mengirim kode masuk dan notifikasi keamanan ke email Anda tanpa isi chat.</p>}
      {m.identity.googleLogin&&<p>Tombol masuk dimuat dari Google. NURZA memakai ID Google, nama, dan email terverifikasi untuk mengenali akun. Isi chat tidak dikirim untuk login.</p>}
     </details>}
    </div>
    <div className="privacy-actions">
      <a href="/privasi.html" target="_blank" rel="noreferrer">Kebijakan privasi lengkap</a>
      <button type="button" className="secondary" onClick={()=>modal('settings')}><Settings2 size={16}/>Pengaturan</button>
    </div>
   </>}
   {page==='shortcuts'&&<div className="keys">{[['Cari chat',isMac()?'⌘ K':'Ctrl K'],['Chat baru',isMac()?'⇧ ⌘ O':'Ctrl Shift O'],['Kirim pesan','Enter'],['Baris baru','Shift Enter'],['Tutup menu','Esc']].map(([label,key])=><p key={key}>{label} <kbd>{key}</kbd></p>)}</div>}
   {page==='examples'&&<div className="examples-list">{promptGroups[lang].filter(p=>p.mode!=='image'||m.identity.pictures).map(({mode,label,icon:Icon,items})=><div key={label}><h3><Icon size={18}/>{label}</h3>{items.map(text=><button key={text} onClick={()=>{m.update({draft:text});m.setMode(mode);close();focusChat()}}>{text}</button>)}</div>)}</div>}
   {page==='rename'&&<form onSubmit={submit}><label>Nama chat<input required value={value} maxLength={100} onChange={e=>set(e.target.value)}/></label>{actions('Simpan',!value.trim())}</form>}
   {page==='link'&&<form onSubmit={submit}><label><span><Link2 size={16}/> {en?'Public URL':'Tautan publik'}</span><input type="url" placeholder={en?'https://example.org/article':'https://contoh.id/artikel'} maxLength={2000} required value={value} onChange={e=>set(e.target.value)}/></label><p>{en?'Use a public page that opens without signing in. Leave out access codes and private links.':'Gunakan halaman tanpa login. Jangan sertakan kode akses atau tautan privat.'}</p>{actions(en?'Add':'Tambahkan',!value.trim())}</form>}
   {page==='logout'&&<form onSubmit={submit}><p>Riwayat akun Anda tetap tersimpan.</p><label className="checkbox"><input type="checkbox" checked={all} onChange={e=>everywhere(e.target.checked)}/> Keluar di semua perangkat</label>{actions('Keluar')}</form>}
   {danger&&<form onSubmit={submit}>
    <p>{page==='delete'?'“'+(t?.title||'')+'” beserta semua pesannya akan dihapus.':page==='clear'?'Seluruh riwayat, termasuk chat yang disematkan dan jawaban tersimpan, akan dihapus. Berkas akun tetap tersedia.':'Semua sesi akan diakhiri. Akun, semua percakapan dan berkas akun Anda akan dihapus.'} Tindakan ini tidak dapat dibatalkan.</p>
    {page==='removeAccount'&&<label>Masukkan {account?.email||account?.username} untuk mengonfirmasi<input required type={account?.email?'email':'text'} autoComplete="off" value={value} onChange={e=>set(e.target.value)}/></label>}
    {actions(page==='delete'?'Hapus chat':page==='clear'?'Hapus semua':'Hapus akun',page==='removeAccount'&&value.trim().toLowerCase()!==(account?.email||account?.username))}
   </form>}
   {error&&<div role="alert" className="inline-error">{error}</div>}
  </div>
 </dialog>
}
