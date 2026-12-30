import {useEffect,useState} from 'react'
import type {Entry,Attachment} from '../../types'

const phases={
 chat:['Membaca pertanyaan','Memikirkan jawaban','Menyusun jawaban','Masih berpikir'],
 coding:['Membaca kebutuhan','Menelaah logika','Menyusun kode','Masih menyusun solusi'],
 reasoning:['Membaca persoalan','Menimbang pendekatan','Menyusun langkah','Masih menelaah persoalan'],
 research:['Menyiapkan riset','Menelusuri sumber','Menelaah informasi','Riset masih berlangsung'],
 image:['Membaca deskripsi','Menata komposisi','Membuat gambar','Masih mengolah gambar'],
}
function timeLabel(s:number){
 return s<60?s+' dtk':Math.floor(s/60)+' m '+s%60+' dtk'
}
export function Activity({entry,files}:{entry:Entry;files?:Attachment[]}){
 const [elapsed,set]=useState(0)
 useEffect(()=>{
   const start=entry.started??Date.now()
   const update=()=>set(Math.max(0,Math.floor((Date.now()-start)/1000)))
   update();const id=setInterval(update,1000);return()=>clearInterval(id)
 },[entry.started])
 const mode=entry.mode||'chat'
 const step=elapsed<2?0:elapsed<6?1:elapsed<15?2:3
 const attachment=files?.some(f=>f.kind==='image')?'Menelaah foto':files?.length?'Membaca lampiran':''
 let label=entry.stage||''
 if(!label||['Menyiapkan jawaban','Menyiapkan ilustrasi','Membuat gambar'].includes(label))label=(step===0&&attachment)||phases[mode][step]
 if(label.startsWith('Menghubungkan '))label='Menelaah hasil pencarian'
 if(label.endsWith(' memeriksa sumber'))label='Membandingkan sumber'
 return <div className="activity">
   <span className="liquid" aria-hidden="true"><i/><i/><i/></span>
   <span className="phase" role="status"><span key={label}>{label}</span></span>
   <span className="pulse" aria-hidden="true"><i/><i/><i/></span>
   {elapsed>=3&&<time aria-hidden="true">{timeLabel(elapsed)}</time>}
 </div>
}
