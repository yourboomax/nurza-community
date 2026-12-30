import {useEffect,useState} from 'react'
function route(){return location.pathname+location.hash}
export function go(path:string,replace=false){
 if(!path.startsWith('/')||path.startsWith('//'))return
 if(path!==route())history[replace?'replaceState':'pushState'](null,'',path)
 dispatchEvent(new Event('nurza:navigate'))
}
export function useRoute(){
 const [path,set]=useState(route)
 useEffect(()=>{
  const change=()=>set(route())
  function link(e:MouseEvent){
    if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return
    const tag=e.target instanceof Element?e.target.closest('a'):null
    if(!tag||tag.target||tag.hasAttribute('download')||tag.origin!==location.origin||tag.search||!tag.href)return
    e.preventDefault();go(tag.pathname+tag.hash)
    if(tag.hash)requestAnimationFrame(()=>document.getElementById(tag.hash.slice(1))?.scrollIntoView())
  }
  window.addEventListener('popstate',change);window.addEventListener('hashchange',change);window.addEventListener('nurza:navigate',change)
  document.addEventListener('click',link)
  return()=>{window.removeEventListener('popstate',change);window.removeEventListener('hashchange',change);window.removeEventListener('nurza:navigate',change);document.removeEventListener('click',link)}
 },[])
 return path
}
