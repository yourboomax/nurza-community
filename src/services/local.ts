import type {Chat} from '../types'
import {sanitize} from './api'
export const guestKey='nurza:guest:v1'
export function readLocal<T>(key:string,initial:T):T{
 try{const value=localStorage.getItem(key);return value?JSON.parse(value):initial}catch{return initial}
}
export function writeLocal(key:string,value:unknown){
 try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}
}
export function guestThreads(){
 const data=readLocal<Chat[]>(guestKey,[])
 return Array.isArray(data)?data.filter(t=>t&&typeof t.title==='string'&&Array.isArray(t.entries)&&typeof t.id==='string').map(sanitize):[]
}
export function uid(){
 if(crypto.randomUUID)return crypto.randomUUID()
 const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128
 const s=Array.from(b,n=>n.toString(16).padStart(2,'0')).join('')
 return [s.slice(0,8),s.slice(8,12),s.slice(12,16),s.slice(16,20),s.slice(20)].join('-')
}
