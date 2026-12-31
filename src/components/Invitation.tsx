import {useLabels} from '../guide/language'
import {useState} from 'react'
import {readLocal,writeLocal} from '../services/local'

type Page='home'|'desk'
function nearby(hour:number){
 return hour<5?'Masih terjaga? Yuk, ngobrol.':hour<11?'Pagi ini, kita bahas apa?':hour<15?'Apa yang menarik siang ini?':hour<18?'Sore ini, kita bahas apa?':'Malam ini, kita bahas apa?'
}
const recent:Partial<Record<Page,string[]>>={}
function next(page:Page){
 const key='nurza:invitations:'+page
 const value=readLocal<string[]>(key,recent[page]||[])
 const last=Array.isArray(value)?value.slice(-4):[]
 const time=nearby(new Date().getHours())
 const pool=page==='home'
  ? [time,'Apa yang ingin Anda tanyakan?','Penasaran tentang apa hari ini?','Ada ide yang ingin dicoba?','Hari ini, kita bahas apa?','Apa yang ingin Anda pelajari?','Mau membuat apa hari ini?','Ada yang bisa saya bantu?','Ide apa yang ingin kita gali?']
  : [time,'Apa yang bisa saya bantu?','Mulai dari mana hari ini?','Mau belajar apa hari ini?','Apa yang sedang Anda pikirkan?','Ada yang ingin dibahas?','Hari ini, kita buat apa?','Kita pecahkan soal apa?','Mau mencoba ide baru?']
 let prior=''
 try{prior=localStorage.getItem('nurza:invitation')||''}catch{}
 const available=pool.filter(title=>title!==prior&&!last.includes(title))
 const title=available[Math.floor(Math.random()*available.length)]
 recent[page]=[...last.slice(-3),title]
 writeLocal(key,recent[page])
 try{localStorage.setItem('nurza:invitation',title)}catch{}
 return title
}

export function Invitation({page,name}:{page:Page;name?:string}){
 // One greeting per chat. Don't change it while a visitor types, attaches a file or opens a menu.
 const en=useLabels().lang==='en'
 const [label]=useState(()=>en?'What’s on your mind today?':next(page))
 return <>
   {name&&<p className="welcome-name">{en?'Hi':'Halo'}, {name}</p>}
   <h1 className="invitation" aria-label={label}>{label.split(' ').map((word,i)=><span key={i} aria-hidden="true" style={{animationDelay:(.04+i*.065)+'s'}}>{word}{' '}</span>)}</h1>
 </>
}
