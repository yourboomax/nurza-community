import {useEffect,useRef,useState,type FormEvent} from 'react'
import {ArrowLeft,Check,Copy,Download,Eye,EyeOff,Fingerprint,KeyRound,LoaderCircle,Mail,ShieldCheck,X} from 'lucide-react'
import {motion} from 'motion/react'
import {Brand,University} from '../components/Brand'
import {Current} from '../components/Current'
import {GoogleLogin} from '../components/GoogleLogin'
import {AngsoDuo} from '../vision/AngsoDuo'
import {api,errorText,RequestError,type MemberForm} from '../services/api'
import type {Common} from '../chat/useSession'

type Choice='start'|'email'|'code'|'passkey'|'password'|'recover'
export function PublicAccess({model:m,modal,page}:Common&{page:'masuk'|'daftar'}){
 const [step,go]=useState<Choice>('start'),[busy,setBusy]=useState(false),[err,error]=useState('')
 const [email,setEmail]=useState(''),[name,setName]=useState(''),[username,setUsername]=useState('')
 const [password,setPassword]=useState(''),[show,reveal]=useState(false),[code,setCode]=useState('')
 const [importChats,toggle]=useState(false),[timer,setTimer]=useState(0)
 const [importGoogle,chooseGoogleImport]=useState(false)
 const signup=page==='daftar',emailOn=m.identity.emailLogin
 const recover=step==='recover',otp=step==='code',start=step==='start',creating=signup&&!recover
 const available=typeof PublicKeyCredential!=='undefined'&&window.isSecureContext
 const opening=signup?'Buat akun NURZA':'Selamat datang kembali'
 const title=recover?'Pulihkan akun':otp?'Periksa email Anda':step==='email'?'Lanjutkan dengan email':step==='passkey'?'Siapkan passkey':step==='password'?(signup?'Daftar dengan kata sandi':'Masuk dengan kata sandi'):opening
 const sub=recover?'Masukkan kode pemulihan dan buat kata sandi baru. Semua sesi dan passkey lama akan dicabut.':
   otp?'Masukkan kode 6 digit yang dikirim ke '+email+'. Kode berlaku 10 menit.':
   step==='email'?'Kami akan mengirimkan kode sekali pakai ke alamat ini.':
   step==='passkey'?'Konfirmasi dengan sidik jari, wajah, atau PIN perangkat. Data biometrik tetap di perangkat Anda.':
   step==='password'?(signup?'Gunakan nama pengguna unik dan frasa sandi yang mudah Anda ingat.':'Gunakan nama pengguna saat mendaftar.'):
   signup?'Simpan percakapan dan lanjutkan dari perangkat lain.':'Pilih cara yang Anda gunakan saat mendaftar.'
 const alive=useRef(true),form=useRef<HTMLFormElement>(null)
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
 useEffect(()=>{if(!timer)return;const h=setTimeout(()=>setTimer(n=>n-1),1000);return()=>clearTimeout(h)},[timer])
 useEffect(()=>{if(!start)form.current?.querySelector('input')?.focus()},[step,start])
 function move(choice:Choice){if(!busy){go(choice);error('');reveal(false);setCode('');setPassword('')}}
 async function continueGoogle(credential:string,nonce:string){
   if(busy||!start||!m.ready||!m.identity.googleLogin)return
   setBusy(true);error('')
   try{
     const identity=await api.google(page,credential,nonce,signup&&importGoogle?m.guestChats:[])
     if(alive.current)m.completeAuth(identity)
   }catch(e){if(alive.current)error(errorText(e))}
   finally{if(alive.current)setBusy(false)}
 }
 async function run(choice:Choice){
   if(busy)return
   setBusy(true);error('')
   const profile:MemberForm={mode:page,name,username,password,code}
   const transfer=creating&&importChats?m.guestChats:[]
   try{
    if(choice==='email'){
     const ticket=await api.code(page,email,name)
     if(alive.current){setEmail(ticket.email);setCode('');go('code');setTimer(60)}
     return
    }
    const identity=choice==='passkey'?await api.passkey(profile,transfer):
     choice==='recover'?await api.recover(profile):choice==='code'?await api.verify(code,transfer):await api.password(profile,transfer)
    if(alive.current)m.completeAuth(identity)
   }catch(e){
    if(!alive.current)return
    error(choice==='passkey'&&!(e instanceof RequestError)?'Passkey belum terkonfirmasi. Coba lagi atau pilih metode lain.':errorText(e))
   }finally{if(alive.current)setBusy(false)}
 }
 const submit=(e:FormEvent)=>{e.preventDefault();if(!start)void run(step)}
 function option(which:Choice,primary:boolean,icon:React.ReactNode,label:string){
  return <button key={which} type="button" className={(primary?'primary':'secondary')+' auth-action'} disabled={busy} onClick={()=>which==='passkey'&&!signup?void run('passkey'):move(which)}>{busy&&which==='passkey'?<LoaderCircle className="spin" size={18}/>:icon}{label}</button>
 }
 return <main className="account-page member-page">
  <div className="auth-main">
   <div className="auth-top"><Brand/><a href={m.current?'/chat/'+m.current.id:'/chat'} className="icon-btn" aria-label="Kembali ke chat"><X/></a></div>
   <motion.form ref={form} key={step} className="auth-form public-access" onSubmit={submit} initial={{opacity:0,y:6}} animate={{opacity:1,y:0}} transition={{duration:.2}}>
    {!start&&<button className="auth-back" type="button" onClick={()=>move(otp?'email':'start')} disabled={busy}><ArrowLeft size={16}/> {otp?'Ubah email':'Kembali'}</button>}
    <h1>{title}</h1><p>{sub}</p>
    {start?<div className="login-options">
     {m.identity.googleLogin&&<>
      {busy?<div className="google-wait" role="status"><LoaderCircle className="spin" size={18}/>Memeriksa akun…</div>:<GoogleLogin mode={page} onCredential={continueGoogle}/>}
      {signup&&m.guestChats.length>0&&<label className="import-chats google-import"><input type="checkbox" disabled={busy} checked={importGoogle} onChange={e=>chooseGoogleImport(e.target.checked)}/><span>Pindahkan {m.guestChats.length} chat tamu saat mendaftar dengan Google.<small>Hanya teks dan nama berkas yang dipindahkan ke akun baru.</small></span></label>}
     </>}
     {emailOn&&option('email',true,<Mail size={19}/>,'Lanjutkan dengan email')}
     {available&&option('passkey',!emailOn,<Fingerprint size={21}/>,'Lanjutkan dengan passkey')}
     {option('password',!emailOn&&!available,<KeyRound size={18}/>,'Gunakan kata sandi')}
    </div>:<>
     {creating&&!otp&&<label>Nama panggilan<input value={name} onChange={e=>setName(e.target.value)} required autoComplete="nickname" placeholder="Nama Anda" maxLength={48} pattern=".*\S.*"/></label>}
     {step==='email'?<label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email" placeholder="nama@contoh.id" maxLength={254}/></label>:
      otp?<label>Kode verifikasi<input className="otp" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))} autoComplete="one-time-code" inputMode="numeric" required pattern="[0-9]{6}" placeholder="000000"/></label>:
      <label>Nama pengguna<input required value={username} onChange={e=>setUsername(e.target.value.toLowerCase())} autoComplete="username" autoCapitalize="none" spellCheck={false} pattern="[a-z0-9][a-z0-9._\-]{2,31}" minLength={3} maxLength={32} placeholder="nama.pengguna"/>{creating&&<small>3–32 karakter. Awali dengan huruf atau angka. Boleh memakai titik, garis bawah, dan tanda hubung.</small>}</label>}
     {recover&&<label>Kode pemulihan<input value={code} onChange={e=>setCode(e.target.value)} autoComplete="off" spellCheck={false} maxLength={60} required/></label>}
     {(step==='password'||recover)&&<label>{recover?'Kata sandi baru':'Kata sandi'}<span className="secret-field"><input type={show?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} required autoComplete={signup||recover?'new-password':'current-password'} minLength={signup||recover?15:1} maxLength={256}/><button type="button" aria-label={show?'Sembunyikan kata sandi':'Tampilkan kata sandi'} onClick={()=>reveal(!show)}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></span>{(signup||recover)&&<small>Gunakan 15–128 karakter, misalnya gabungan beberapa kata.</small>}</label>}
     {creating&&!otp&&m.guestChats.length>0&&<label className="import-chats"><input type="checkbox" checked={importChats} onChange={e=>toggle(e.target.checked)}/><span>Pindahkan {m.guestChats.length} chat tamu ke akun baru.<small>Hanya teks dan nama berkas. Unduh gambar sebelum melanjutkan.</small></span></label>}
     <button className="primary auth-action" type="submit" disabled={busy||!m.ready}>{busy?<LoaderCircle className="spin" size={18}/>:null}{step==='email'?'Kirim kode':otp?'Verifikasi dan lanjutkan':recover?'Pulihkan akun':signup?'Buat akun':'Masuk'}</button>
     {otp&&<button type="button" className="text-button again" disabled={busy||timer>0} onClick={()=>void run('email')}>Kirim ulang{timer>0?' ('+timer+' dtk)':''}</button>}
    </>}
    {err&&<div role="alert" className="inline-error">{err}</div>}
    {!signup&&(start||step==='password')&&<button type="button" disabled={busy} className="text-button again" onClick={()=>move('recover')}>Gunakan kode pemulihan</button>}
    <div className="auth-switch">{signup?<>Sudah punya akun? <a href="/masuk">Masuk</a></>:<>Belum punya akun? <a href="/daftar">Daftar gratis</a></>}</div>
   </motion.form>
   <div className="auth-bottom"><button onClick={()=>modal('privacy')}>Privasi</button><span>·</span><a href="/#dokumentasi">Bantuan</a></div>
  </div>
  <div className="auth-visual"><Current/><University/><div><AngsoDuo/><p>Rasa ingin tahu<br/>membawa kita<br/><em>lebih jauh.</em></p></div><span>Batanghari, Jambi</span></div>
 </main>
}

