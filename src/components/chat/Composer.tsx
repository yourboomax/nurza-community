import {useEffect,useLayoutEffect,useRef,useState,type KeyboardEvent} from 'react'
import {motion,AnimatePresence} from 'motion/react'
import {HardDrive,ImageIcon,ArrowUp,Ellipsis,Check,ChevronRight,ChevronLeft,Square,SlidersHorizontal,FileUp,Paperclip,Link2,CodeXml,Globe2,BrainCircuit,MessageCircle,LoaderCircle,X,BookOpenText,ChevronDown} from 'lucide-react'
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
import {useLabels} from '../../guide/language'
import {promptGroups} from './prompts'

const englishModes = {
 chat: {label:'Automatic',placeholder:'Ask anything'},
 image: {label:'Create image',placeholder:'Describe your image or attach a reference'},
 research: {label:'Research',placeholder:'What would you like to research?'},
 coding: {label:'Coding',placeholder:'Describe the problem or paste your code'},
 reasoning: {label:'Reasoning',placeholder:'Enter a problem to work through'},
}
const englishHints = {
 default:'For everyday questions',
 medium:'Think through more steps, which can take longer',
 high:'Take extra time to work through difficult problems',
}
const icons={chat:MessageCircle,image:ImageIcon,coding:CodeXml,reasoning:BrainCircuit,research:Globe2}
export function Suggestions({model:m}:{model:Common['model']}){
 const [group,setGroup]=useState(-1)
 const prompts=promptGroups[useLabels().lang]
 const selected=prompts[group]
 if(m.exhausted)return null
 return <div className="suggestions">
   {!selected?<div className="suggest-list">{prompts.map(({icon:Icon,label,mode},i)=>
    (m.identity.pictures&&m.device.images?mode!=='coding':mode!=='image')&&(mode!=='research'||m.device.web)&&<button key={label} onClick={()=>setGroup(i)}><Icon size={16}/>{label}</button>)}</div>:
    <motion.div className="prompt-options" initial={{opacity:0,y:5}} animate={{opacity:1,y:0}}>
       <div><button className="small" onClick={()=>setGroup(-1)}><X size={14}/>{selected.label}</button></div>
       {selected.items.map(p=><button key={p} onClick={()=>{m.update({draft:p});m.setMode(selected.mode);setGroup(-1);focusChat()}}>{p}</button>)}
    </motion.div>}
 </div>
}

