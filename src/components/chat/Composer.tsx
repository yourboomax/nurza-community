import {useEffect,useLayoutEffect,useRef,useState,type KeyboardEvent} from 'react'
import {motion,AnimatePresence} from 'motion/react'
import {HardDrive,ImagePlus,ArrowUp,Plus,Check,ChevronRight,ChevronLeft,Square,SlidersHorizontal,Paperclip,Link2,CodeXml,Globe2,BrainCircuit,MessageCircle,LoaderCircle,X,Sparkle, GraduationCap,Lightbulb,PenLine,CalendarDays} from 'lucide-react'
import {type Common} from '../../chat/useSession'
import {focusChat} from '../../lib/actions'
import {Dictation} from './Dictation'
import {ArchivePicker, type SelectionRequest} from './ArchivePicker'
import type {Attachment} from '../../types'
import {AttachmentChip} from './AttachmentChip'
import {config} from '../../config'
import {allowed,readAttachment} from '../../services/files'
import {type Mode,modes} from '../../modes'
import {levels,type Level} from '../../levels'
const icons={chat:MessageCircle,image:ImagePlus,coding:CodeXml,reasoning:BrainCircuit,research:Globe2}
export const prompts=[
 {icon:PenLine, label:'Bantu menulis',items:['Bantu saya menulis email lamaran magang','Rapikan catatan rapat saya menjadi daftar tindak lanjut','Buat naskah presentasi dua menit tentang energi bersih']},
 {icon:ImagePlus,label:'Buat gambar',items:['Buat poster bergaya minimalis untuk festival musik di tepi laut','Buat ilustrasi kota kecil di pegunungan dengan gaya cat air','Buat gambar kucing tidur di bawah jendela dengan tanaman hijau, gaya buku anak']},
 {icon:Lightbulb,label:'Cari ide',items:['Beri ide usaha hari Minggu dengan modal Rp100.000','Bantu saya menemukan topik skripsi tentang teknologi','Cari ide hadiah untuk teman wisuda']},
 {icon:GraduationCap,label:'Belajar',items:['Kenapa langit saat matahari terbenam berwarna jingga?','Ajari saya cara kerja AI lewat contoh sehari-hari','Latih saya berbicara bahasa Inggris untuk wawancara']},
 {icon:CodeXml,label:'Coding',items:['Buat halaman profil sederhana dengan HTML dan CSS','Jelaskan cara kerja API untuk pemula','Bantu saya mempelajari Python dari nol']},
 {icon:CalendarDays,label:'Buat rencana',items:['Susun rencana liburan tiga hari di Yogyakarta','Bantu saya menata jadwal kerja untuk minggu depan','Buat rencana makan hemat untuk dua orang selama seminggu']},
]
export function Suggestions({model:m}:{model:Common['model']}){
 const [group,setGroup]=useState(-1)
 const selected=prompts[group]
 if(m.exhausted)return null
 return <div className="suggestions">
   {!selected?<div className="suggest-list">{prompts.map(({icon:Icon,label},i)=>
    (m.identity.pictures?label!=='Coding':label!=='Buat gambar')&&<button key={label} onClick={()=>setGroup(i)}><Icon size={16}/>{label}</button>)}</div>:
    <motion.div className="prompt-options" initial={{opacity:0,y:5}} animate={{opacity:1,y:0}}>
       <div><button className="small" onClick={()=>setGroup(-1)}><X size={14}/>{selected.label}</button></div>
       {selected.items.map(p=><button key={p} onClick={()=>{m.update({draft:p});m.setMode(selected.label==='Coding'?'coding':selected.label==='Buat gambar'?'image':'chat');setGroup(-1);focusChat()}}>{p}</button>)}
    </motion.div>}
 </div>
}