export function Recovery({model:m}:Pick<Common,'model'>){
 const ref=useRef<HTMLDialogElement>(null)
 const [copied,change]=useState(false),[problem,report]=useState('')
 useEffect(()=>{const dialog=ref.current!;dialog.showModal();return()=>dialog.close()},[])
 async function copy(){
  try{await navigator.clipboard.writeText(m.recoveryCode);change(true);report('')}catch{report('Pilih dan salin kode di atas, atau unduh berkas.')}
 }
 function download(){
  const blob=new Blob(['NURZA · https://nurza.ai.id/masuk\nNama pengguna '+m.account?.username+'\nKode pemulihan sekali pakai\n'+m.recoveryCode+'\nSimpan di tempat aman. Jangan bagikan kode ini.'],{type:'text/plain'})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob);a.download='NURZA-pemulihan.txt';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1500)
 }
 return <dialog ref={ref} aria-labelledby="save-code" className="pop-window recovery" onCancel={e=>e.preventDefault()}>
  <ShieldCheck size={32}/><h2 id="save-code">Simpan kode pemulihan</h2>
  <p>Gunakan kode ini jika Anda kehilangan akses ke <strong>@{m.account?.username}</strong>. Kode hanya ditampilkan sekali. Simpan di tempat aman dan jangan bagikan.</p>
  <code>{m.recoveryCode}</code>
  <div className="recovery-actions"><button onClick={copy} className="secondary">{copied?<Check size={16}/>:<Copy size={16}/>}{copied?'Disalin':'Salin'}</button><button onClick={download} className="secondary"><Download size={16}/>Unduh</button></div>
  {problem&&<p role="alert">{problem}</p>}
  <button onClick={m.hideRecovery} className="primary auth-action">Saya sudah menyimpan kode</button>
 </dialog>
}
