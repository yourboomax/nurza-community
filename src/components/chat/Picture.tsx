import {useEffect,useRef,useState} from 'react'
import {Download,Expand,ImageOff,X} from 'lucide-react'
import {readPicture} from '../../services/pictures'
import type {Entry} from '../../types'

export function Picture({entry,stored,owner,description}:{entry:Entry;stored:boolean;owner?:string;description:string}){
 const [url,setURL]=useState<string|null>(null)
 const modal=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
   let active=true,src=''
   async function load(){
    const file=entry.picture||(stored?await readPicture(entry.id,owner):undefined)
    if(!active)return
    if(file)src=URL.createObjectURL(file)
    setURL(src)
   }
   void load()
   return ()=>{active=false;if(src)URL.revokeObjectURL(src)}
 },[entry.id,entry.picture,stored,owner])
 if(!url)return url===null?<div className="art-pending" role="status">Memuat gambar…</div>:
   <div className="art-empty"><ImageOff size={18}/>Gambar sudah tidak tersedia di browser ini.</div>
 const alt='Gambar dari NURZA. '+description.slice(0,190)
 const save=<a className="save-art" download={'NURZA-'+entry.id.slice(0,8)+'.png'} href={url}><Download size={16}/>Unduh PNG</a>
 return <figure className="made-art">
   <button type="button" className="show-art" aria-label="Perbesar gambar" onClick={()=>modal.current?.showModal()}>
     <img src={url} alt={alt}/><span><Expand size={17}/></span>
   </button>
   <figcaption>{save}<small>{stored&&!entry.sessionOnly?'Tersimpan di browser hingga 24 jam':'Hanya tersedia di tab ini'}</small></figcaption>
   <dialog ref={modal} aria-label="Lihat gambar" className="art-view" onClick={e=>{if(e.currentTarget===e.target)modal.current?.close()}}>
     <img src={url} alt={alt}/><div>{save}<button type="button" aria-label="Tutup gambar" onClick={()=>modal.current?.close()}><X size={21}/></button></div>
   </dialog>
 </figure>
}
