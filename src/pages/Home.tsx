import {useState,useEffect,useRef,useLayoutEffect} from 'react'
import {ArrowRight,ChevronDown,Menu,X,Plus,Minus} from 'lucide-react'
import {Invitation} from '../components/Invitation'
import {Brand,University} from '../components/Brand'
import {Composer,Suggestions} from '../components/chat/Composer'
import {Current} from '../components/Current'
import {type Common} from '../chat/useSession'
import {Film} from '../vision/Film'
import {Story} from '../vision/Story'
import {team} from '../vision/team'
import {go} from '../lib/navigation'
import campus from '../assets/gedung-unh.webp'
import poster from '../vision/world.jpg'

const questions=[
 ['Bagaimana cara mulai mengobrol?', 'Ketik pertanyaan Anda di halaman ini. Tekan Enter atau tombol kirim. Gunakan Shift dan Enter untuk membuat baris baru. Sebagai tamu, Anda punya 10 pesan per profil browser, termasuk chat sementara. Setelah itu, masuk atau daftar gratis untuk melanjutkan.'],
 ['Apa manfaat membuat akun?', 'Riwayat bisa dibuka di perangkat lain setelah Anda masuk. Saat membuat akun, Anda bisa memilih untuk memindahkan chat tamu di browser ini. Chat sementara tidak disimpan.'],
 ['Apa bedanya Riset, Coding, dan Reasoning?', 'Klik tombol + di kolom chat. Coding ada di menu Lainnya. Riset menelusuri dan membandingkan sumber web. Coding membantu menyusun atau memperbaiki kode. Reasoning menampilkan ringkasan langkah penyelesaian. Tingkat Default, Medium, dan High dapat dipilih secara terpisah.'],
 ['Bisakah NURZA membuat gambar?', 'Klik + lalu Buat gambar untuk membuat ilustrasi. Mode Otomatis mengutamakan foto realistis jika Anda tidak menyebutkan gaya. Jika layanan foto belum tersedia, jatah pesan tidak berkurang. Anda bisa menambahkan foto referensi dan mengunduh hasil ilustrasi sebagai PNG. Unduh sebelum menutup tab, terutama saat memakai chat sementara.'],
 ['Berkas apa yang bisa saya gunakan?', 'Tekan tombol tambah untuk memilih foto, PDF berisi teks, DOCX, ZIP, berkas teks atau kode. Untuk ZIP, pilih dulu isinya di browser. Chat biasa mengirim cuplikan teks atau gambar yang diperkecil. Jika Anda memilih Simpan ke akun, berkas asli disimpan terpisah. Total 200 MB per akun.'],
 ['Bagaimana privasi chat saya?', 'Chat tamu disimpan di browser. Gunakan Chat sementara untuk percakapan tanpa riwayat. Pesan diproses penyedia AI, jadi hindari mengirim data pribadi atau kredensial.'],
]
export function Home({model,modal,hash}: Common&{hash:string}){
 const [mobile,show]=useState(false),[more,drop]=useState(false)
 const [active,select]=useState(0)
 const [raised,raise]=useState(false)
 const scroller=useRef<HTMLElement>(null)
 useLayoutEffect(()=>{
  if(hash){
    const jump=()=>{const el=document.getElementById(hash);if(el)scroller.current?.scrollTo({top:el.offsetTop-64,behavior:'instant'})}
    jump();const id=window.setTimeout(jump,100);return()=>clearTimeout(id)
  }
  scroller.current?.scrollTo(0,0)
 },[hash])
 useEffect(()=>{
  function escape(e:KeyboardEvent){if(e.key==='Escape'){show(false);drop(false)}}
  const close=(e:PointerEvent)=>{if(!(e.target as HTMLElement).closest('.nav-more'))drop(false);if(!(e.target as HTMLElement).closest('.site-header'))show(false)}
  document.addEventListener('keydown',escape);document.addEventListener('pointerdown',close)
  return()=>{document.removeEventListener('keydown',escape);document.removeEventListener('pointerdown',close)}
 },[])
 function action(e:React.MouseEvent<HTMLElement>){
   const a=(e.target as HTMLElement).closest('a')
   if(!a)return
   show(false);drop(false)
   if(a.pathname==='/'&&a.hash){
    e.preventDefault()
    history.replaceState(null,'',a.hash)
    const el=document.getElementById(a.hash.slice(1))
    if(el)scroller.current?.scrollTo({top:el.offsetTop-64,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
   }else if(a.getAttribute('href')==='/'){scroller.current?.scrollTo(0,0)}
 }
 function start(){
   if(model.privateChat)model.ephemeral()
   model.choose()
 }
 return <main className="front" ref={scroller} onScroll={e=>raise(e.currentTarget.scrollTop>50)}>
   <header className={'site-header'+(raised?' raised':'')} onClick={action}>
    <Brand/>
    <nav className={'site-nav'+(mobile?' show':'')} aria-label="Navigasi utama">
      <a href="/chat">Chat</a>
      <a href="/#cerita">Cerita</a>
      <a href="/#dokumentasi">Panduan</a>
      <div className="nav-more"><button aria-expanded={more} onClick={()=>drop(!more)}>Tentang <ChevronDown size={14}/></button>
        {more&&<div className="popup"><a href="/#visi">Visi NURZA</a><a href="/#kampus">Universitas Nurdin Hamzah</a><a href="/#tim">Tim pengembang</a><button onClick={()=>{drop(false);show(false);modal('privacy')}}>Privasi</button></div>}
      </div>
    </nav>
    <div className="site-cta">
     {model.account||!model.identity.accounts?<button className="primary" onClick={()=>go('/chat')}>{model.account?'Buka chat':'Mulai chat'} <ArrowRight size={16}/></button>:<><a className="plain" href="/masuk">Masuk</a><a className="primary" href="/daftar">Daftar gratis</a></>}
     <button className="icon-btn mobile-trigger" aria-label={mobile?'Tutup menu':'Buka menu'} aria-expanded={mobile} onClick={()=>show(!mobile)}>{mobile?<X/>:<Menu/>}</button>
    </div>
   </header>
   <section className="home-hero">
     <div className="river-field"><Current/></div>
     <div className="hero-inner">
       <Invitation page="home"/>
       <Composer {...{model,modal}} empty home/>
       {!model.data.draft&&!model.data.files.length&&<Suggestions model={model}/>}
     </div>
     <div className="hero-edge"><University/></div>
   </section>
   <section className="story-intro editorial" id="visi">
     <div className="editorial-row"><h2>Dari tepi Batanghari.</h2><p>Kenapa sungai berkelok? Satu pertanyaan kecil bisa membawa kita dari tepian sungai di Jambi ke cara kerja alam. Mulailah dari hal yang Anda lihat hari ini.</p></div>
     <div className="film-poster"><img src={poster} loading="lazy" alt="Pemandangan bumi dalam film NURZA"/><Film/></div>
   </section>
   <Story/>
   <section id="dokumentasi" className="guide editorial">
     <h2>Panduan NURZA</h2>
     <div>{questions.filter((_,i)=>model.identity.accounts||i!==1).map(([title,body],i)=><div className="faq-row" key={title}>
       <h3><button aria-controls={'faq-'+i} aria-expanded={i===active} onClick={()=>select(active===i?-1:i)}>{title}{active===i?<Minus/>:<Plus/>}</button></h3>
       <p id={'faq-'+i} hidden={active!==i}>{body}</p>
     </div>)}</div>
   </section>
   <section id="kampus" className="editorial school">
    <img src={campus} alt="Gedung Universitas Nurdin Hamzah" loading="lazy"/>
    <div><University/><h2>AI dari Jambi,<br/>untuk siapa saja.</h2><p>NURZA dikembangkan di Universitas Nurdin Hamzah. Belajar, uji gagasan, atau tanyakan hal sederhana yang belum sempat Anda cari tahu.</p>
      <button className="primary" onClick={start}>Mulai chat <ArrowRight size={17}/></button>
    </div>
   </section>
   <footer className="home-footer" id="tim" onClick={action}>
    <div className="project-credit"><Brand/><span>Inisiatif UNH IT Center</span></div>
    {team.map(t=><div key={t.name}><span>{t.role}</span> {t.name}</div>)}
    <div><a href="/#dokumentasi">Panduan</a><a href="/privasi.html" target="_self">Privasi</a><a href="/chat">Chat</a></div>
   </footer>
 </main>
}
