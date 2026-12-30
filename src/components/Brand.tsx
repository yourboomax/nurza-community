import {useId} from 'react'
import crest from '../assets/logo-unh.webp'
import {config} from '../config'
export function Mark({size=34}:{size?:number}){
  const id='fold'+useId().replace(/[^a-z0-9]/gi,'')
  return <svg width={size} height={size} viewBox="0 0 36 36" fill="currentColor" aria-hidden="true" className="n-mark">
    <defs><mask id={id}><path d="M0 0h36v36H0z" fill="white"/><path d="M5.4 6.6 17 23M30.6 29.4 19 13" stroke="black" strokeWidth="1.6"/></mask></defs>
    <g mask={'url(#'+id+')'}><path d="M2 30.7V11.4C2 8 5 5 8.5 5H12v16.2c0 5-3.7 8-10 9.5Z"/><path d="M6.6 5.3c3.3-1.1 7-.8 9.6 2.5l13.2 18.8 1.1 3c-3.7 2.4-8.1 2.4-11.4-1.6L5.6 8.4Z"/><path d="M24 14.6c0-5.1 3.7-8 10-9.6v19.6c0 3.5-3 6.3-6.6 6.3H24Z"/></g>
  </svg>
}
export function Brand({markOnly=false,to="/",onHome,label}:{markOnly?:boolean;to?:string;onHome?:()=>void;label?:string}){
 return <a className="brand" href={to} onClick={e=>{if(onHome&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&e.button===0){e.preventDefault();onHome()}}} aria-label={label||(to==='/chat'?'Beranda chat NURZA':'Beranda NURZA')}><Mark/>{!markOnly&&<span>NURZA</span>}</a>
}
export function University({compact=false}:{compact?:boolean}){
 return <a href="https://unh.ac.id/" className="university" aria-label={config.university} title={config.university} target="_blank" rel="noopener noreferrer"><img width="34" height="34" alt="" src={crest}/>{!compact&&<span>{config.university}</span>}</a>
}