export function Composer({model:m,modal,home=false,empty=false,compact=false}:Common&{home?:boolean;empty?:boolean;compact?:boolean}){
 const labels=useLabels()
 const en=labels.lang==='en'
 const t=(id:string,english:string)=>en?english:id
 const options=en?englishModes:modes
 const [open,menu]=useState<'tools'|'other'|'level'|'mode'|null>(null)
 const [archive,setArchive]=useState<SelectionRequest|null>(null)
 const [adding,add]=useState(false),[over,hover]=useState(false)
 const host=useRef<HTMLDivElement>(null),text=useRef<HTMLTextAreaElement>(null),input=useRef<HTMLInputElement>(null),busy=useRef(false)
 const [progress,updateProgress]=useState('')
 const reading=useRef<AbortController|null>(null)
 useEffect(()=>()=>reading.current?.abort(),[m.data.current,m.account?.id,m.privateChat])
 const {originals}=m
 const {draft,files}=m.data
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
  if(list.length+files.length>3){m.notify(t('Maksimal tiga lampiran per pesan.','You can attach up to three files per message.'));return}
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
      if(prior.reduce((sum,item)=>sum+(item.bytes??0),f.size)>config.byteLimit)throw Error(t('Total berkas melebihi 15 MB.','The combined file size exceeds 15 MB.'))
      const remainingPages=config.pageLimit-prior.reduce((sum,item)=>sum+(item.text?.length??0),0)
      const item=await readAttachment(f,{remainingPages,signal:controller.signal,progress:updateProgress})
      if(canStore)local.set(item,f)
      items.push(item)
    }
   }
   if(!controller.signal.aborted&&host.current?.isConnected&&m.attach(items))
     for(const [item,file] of local)originals.current.set(item,file)
  }catch(e){if(!controller.signal.aborted)m.notify(e instanceof Error?e.message:t('Berkas tidak dapat dibaca.','Could not read this file.'))}
  finally{reading.current=null;updateProgress('');add(false);busy.current=false;if(host.current?.isConnected)focusChat()}
 }
 const send=()=>{if(enabled&&!pending){menu(null);void m.send(undefined,false,undefined,home)}}
 function keydown(e:KeyboardEvent<HTMLTextAreaElement>){
  if(e.key==='Enter'&&!e.nativeEvent.isComposing&&!e.shiftKey&&((m.device.enter&&!matchMedia('(pointer: coarse)').matches)||e.metaKey||e.ctrlKey)){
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
 if(m.exhausted&&!pending)return <section className="quota-gate" aria-label={t('Batas chat tamu','Guest message limit')}>
   <div><strong>{t('Lanjutkan percakapan Anda','Continue your conversation')}</strong><p>{t('10 pesan tamu sudah terpakai. Masuk atau daftar gratis untuk lanjut.','You’ve used your 10 guest messages. Sign in or create a free account to continue.')}</p></div>
   <div className="gate-actions"><a className="primary" href="/daftar">{labels.signup}</a><a className="secondary" href="/masuk">{labels.login}</a></div>
 </section>
 const selected=m.mode!=='chat'||((compact||home)&&m.level!=='default')
 const change=(k:Mode)=>{m.setMode(k);menu(null);focusChat()}
 return <div ref={host} className={'prompt-box'+(placeBottom?' menu-below':'')}>
   <motion.form layoutId={compact?undefined:'composer'} transition={{type:'spring',duration:.5,bounce:.08}}
    onSubmit={e=>{e.preventDefault();send()}} className={'composer composer-line'+(over?' over':'')+(selected?' with-tools':'')}
    onDragOver={e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();hover(true)}}}
    onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))hover(false)}}
    onDrop={e=>{e.preventDefault();hover(false);void upload(e.dataTransfer.files)}}>
    <input type="file" ref={input} multiple hidden tabIndex={-1} accept={allowed} aria-label={t('Tambah berkas','Attach files')} onChange={e=>{if(e.target.files)void upload([...e.target.files]);e.target.value=''}}/>
    {(files.length>0||adding)&&<div className="attachments">
      {files.map((f,i)=><AttachmentChip file={f} key={i} onStore={canStore&&originals.current.has(f)?()=>modal('storage',undefined,originals.current.get(f)):undefined} onClose={()=>m.update({files:files.filter((_,j)=>j!==i)})}/>)}
      {adding&&<span className="reading"><LoaderCircle className="spin" size={16}/><span role="status">{progress||t('Membaca berkas…','Reading files…')}</span>{progress&&<button type="button" className="icon-btn" aria-label={t('Batalkan pembacaan PDF','Stop reading PDF')} onClick={()=>reading.current?.abort()}><X size={15}/></button>}</span>}
    </div>}
    <button type="button" className="icon-btn add" aria-expanded={open!==null&&open!=='mode'} title={t('Lampiran dan alat','Attachments and tools')} aria-label={t('Tambahkan lampiran dan Alat, ','Attachments and tools, ')+options[m.mode].label} onClick={()=>menu(open&&open!=='mode'?null:'tools')}><Paperclip size={19}/></button>
    <textarea aria-label={t('Pesan untuk NURZA','Message NURZA')} ref={text} autoFocus={empty&&!home&&!compact&&!!draft} rows={1} maxLength={20000} value={draft} placeholder={!home&&m.mode==='chat'?t('Tanya NURZA','Ask NURZA'):options[m.mode].placeholder}
     autoCapitalize="sentences" onFocus={()=>menu(null)} onChange={e=>m.update({draft:e.target.value})} onKeyDown={keydown}
     onPaste={e=>{if(e.clipboardData.files.length){e.preventDefault();void upload([...e.clipboardData.files])}}}/>
    {(selected||home)&&<div className="active-tools">
     {home&&<button className="landing-mode" type="button" aria-label={t('Mode jawaban, ','Response mode, ')+options[m.mode].label} aria-expanded={open==='mode'} onClick={()=>menu(open==='mode'?null:'mode')}>
       {m.mode!=='chat'&&<ModeIcon size={16}/>}{options[m.mode].label}<ChevronDown size={15}/>
     </button>}
     {!home&&m.mode!=='chat'&&<button className="tool-chip" type="button" aria-label={t('Tutup ','Close ')+options[m.mode].label} onClick={()=>change('chat')}><ModeIcon size={16}/>{options[m.mode].label}<X size={14}/></button>}
     {(home||compact)&&m.level!=='default'&&m.mode!=='image'&&<button type="button" className="tool-chip" aria-label={t('Atur ketelitian','Set reasoning effort')} onClick={()=>menu(open==='level'?null:'level')}>{levels[m.level].label}</button>}
    </div>}
    <div className="composer-tools">
     {!home&&!compact&&m.mode!=='image'&&<button className="quality-switch" type="button" aria-expanded={open==='level'} aria-label={t('Atur ketelitian, ','Reasoning effort, ')+levels[m.level].label} onClick={()=>menu(open==='level'?null:'level')}>
       <span>{{default:t('Otomatis','Automatic'),medium:t('Sedang','Medium'),high:t('Tinggi','High')}[m.level]}</span><SlidersHorizontal size={17}/>
     </button>}
     {!pending&&m.device.dictate&&<Dictation model={m} voicePanel={!enabled&&!home&&!compact&&!adding}/>}
     {pending?<button type="button" className="submit" aria-label={t('Hentikan jawaban','Stop response')} onClick={m.stop}><Square fill="currentColor" size={14}/></button>:
       (enabled||home||compact||adding)&&<button type="submit" className="submit" disabled={!enabled} aria-label={t('Kirim pesan','Send message')}><ArrowUp size={21} strokeWidth={2.3}/></button>}
    </div>
    <AnimatePresence>
    {open&&<motion.div key={open} className={'popup tool-menu '+open} style={{maxHeight:placement.max,top:placeBottom?'calc(100% + 8px)':'auto',bottom:placeBottom?'auto':'calc(100% + 8px)'}} initial={{opacity:0,y:placeBottom?-4:4}} animate={{opacity:1,y:0}} exit={{opacity:0}} transition={{duration:.15}}>
      {open==='mode'&&(Object.keys(modes) as Mode[]).map(k=>{
        if(k==='image'&&(!m.identity.pictures||!m.device.images)||k==='research'&&!m.device.web)return null
        const Icon=icons[k]
        return <button type="button" key={k} aria-pressed={m.mode===k} onClick={()=>change(k)}><Icon/><span>{options[k].label}</span>{m.mode===k&&<Check/>}</button>
      })}
      {open==='tools'&&<>
       <button type="button" onClick={()=>{menu(null);input.current?.click()}}><FileUp/>{t('Tambahkan foto & file','Add photos & files')}</button>
       {canStore&&<button type="button" onClick={()=>{menu(null);modal('storage')}}><HardDrive/>{t('Berkas akun','Account files')}</button>}
       {m.device.web&&<button type="button" onClick={()=>{menu(null);modal('link')}}><Link2/>{t('Tambahkan tautan','Add a link')}</button>}
       <hr/>
       {(['image','research','reasoning'] as Mode[]).map(k=>{
         if(k==='image'&&(!m.identity.pictures||!m.device.images)||k==='research'&&!m.device.web)return null
         const Icon=icons[k]
         return <button type="button" key={k} aria-pressed={m.mode===k} onClick={()=>change(m.mode===k?'chat':k)}><Icon/><span>{options[k].label}</span>{m.mode===k&&<Check/>}</button>
       })}
       <button type="button" onClick={()=>menu('other')}><Ellipsis/><span>{t('Lainnya','More')}</span><ChevronRight/></button>
      </>}
      {open==='other'&&<>
       <button type="button" onClick={()=>menu('tools')}><ChevronLeft/>{t('Kembali','Back')}</button><hr/>
       <button type="button" aria-pressed={m.mode==='coding'} onClick={()=>change(m.mode==='coding'?'chat':'coding')}><CodeXml/><span>Coding</span>{m.mode==='coding'&&<Check/>}</button>
       <button type="button" onClick={()=>{menu(null);modal('examples')}}><BookOpenText/>{labels.example}</button>
       {m.mode!=='image'&&<button className="detail-option" type="button" onClick={()=>menu('level')}><SlidersHorizontal/><span>{t('Ketelitian','Reasoning effort')}</span><small>{levels[m.level].label}</small><ChevronRight/></button>}
      </>}
      {open==='level'&&<>
       <button type="button" onClick={()=>menu('other')}><ChevronLeft/>{t('Ketelitian jawaban','Reasoning effort')}</button><hr/>
       {(Object.keys(levels) as Level[]).map(k=><button type="button" key={k} onClick={()=>{m.setLevel(k);menu(null);focusChat()}}><span>{levels[k].label}<small>{en?englishHints[k]:levels[k].hint}</small></span>{m.level===k&&<Check/>}</button>)}

      </>}
    </motion.div>}
    </AnimatePresence>
   </motion.form>
   {archive&&<ArchivePicker request={archive} onDone={picked=>{setArchive(null);archive.finish(picked)}}/>}
   {quota&&quota.remaining>0&&quota.remaining<=3&&<div className="quota-left" role="status">{quota.remaining} {t('pesan tamu tersisa',quota.remaining===1?'guest message left':'guest messages left')} · <a href="/masuk">{labels.login}</a></div>}
 </div>
}