export function Composer({model:m,modal,home=false,empty=false,compact=false}:Common&{home?:boolean;empty?:boolean;compact?:boolean}){
 const [open,menu]=useState<'plus'|'other'|'level'|null>(null)
 const [archive,setArchive]=useState<SelectionRequest|null>(null)
 const [adding,add]=useState(false),[over,hover]=useState(false)
 const host=useRef<HTMLDivElement>(null),text=useRef<HTMLTextAreaElement>(null),input=useRef<HTMLInputElement>(null),busy=useRef(false)
 const [progress,updateProgress]=useState('')
 const reading=useRef<AbortController|null>(null)
 useEffect(()=>()=>reading.current?.abort(),[m.data.current,m.account?.id,m.privateChat])
 // Original bytes never enter a thread or a chat request. Drop the local handle
 // when the draft attachment is removed, sent, or its account is switched.
 const originals=useRef(new Map<Attachment,File>())
 const {draft,files}=m.data
 useEffect(()=>{for(const f of originals.current.keys())if(!files.includes(f))originals.current.delete(f)},[files])
 const canStore=!!m.account&&!m.privateChat&&!compact
 const pending=m.responding&&!home
 const enabled=!adding&&m.ready&&!!(draft.trim()||files.length)
 const ModeIcon=m.mode==='chat'?SlidersHorizontal:icons[m.mode]
 useEffect(()=>{
  if(!open)return
  const outside=(e:PointerEvent)=>{if(!host.current?.contains(e.target as Node))menu(null)}
  const key=(e:globalThis.KeyboardEvent)=>{if(e.key==='Escape'){menu(null);text.current?.focus()}}
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key)
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key)}
 },[open])
 useEffect(()=>{
   const el=text.current
   if(!el)return
   el.style.height='auto';el.style.height= Math.min(el.scrollHeight,Math.max(100,Math.min(innerHeight*.28,224)))+'px'
 },[draft])
 async function upload(list:FileList|File[]){
  if(!list.length||busy.current)return
  if(list.length+files.length>3){m.notify('Maksimal tiga lampiran per pesan.');return}
  const controller=new AbortController()
  reading.current=controller
  busy.current=true;add(true)
  try{
   const items:Attachment[]=[]
   const local=new Map<Attachment,File>()
   for(const f of Array.from(list)){
    if(controller.signal.aborted||!host.current?.isConnected)return
    updateProgress('')
    if(/\.zip$/i.test(f.name)){
      const picked=await new Promise<Attachment[]|null>(finish=>setArchive({file:f,prior:[...files,...items],finish}))
      if(!picked)return
      items.push(...picked)
    }else{
      const prior=[...files,...items]
      if(prior.reduce((sum,item)=>sum+(item.bytes??0),f.size)>config.byteLimit)throw Error('Total berkas melebihi 15 MB.')
      const remainingPages=config.pageLimit-prior.reduce((sum,item)=>sum+(item.text?.length??0),0)
      const item=await readAttachment(f,{remainingPages,signal:controller.signal,progress:updateProgress})
      if(canStore)local.set(item,f)
      items.push(item)
    }
   }
   if(!controller.signal.aborted&&host.current?.isConnected&&m.attach(items))
     for(const [item,file] of local)originals.current.set(item,file)
  }catch(e){if(!controller.signal.aborted)m.notify(e instanceof Error?e.message:'Berkas tidak dapat dibaca.')}
  finally{reading.current=null;updateProgress('');add(false);busy.current=false;if(host.current?.isConnected)focusChat()}
 }
 const send=()=>{if(enabled&&!pending){menu(null);void m.send(undefined,false,undefined,home)}}
 function keydown(e:KeyboardEvent<HTMLTextAreaElement>){
  if(e.key==='Enter'&&!e.nativeEvent.isComposing&&!e.shiftKey&&(!matchMedia('(pointer: coarse)').matches||e.metaKey||e.ctrlKey)){
   e.preventDefault();send()
  }
 }
 const [placement,layout]=useState({below:empty,max:324})
 useLayoutEffect(()=>{
  if(!open||!host.current)return
  const el=host.current.querySelector('form')!
  const viewport=window.visualViewport
  const measure=()=>{
   const box=el.getBoundingClientRect()
   const edge=host.current?.closest('.start-area')?.getBoundingClientRect()
   const top=Math.max(viewport?.offsetTop||0,edge?.top||0)
   const bottom=Math.min((viewport?.offsetTop||0)+(viewport?.height||innerHeight),edge?.bottom||innerHeight)
   const up=box.top-top-18,down=bottom-box.bottom-18
   const below=empty&&(down>=300||down>up)
   layout({below,max:Math.max(72,Math.floor(below?down:up))})
  }
  measure()
  window.addEventListener('resize',measure)
  viewport?.addEventListener('resize',measure)
  return()=>{window.removeEventListener('resize',measure);viewport?.removeEventListener('resize',measure)}
 },[empty,open])
 const placeBottom=placement.below
 const quota=m.identity.quota
 if(m.exhausted&&!pending)return <section className="quota-gate" aria-label="Batas chat tamu">
   <div><strong>Lanjutkan percakapan Anda</strong><p>10 pesan tamu sudah terpakai. Masuk atau daftar gratis untuk lanjut.</p></div>
   <div className="gate-actions"><a className="primary" href="/daftar">Daftar gratis</a><a className="secondary" href="/masuk">Masuk</a></div>
 </section>
 const selected=m.mode!=='chat'||((compact||home)&&m.level!=='default')
 const change=(k:Mode)=>{m.setMode(k);menu(null);focusChat()}
 return <div ref={host} className={'prompt-box'+(placeBottom?' menu-below':'')}>
   <motion.form layoutId={compact?undefined:'composer'} transition={{type:'spring',duration:.5,bounce:.08}}
    onSubmit={e=>{e.preventDefault();send()}} className={'composer composer-line'+(over?' over':'')+(selected?' with-tools':'')}
    onDragOver={e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();hover(true)}}}
    onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))hover(false)}}
    onDrop={e=>{e.preventDefault();hover(false);void upload(e.dataTransfer.files)}}>
    <input type="file" ref={input} multiple hidden tabIndex={-1} accept={allowed} aria-label="Tambah berkas" onChange={e=>{if(e.target.files)void upload([...e.target.files]);e.target.value=''}}/>
    {(files.length>0||adding)&&<div className="attachments">
      {files.map((f,i)=><AttachmentChip file={f} key={i} onStore={canStore&&originals.current.has(f)?()=>modal('storage',undefined,originals.current.get(f)):undefined} onClose={()=>m.update({files:files.filter((_,j)=>j!==i)})}/>)}
      {adding&&<span className="reading"><LoaderCircle className="spin" size={16}/><span role="status">{progress||'Membaca berkas…'}</span>{progress&&<button type="button" className="icon-btn" aria-label="Batalkan pembacaan PDF" onClick={()=>reading.current?.abort()}><X size={15}/></button>}</span>}
    </div>}
    <button type="button" className="icon-btn add" aria-expanded={open!==null} title="Lampiran dan alat" aria-label={'Tambahkan lampiran dan Alat, '+modes[m.mode].label} onClick={()=>menu(open?null:'plus')}><Plus size={22}/></button>
    <textarea aria-label="Pesan untuk NURZA" ref={text} rows={1} maxLength={20000} value={draft} placeholder={!home&&m.mode==='chat'?'Tanya NURZA':modes[m.mode].placeholder}
     autoCapitalize="sentences" onFocus={()=>menu(null)} onChange={e=>m.update({draft:e.target.value})} onKeyDown={keydown}
     onPaste={e=>{if(e.clipboardData.files.length){e.preventDefault();void upload([...e.clipboardData.files])}}}/>
    {selected&&<div className="active-tools">
     {m.mode!=='chat'&&<button className="tool-chip" type="button" aria-label={'Tutup '+modes[m.mode].label} onClick={()=>change('chat')}><ModeIcon size={16}/>{modes[m.mode].label}<X size={14}/></button>}
     {(home||compact)&&m.level!=='default'&&m.mode!=='image'&&<button type="button" className="tool-chip" aria-label="Atur ketelitian" onClick={()=>menu(open==='level'?null:'level')}>{levels[m.level].label}</button>}
    </div>}
    <div className="composer-tools">
     {!home&&!compact&&m.mode!=='image'&&<button className="quality-switch" type="button" aria-expanded={open==='level'} aria-label={'Atur ketelitian, '+levels[m.level].label} onClick={()=>menu(open==='level'?null:'level')}>
       <span>{{default:'Otomatis',medium:'Sedang',high:'Tinggi'}[m.level]}</span><SlidersHorizontal size={17}/>
     </button>}
     {!pending&&<Dictation model={m} voicePanel={!enabled&&!home&&!compact&&!adding}/>}
     {pending?<button type="button" className="submit" aria-label="Hentikan jawaban" onClick={m.stop}><Square fill="currentColor" size={14}/></button>:
       (enabled||home||compact||adding)&&<button type="submit" className="submit" disabled={!enabled} aria-label="Kirim pesan"><ArrowUp size={21} strokeWidth={2.3}/></button>}
    </div>
    <AnimatePresence>
    {open&&<motion.div key={open} className={'popup tool-menu '+open} style={{maxHeight:placement.max,top:placeBottom?'calc(100% + 8px)':'auto',bottom:placeBottom?'auto':'calc(100% + 8px)'}} initial={{opacity:0,y:placeBottom?-4:4}} animate={{opacity:1,y:0}} exit={{opacity:0}} transition={{duration:.15}}>
      {open==='plus'&&<>
       <button type="button" onClick={()=>{menu(null);input.current?.click()}}><Paperclip/>Tambahkan foto &amp; file</button>
       {canStore&&<button type="button" onClick={()=>{menu(null);modal('storage')}}><HardDrive/>Berkas akun</button>}
       <button type="button" onClick={()=>{menu(null);modal('link')}}><Link2/>Tambahkan tautan</button>
       <hr/>
       {(['image','research','reasoning'] as Mode[]).map(k=>{
         if(k==='image'&&!m.identity.pictures)return null
         const Icon=icons[k]
         return <button type="button" key={k} aria-pressed={m.mode===k} onClick={()=>change(m.mode===k?'chat':k)}><Icon/><span>{modes[k].label}</span>{m.mode===k&&<Check/>}</button>
       })}
       <button type="button" onClick={()=>menu('other')}><Plus/><span>Lainnya</span><ChevronRight/></button>
      </>}
      {open==='other'&&<>
       <button type="button" onClick={()=>menu('plus')}><ChevronLeft/>Kembali</button><hr/>
       <button type="button" aria-pressed={m.mode==='coding'} onClick={()=>change(m.mode==='coding'?'chat':'coding')}><CodeXml/><span>Coding</span>{m.mode==='coding'&&<Check/>}</button>
       <button type="button" onClick={()=>{menu(null);modal('examples')}}><Sparkle/>Contoh pertanyaan</button>
       {m.mode!=='image'&&<button className="detail-option" type="button" onClick={()=>menu('level')}><SlidersHorizontal/><span>Ketelitian</span><small>{levels[m.level].label}</small><ChevronRight/></button>}
      </>}
      {open==='level'&&<>
       <button type="button" onClick={()=>menu('other')}><ChevronLeft/>Ketelitian jawaban</button><hr/>
       {(Object.keys(levels) as Level[]).map(k=><button type="button" key={k} onClick={()=>{m.setLevel(k);menu(null);focusChat()}}><span>{levels[k].label}<small>{levels[k].hint}</small></span>{m.level===k&&<Check/>}</button>)}

      </>}
    </motion.div>}
    </AnimatePresence>
   </motion.form>
   {archive&&<ArchivePicker request={archive} onDone={picked=>{setArchive(null);archive.finish(picked)}}/>}
   {quota&&quota.remaining>0&&quota.remaining<=3&&<div className="quota-left" role="status">{quota.remaining} pesan tamu tersisa · <a href="/masuk">Masuk</a></div>}
 </div>
}
