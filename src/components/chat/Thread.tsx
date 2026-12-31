import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {motion} from 'motion/react'
import {ArrowDown, Bookmark, Check, ChevronDown, CircleAlert, Copy, Globe2, Pencil, RefreshCw, ThumbsDown, ThumbsUp, Volume2, VolumeX} from 'lucide-react'
import {MemoryCard} from './MemoryCard'
import {Report} from './Report'
import {Picture} from './Picture'
import {Activity} from './Activity'
import {RichText} from './RichText'
import {AttachmentChip} from './AttachmentChip'
import {Mark} from '../Brand'
import {modes} from '../../modes'
import {illustrationChoice,realisticReady} from '../../../shared/picture-labels.ts'
import {useLabels,useText} from '../../guide/language'
import {speechOptions} from '../../settings/device'
import {copyText,reduced} from '../../lib/actions'
import type {Session} from '../../chat/useSession'
import type {Entry} from '../../types'

function Message({entry:e,model:m,tail,description}:{entry:Entry;model:Session;tail:boolean;description:string}){
 const tr=useText(),lang=useLabels().lang
 const human=e.role==='user'
 const [copied,done]=useState(false),[editing,edit]=useState(false),[draft,set]=useState(e.body),[speaking,speak]=useState(false)
 const timer=useRef(0),voice=useRef<SpeechSynthesisUtterance|null>(null)
 const canRead=typeof speechSynthesis!=='undefined'&&typeof SpeechSynthesisUtterance!=='undefined'
 useEffect(()=>()=>{clearTimeout(timer.current);if(voice.current){voice.current.onend=null;voice.current.onerror=null;speechSynthesis.cancel()}},[])
 async function copy(){
   try{await copyText(m.device.copyMarkdown?e.body:(document.getElementById('entry-'+e.id)?.querySelector<HTMLElement>('.prose')?.innerText||e.body));done(true);clearTimeout(timer.current);timer.current=window.setTimeout(()=>done(false),1600)}
   catch{m.notify(tr("Pilih teks lalu salin secara manual.", "Select and copy the text manually."))}
 }
 function listen(){
   speechSynthesis.cancel()
   if(speaking){speak(false);return}
   const task=new SpeechSynthesisUtterance(e.body.replace(/[*#_`]/g,''))
   speechOptions(task,m.device,lang)
   task.onend=()=>{speak(false);voice.current=null}
   task.onerror=event=>{speak(false);voice.current=null;if(event.error!=='canceled'&&event.error!=='interrupted')m.notify(tr("Pembaca suara tidak tersedia.", "Read aloud is unavailable."))}
   voice.current=task;speak(true);speechSynthesis.speak(task)
 }
 const reaction=(which:'up'|'down')=>m.editEntry(e.id,{reaction:e.reaction===which?undefined:which})
 return <article id={'entry-'+e.id} className={'entry '+(human?'human':'bot')+(e.pending?' writing':'')} aria-label={human?tr("Anda", "You"):'NURZA'}>
   {!human&&<div className="bot-label"><Mark size={23}/><b>NURZA</b>{e.mode&&e.mode!=='chat'&&<span>{modes[e.mode].label}</span>}</div>}
   {!!e.files?.length&&<div className="attachments">{e.files.map((f,i)=><AttachmentChip key={i} file={f}/>)}</div>}
   {editing?<form className="edit" onSubmit={ev=>{ev.preventDefault();if(!draft.trim())return;edit(false);void m.send(draft,false,e.id)}}>
     <textarea value={draft} autoFocus onChange={ev=>set(ev.target.value)} rows={4} aria-label={tr("Sunting pesan","Edit message")} maxLength={20000}/>
     <small>{tr("Pesan ini akan membuka percakapan baru.","This message starts a new chat.")}</small>
     <div className="actions"><button type="button" className="secondary" onClick={()=>{edit(false);set(e.body)}}>{tr("Batal","Cancel")}</button><button className="primary" disabled={!draft.trim()||m.responding}>{tr("Kirim","Send")}</button></div>
   </form>:human?<div className="bubble" dir="auto">{e.body}</div>:<>
    {e.reasoning&&<details className="explain"><summary>{tr("Ringkasan langkah ","Steps taken ")}<ChevronDown size={15}/></summary><RichText text={e.reasoning}/></details>}
    {e.pending&&!e.body&&<Activity entry={e} files={m.current?.entries.at(-2)?.files}/>}
    {e.illustrated&&<Picture entry={e} stored={!m.privateChat} owner={m.account?.id} description={description}/>}
    {e.illustrated&&e.body===realisticReady&&<p className="art-note">{e.body}</p>}
    {e.body&&!e.illustrated&&<div className={'prose'+(e.error?' is-error':'')} dir="auto">{e.error&&<CircleAlert size={19}/>}<RichText text={e.body}/></div>}
    {e.stopped&&e.body!=='Jawaban dihentikan.'&&<small>{tr("Jawaban dihentikan.","Response stopped.")}</small>}
    {!!e.refs?.length&&<div className="references">{e.refs.map((r,i)=><a href={r.url} key={i} title={r.name} target="_blank" rel="noreferrer"><Globe2 size={14}/><span>{i+1}. {r.name}</span></a>)}</div>}
   </>}
   {!editing&&!e.pending&&<div className="message-actions">
     <button aria-label={copied?tr("Tersalin", "Copied"):tr("Salin pesan", "Copy message")} title={tr("Salin","Copy")} onClick={copy}>{copied?<Check/>:<Copy/>}</button>
     {human?<button aria-label={tr("Sunting pesan","Edit message")} title={tr("Sunting","Edit")} disabled={m.responding||m.exhausted} onClick={()=>edit(true)}><Pencil/></button>:
      !e.error&&<>
        <button aria-label={tr("Jawaban membantu","Helpful answer")} title={tr("Membantu","Helpful")} aria-pressed={e.reaction==='up'} onClick={()=>reaction('up')}><ThumbsUp/></button>
        <button aria-label={tr("Jawaban kurang membantu","Unhelpful answer")} title={tr("Kurang membantu","Unhelpful")} aria-pressed={e.reaction==='down'} onClick={()=>reaction('down')}><ThumbsDown/></button>
        {!m.privateChat&&<button aria-label={e.saved?tr('Hapus dari tersimpan','Remove from saved'):tr('Simpan jawaban','Save answer')} title={e.saved?tr('Hapus dari tersimpan','Remove from saved'):tr('Simpan jawaban','Save answer')} aria-pressed={!!e.saved} onClick={()=>{m.editEntry(e.id,{saved:!e.saved});m.notify(e.saved?tr("Dihapus dari tersimpan.", "Removed from saved answers."):tr("Jawaban tersimpan.", "Answer saved."))}}><Bookmark fill={e.saved?'currentColor':'none'}/></button>}
        {canRead&&<button aria-label={speaking?tr("Hentikan pembacaan", "Stop reading"):tr("Bacakan jawaban", "Read aloud")} title={tr("Bacakan jawaban","Read aloud")} onClick={listen}>{speaking?<VolumeX/>:<Volume2/>}</button>}
      </>}
     {!human&&!m.privateChat&&m.identity.accounts&&<Report notify={m.notify} error={e.error} question={description} answer={e.body}/>}
     {!human&&tail&&!m.exhausted&&<button aria-label={tr("Coba lagi","Try again")} title={tr("Coba lagi","Try again")} onClick={()=>void m.send(undefined,true)}><RefreshCw/>{e.error?tr("Coba lagi", "Try again"):''}</button>}
     {e.error&&e.mode==='image'&&e.body.includes('Foto realistis belum tersedia')&&tail&&!m.exhausted&&<button onClick={()=>{const original=m.current?.entries.at(-2);m.setMode('image');m.update({draft:illustrationChoice+(original?.body||''),files:original?.files?.filter(v=>v.thumb)??[]})}}>{tr("Pilih ilustrasi","Use an illustration")}</button>}
     {e.error&&e.mode==='research'&&tail&&<button onClick={()=>{m.setMode('chat');m.update({draft:m.current?.entries.at(-2)?.body||''})}}>{tr("Tanya langsung","Ask directly")}</button>}
   </div>}
   {!human&&tail&&!e.pending&&!e.error&&!e.stopped&&m.account&&!m.privateChat&&m.memoryNotice?.entry===e.id&&<MemoryCard owner={m.account.id} notice={m.memoryNotice.notice} dismiss={m.dismissMemory} notify={m.notify}/>}
 </article>
}

export function Thread({model:m}:{model:Session}){
 const tr=useText()
 const box=useRef<HTMLDivElement>(null),list=useRef<HTMLDivElement>(null),follow=useRef(true)
 const [bottom,show]=useState(false)
 const entries=m.current?.entries||[],tail=entries.at(-1)
 function end(instant=false){
   const el=box.current
   if(el)el.scrollTo({top:el.scrollHeight,behavior:instant||!m.device.motion||reduced()?'instant':'smooth'})
 }
 useLayoutEffect(()=>{
   const node=list.current,el=box.current
   if(!node||!el)return
   follow.current=true;show(false);end(true)
   const ob=new ResizeObserver(()=>{if(follow.current)end(true)})
   ob.observe(node);ob.observe(el)
   return()=>ob.disconnect()
 },[m.current?.id])
 useLayoutEffect(()=>{if(tail?.pending){follow.current=true;end(true)}},[tail?.id])
 return <motion.div className="thread" initial={{opacity:0}} animate={{opacity:1}}>
  <div className="transcript" ref={box} onScroll={ev=>{const el=ev.currentTarget;const far=el.scrollHeight-el.scrollTop-el.clientHeight>90;follow.current=!far;show(far)}}>
   <div className="entries" ref={list}>{entries.map((entry,i)=><Message key={entry.id} entry={entry} model={m} description={entries[i-1]?.body||''} tail={i===entries.length-1}/>)}</div>
   <div className="sr-only" aria-live="polite">{!tail?.pending&&tail?.role==='nurza'?tail.body:''}</div>
  </div>
  {bottom&&<button className="down icon-btn" aria-label={tr("Ke pesan terbaru","Scroll to latest message")} onClick={()=>{follow.current=true;end()}}><ArrowDown/></button>}
 </motion.div>
}
