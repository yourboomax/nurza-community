import {useEffect,useRef,useState,type FormEvent} from 'react'
import {ArrowLeft,ArrowRight,Check,Mail,LoaderCircle,X} from 'lucide-react'
import {AnimatePresence,motion} from 'motion/react'
import {Brand,University,Mark} from '../components/Brand'
import {Current} from '../components/Current'

import {AngsoDuo} from '../vision/AngsoDuo'
import {api,errorText,type Ticket} from '../services/api'
import type {Common} from '../chat/useSession'

export function AccountPage({model,modal,page,token}:Common&{page:'masuk'|'daftar'|'konfirmasi';token:string}){
 const signup=page==='daftar',confirming=page==='konfirmasi'
 const [busy,setBusy]=useState(false),[err,error]=useState('')
 const [name,setName]=useState(''),[email,setEmail]=useState('')
 const [ticket,sent]=useState<Ticket|null>(null)
 const [seconds,setSeconds]=useState(0)
 useEffect(()=>{if(seconds<=0)return;const h=setTimeout(()=>setSeconds(s=>s-1),1000);return()=>clearTimeout(h)},[seconds])
 async function submit(e?:FormEvent){
  e?.preventDefault()
  if(busy)return
  error('');setBusy(true)
  try{
   if(confirming){
    if(!token){error('Tautan tidak lengkap. Minta tautan baru.');return}
    await model.confirm(token)
   }else{
    if(signup&&!name.trim()){error('Isi nama panggilan Anda.');return}
    const info=await api.request(page,email.trim(),name.trim())
    sent(info);setSeconds(30)
   }
  }catch(err){error(errorText(err))}
  finally{setBusy(false)}
 }
 const title=confirming?'Konfirmasi email':ticket?'Periksa email Anda':signup?'Buat akun NURZA':'Selamat datang kembali'
 return <main className="account-page">
   <div className="auth-main">
    <div className="auth-top"><Brand/><a href="/" className="icon-btn" aria-label="Kembali ke beranda"><X/></a></div>
    <AnimatePresence mode="wait" initial={false}><motion.form key={title} className="auth-form" onSubmit={submit} initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-7}} transition={{duration:.25}}>
      <div className="auth-icon">{ticket?<Mail/>:confirming?<Check/>:<Mark size={46}/>}</div>
      <h1>{title}</h1>
      {confirming?
       <p>Konfirmasi untuk melanjutkan di browser tempat Anda meminta tautan. Lanjutkan hanya jika Anda yang meminta email ini.</p>:
       ticket?<p>{model.identity.preview?'Dalam pratinjau lokal, buka tautan uji di bawah ini. Tidak ada email yang dikirim.':'Jika email sesuai, tautan sekali pakai akan dikirim ke'} <strong>{ticket.email}</strong>. Tautan berlaku selama 15 menit.</p>:
       <p>{signup?'Simpan percakapan Anda dan lanjutkan dari perangkat lain.':'Gunakan tautan sekali pakai untuk membuka percakapan Anda.'}</p>}
      {!ticket&&!confirming&&<>
        {signup&&<label>Nama panggilan<input required autoComplete="nickname" value={name} onChange={e=>setName(e.target.value)} placeholder="Nama Anda" maxLength={48}/></label>}
        <label>Email<input required type="email" inputMode="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder={model.identity.preview?'nama@example.com':'nama@email.com'} maxLength={254}/></label>
        {model.identity.preview&&<small className="demo-note">Pratinjau lokal. Gunakan alamat uji unik dengan akhiran <b>@example.com</b>.</small>}
        {signup&&model.data.threads.length>0&&<small className="demo-note">{model.data.threads.length} chat tamu akan dipindahkan ke akun baru setelah konfirmasi.</small>}
      </>}
      {err&&<div className="inline-error" role="alert">{err}</div>}
      {ticket?.previewLink&&<a className="primary auth-action" href={ticket.previewLink}>Buka tautan uji <ArrowRight size={17}/></a>}
      {!ticket&&<button className="primary auth-action" disabled={busy||!model.ready}>{busy?<LoaderCircle className="spin" size={20}/>:confirming?'Konfirmasi dan lanjutkan':'Lanjutkan'}</button>}
      {ticket&&<><button className="secondary auth-action" disabled={busy||seconds>0} type="button" onClick={()=>void submit()}>Kirim ulang{seconds?' ('+seconds+' dtk)':''}</button><button className="text-button" type="button" onClick={()=>{sent(null);error('')}}><ArrowLeft size={15}/> Ubah email</button></>}
      {!ticket&&<div className="auth-switch">{confirming?<a href="/masuk">Minta tautan baru</a>:signup?<>Sudah punya akun? <a href="/masuk">Masuk</a></>:<>Belum punya akun? <a href="/daftar">Daftar gratis</a></>}</div>}
      <div className="auth-separator"><span>atau</span></div>
      <a href="/chat" className="secondary auth-action">Lanjut sebagai tamu</a>
    </motion.form></AnimatePresence>
    <div className="auth-bottom"><button onClick={()=>modal('privacy')}>Privasi</button><span>·</span><a href="/#dokumentasi">Bantuan</a></div>
   </div>
   <div className="auth-visual"><Current/><University/><div><AngsoDuo/><p>Rasa ingin tahu<br/>membawa kita<br/><em>lebih jauh.</em></p></div><span>Batanghari, Jambi</span></div>
 </main>
}

export function Welcome({name,done}:{name:string;done:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null)
 const callback=useRef(done);callback.current=done
 useEffect(()=>{
  const node=dialog.current!;node.showModal()
  const timeout=setTimeout(()=>callback.current(),4000)
  return()=>{clearTimeout(timeout);node.close()}
 },[])
 return <dialog ref={dialog} className="welcome" onCancel={e=>{e.preventDefault();done()}} aria-labelledby="welcome">
   <Current/>
   <div className="welcome-body"><AngsoDuo/><h1 id="welcome">Selamat datang, {name}</h1><p>Mari mulai percakapan pertama Anda.</p><University/></div>
   <button onClick={done}>Lewati <ArrowRight size={16}/></button>
 </dialog>
}
