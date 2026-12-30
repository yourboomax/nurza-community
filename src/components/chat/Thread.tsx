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
import {copyText,reduced} from '../../lib/actions'
import type {Session} from '../../chat/useSession'
import type {Entry} from '../../types'

function Message({entry:e,model:m,tail,description}:{entry:Entry;model:Session;tail:boolean;description:string}){
 const human=e.role==='user'
 const [copied,done]=useState(false),[editing,edit]=useState(false),[draft,set]=useState(e.body),[speaking,speak]=useState(false)
 const timer=useRef(0),voice=useRef<SpeechSynthesisUtterance|null>(null)
 const canRead=typeof speechSynthesis!=='undefined'&&typeof SpeechSynthesisUtterance!=='undefined'
 useEffect(()=>()=>{clearTimeout(timer.current);if(voice.current){voice.current.onend=null;voice.current.onerror=null;speechSynthesis.cancel()}},[])
 async function copy(){
   try{await copyText(e.body);done(true);clearTimeout(timer.current);timer.current=window.setTimeout(()=>done(false),1600)}
   catch{m.notify('Pilih teks lalu salin secara manual.')}
 }
 function listen(){
   speechSynthesis.cancel()
   if(speaking){speak(false);return}
   const task=new SpeechSynthesisUtterance(e.body.replace(/[*#_`]/g,''))
   task.lang='id-ID'
   task.onend=()=>{speak(false);voice.current=null}
   task.onerror=event=>{speak(false);voice.current=null;if(event.error!=='canceled'&&event.error!=='interrupted')m.notify('Pembaca suara tidak tersedia.')}
   voice.current=task;speak(true);speechSynthesis.speak(task)
 }
 const reaction=(which:'up'|'down')=>m.editEntry(e.id,{reaction:e.reaction===which?undefined:which})
 return <article id={'entry-'+e.id} className={'entry '+(human?'human':'bot')+(e.pending?' writing':'')} aria-label={human?'Anda':'NURZA'}>
   {!human&&<div className="bot-label"><Mark size={23}/><b>NURZA</b>{e.mode&&e.mode!=='chat'&&<span>{modes[e.mode].label}</span>}</div>}
   {!!e.files?.length&&<div className="attachments">{e.files.map((f,i)=><AttachmentChip key={i} file={f}/>)}</div>}
   {editing?<form className="edit" onSubmit={ev=>{ev.preventDefault();if(!draft.trim())return;edit(false);void m.send(draft,false,e.id)}}>
     <textarea value={draft} autoFocus onChange={ev=>set(ev.target.value)} rows={4} aria-label="Sunting pesan" maxLength={20000}/>
     <small>Pesan ini akan membuka percakapan baru.</small>
     <div className="actions"><button type="button" className="secondary" onClick={()=>{edit(false);set(e.body)}}>Batal</button><button className="primary" disabled={!draft.trim()||m.responding}>Kirim</button></div>
   </form>:human?<div className="bubble" dir="auto">{e.body}</div>:<>
    {e.reasoning&&<details className="explain"><summary>Ringkasan langkah <ChevronDown size={15}/></summary><RichText text={e.reasoning}/></details>}
    {e.pending&&!e.body&&<Activity entry={e} files={m.current?.entries.at(-2)?.files}/>}
    {e.illustrated&&<Picture entry={e} stored={!m.privateChat} owner={m.account?.id} description={description}/>}
    {e.illustrated&&e.body===realisticReady&&<p className="art-note">{e.body}</p>}
    {e.body&&!e.illustrated&&<div className={'prose'+(e.error?' is-error':'')} dir="auto">{e.error&&<CircleAlert size={19}/>}<RichText text={e.body}/></div>}
    {e.stopped&&e.body!=='Jawaban dihentikan.'&&<small>Jawaban dihentikan.</small>}
    {!!e.refs?.length&&<div className="references">{e.refs.map((r,i)=><a href={r.url} key={i} title={r.name} target="_blank" rel="noreferrer"><Globe2 size={14}/><span>{i+1}. {r.name}</span></a>)}</div>}
   </>}
   {!editing&&!e.pending&&<div className="message-actions">
     <button aria-label={copied?'Tersalin':'Salin pesan'} title="Salin" onClick={copy}>{copied?<Check/>:<Copy/>}</button>
     {human?<button aria-label="Sunting pesan" title="Sunting" disabled={m.responding||m.exhausted} onClick={()=>edit(true)}><Pencil/></button>:
      !e.error&&<>
        <button aria-label="Jawaban membantu" title="Membantu" aria-pressed={e.reaction==='up'} onClick={()=>reaction('up')}><ThumbsUp/></button>
        <button aria-label="Jawaban kurang membantu" title="Kurang membantu" aria-pressed={e.reaction==='down'} onClick={()=>reaction('down')}><ThumbsDown/></button>
        {!m.privateChat&&<button aria-label={e.saved?'Hapus dari tersimpan':'Simpan jawaban'} title={e.saved?'Hapus dari tersimpan':'Simpan jawaban'} aria-pressed={!!e.saved} onClick={()=>{m.editEntry(e.id,{saved:!e.saved});m.notify(e.saved?'Dihapus dari tersimpan.':'Jawaban tersimpan.')}}><Bookmark fill={e.saved?'currentColor':'none'}/></button>}
        {canRead&&<button aria-label={speaking?'Hentikan pembacaan':'Bacakan jawaban'} title="Bacakan jawaban" onClick={listen}>{speaking?<VolumeX/>:<Volume2/>}</button>}
      </>}
     {!human&&!m.privateChat&&m.identity.accounts&&<Report notify={m.notify} error={e.error} question={description} answer={e.body}/>}
     {!human&&tail&&!m.exhausted&&<button aria-label="Coba lagi" title="Coba lagi" onClick={()=>void m.send(undefined,true)}><RefreshCw/>{e.error?'Coba lagi':''}</button>}
     {e.error&&e.mode==='image'&&e.body.includes('Foto realistis belum tersedia')&&tail&&!m.exhausted&&<button onClick={()=>{const original=m.current?.entries.at(-2);m.setMode('image');m.update({draft:illustrationChoice+(original?.body||''),files:original?.files?.filter(v=>v.thumb)??[]})}}>Pilih ilustrasi</button>}
     {e.error&&e.mode==='research'&&tail&&<button onClick={()=>{m.setMode('chat');m.update({draft:m.current?.entries.at(-2)?.body||''})}}>Tanya langsung</button>}
   </div>}
   {!human&&tail&&!e.pending&&!e.error&&!e.stopped&&m.account&&!m.privateChat&&m.memoryNotice?.entry===e.id&&<MemoryCard owner={m.account.id} notice={m.memoryNotice.notice} dismiss={m.dismissMemory} notify={m.notify}/>}
 </article>
}

export function Thread({model:m}:{model:Session}){
 const box=useRef<HTMLDivElement>(null),list=useRef<HTMLDivElement>(null),follow=useRef(true)
 const [bottom,show]=useState(false)
 const entries=m.current?.entries||[],tail=entries.at(-1)
 function end(instant=false){
   const el=box.current
   if(el)el.scrollTo({top:el.scrollHeight,behavior:instant||reduced()?'instant':'smooth'})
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
  {bottom&&<button className="down icon-btn" aria-label="Ke pesan terbaru" onClick={()=>{follow.current=true;end()}}><ArrowDown/></button>}
 </motion.div>
}
