import { storageType, type Library, type Stored, type StoredFile } from '../../shared/storage.ts'
import type {Profile,ProfileEdit} from '../../shared/profile.ts'
import type {MemoryMode,MemoryNotice} from '../../shared/memory.ts'
import type { Account, Chat, Entry, Reply, Attachment, AuthMode } from '../types'
import {containsSecret,sensitiveFiles} from '../../shared/privacy.ts'
import {asPng} from './pictures'
import type { Level } from '../levels'
import type { Mode } from '../modes'

export type Quota={limit:number;used:number;remaining:number}
export type Access=Identity&{registered:boolean;transferred:boolean;recoveryCode?:string}
export type MemberForm={mode:AuthMode;name:string;username:string;password:string;code:string}
export type Identity = {profiles?:boolean;accountUsage?:boolean;accounts:boolean;authMode?:'public';emailLogin?:boolean;googleLogin?:boolean;quota?:Quota|null;account:Account|null; threads:Chat[]; preview:boolean; online:boolean; research:boolean; pictures?:'native'|'illustration'|false}
export type EditorDevice={id:string;client?:"cli"|"vscode";createdAt:string;expires:string;active:boolean}
export type Device = {id:string;label:string;current:boolean;seen:string}
export type Ticket = {email:string; previewLink?:string}
export class RequestError extends Error {
 status:number
 code:string
 imageMode:boolean
 constructor(status:number,message:string,code='',imageMode=false){super(message);this.status=status;this.code=code;this.imageMode=imageMode}
}
async function request(path:string,method='GET',data?:unknown,owner?:string,signal?:AbortSignal){
 // WebKit otherwise posts Origin: null under the document's no-referrer policy.
 // Only same-origin writes get a referrer, pinned to the root so the chat ID stays private.
 const referrer:RequestInit=method==='GET'?{}:{referrerPolicy:'same-origin',referrer:location.origin+'/'}
 const upload=path==='account/files'&&method==='POST'&&data instanceof File?data:undefined
 const res=await fetch('/api/'+path,{
  ...referrer,method,body:upload??(data===undefined?undefined:JSON.stringify(data)),
  headers:{'X-Nurza':'chat','Content-Type':upload?'application/octet-stream':'application/json',
   ...(upload?{'X-Nurza-Store':'account','X-Nurza-Name':encodeURIComponent(upload.name)}:{}),...(owner?{'X-Nurza-Account':owner}:{})},
  mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store',signal,
 })
 if(!res.ok){
  const err=await res.json().catch(()=>null)
  throw new RequestError(res.status,err?.message||'Tidak dapat menghubungi NURZA. Coba lagi.',err?.code,res.headers.get('X-Nurza-Mode')==='image')
 }
 return res
}
async function json<T>(...args:Parameters<typeof request>):Promise<T>{
 const res=await request(...args)
 if(!res.headers.get('content-type')?.includes('application/json'))throw new Error('Format balasan salah')
 return await res.json()
}
export function errorText(err:unknown){
 return err instanceof RequestError?err.message:'Koneksi ke NURZA terputus. Periksa jaringan dan coba lagi.'
}
export const api={
 accountUsage:(owner:string,signal:AbortSignal)=>json<unknown>('account/usage','GET',undefined,owner,signal),
 files:(owner:string,page:number,signal:AbortSignal)=>json<Library>('account/files'+(page?'/page/'+page:''),'GET',undefined,owner,signal),
 storeFile:(owner:string,file:File,signal:AbortSignal)=>json<Stored>('account/files','POST',file,owner,signal),
 async loadFile(owner:string,item:StoredFile,signal:AbortSignal){
   const response=await request('account/files/'+item.id,'GET',undefined,owner,signal)
   if(response.headers.get('Content-Type')!=='application/octet-stream')throw new RequestError(502,'Berkas tidak tersedia.')
   const blob=await response.blob()
   if(blob.size!==item.bytes)throw new RequestError(502,'Unduhan terputus. Silakan coba lagi.')
   return new File([blob],item.name,{type:storageType(item.name)})
 },
 deleteFile:(owner:string,id:string,signal:AbortSignal)=>json<{ok:true}>('account/files/'+id,'DELETE',undefined,owner,signal),
 report:(value:import('../../shared/report-fields.ts').Submission)=>json<{sent:true}>('report','POST',value),
 session:()=>json<Identity>('session'),
 quota:()=>json<{quota:Quota|null}>('quota'),
 googleOptions:(mode:AuthMode,signal:AbortSignal)=>json<{clientId:string;nonce:string}>('auth/google/options','POST',{mode},undefined,signal),
 google:(mode:AuthMode,credential:string,nonce:string,guest:Chat[])=>json<Access>('auth/google/finish','POST',{mode,credential,nonce,guest:guest.map(sanitize)}),
 password:({username,mode,password,name}:MemberForm,guest:Chat[])=>json<Access>('auth/password','POST',{username,mode,password,name,guest:guest.map(sanitize)}),
 recover:({username,code,password}:MemberForm)=>json<Access>('auth/recover','POST',{username,code,password}),
 async passkey({mode,username,name}:MemberForm,guest:Chat[]){
   const web=await import('@simplewebauthn/browser')
   if(!web.browserSupportsWebAuthn())throw new RequestError(422,'Passkey tidak didukung. Gunakan opsi masuk yang lain.')
   const path='auth/passkey/options'
   const response=mode==='daftar'?
    await web.startRegistration({optionsJSON:(await json<{options:import('@simplewebauthn/browser').PublicKeyCredentialCreationOptionsJSON}>(path,'POST',{mode,username,name})).options}):
    await web.startAuthentication({optionsJSON:(await json<{options:import('@simplewebauthn/browser').PublicKeyCredentialRequestOptionsJSON}>(path,'POST',{mode})).options})
   return json<Access>('auth/passkey/finish','POST',{response,guest:guest.map(sanitize)})
 },
 code:(mode:AuthMode,email:string,name:string)=>json<Ticket>('auth/email/request','POST',{mode,email,name}),
 verify:(code:string,guest:Chat[])=>json<Access>('auth/email/confirm','POST',{code,guest:guest.map(sanitize)}),
 request:(mode:AuthMode,email:string,name:string)=>json<Ticket>('auth/request','POST',{mode,email,name}),
 confirm:(token:string,guest:Chat[])=>json<Identity&{registered:boolean;transferred:boolean}>('auth/confirm','POST',{token,guest:guest.map(sanitize)}),
 memoryMode:(owner:string,mode?:MemoryMode)=>json<{mode:MemoryMode}>('account/memory-mode',mode?'PUT':'GET',mode?{mode}:undefined,owner),
 memories:(owner:string)=>json<import('../../shared/memory.ts').MemoryNote[]>('account/memories','GET',undefined,owner),
 saveMemory:(owner:string,text:string,id?:string,previous?:string)=>json<import('../../shared/memory.ts').MemoryNote[]>('account/memories'+(id?'/'+id:''),id?'PUT':'POST',{text,previous},owner),
 deleteMemory:(owner:string,id:string,previous?:string)=>json<import('../../shared/memory.ts').MemoryNote[]>('account/memories/'+id,'DELETE',{previous},owner),
 editors:(owner:string)=>json<EditorDevice[]>('account/editor','GET',undefined,owner),
 allowEditor:(owner:string,code:string,client:'cli'|'vscode')=>json<EditorDevice[]>('account/editor','POST',{code,confirm:true,...(client==='cli'?{client}:{})},owner),
 revokeEditor:(owner:string,id:string)=>json<EditorDevice[]>('account/editor/'+id,'DELETE',{},owner),
 devices:(owner:string)=>json<Device[]>('account/sessions','GET',undefined,owner),
 revoke:(owner:string,id:string)=>json('account/sessions/'+id,'DELETE',{},owner),
 logout:(owner:string,everywhere=false)=>json('account/logout','POST',{everywhere},owner),
 removeAccount:(owner:string,confirm:string)=>json('account','DELETE',{confirm},owner),
 profile:(owner:string,signal?:AbortSignal)=>json<Profile>('account/profile','GET',undefined,owner,signal),
 saveProfile:(owner:string,profile:ProfileEdit)=>json<Profile>('account/profile','PUT',profile,owner),
 passwordChange:(owner:string,current:string,next:string)=>json<{ok:true}>('account/password','PUT',{current,next},owner),
 rename:(owner:string,name:string)=>json<Account>('account','PATCH',{name},owner),
 save:(owner:string,thread:Chat,revision:number)=>json<{revision:number}>('threads/'+thread.id,'PUT',{thread:sanitize(thread),revision},owner),
 remove:(owner:string,id:string,revision:number)=>json('threads/'+id,'DELETE',{revision},owner),
 clear:(owner:string)=>json('threads','DELETE',{},owner),
}
// Only synchronize the names and sizes of attachments, never their contents.
export function sanitize(thread:Chat):Chat {
 return {...thread,project:typeof thread.project==='string'?thread.project:undefined,entries:thread.entries.map(({stage:_,picture:_picture,sessionOnly:_session,...e})=>({...e,...(e.pending?{pending:false,stopped:true,body:e.body||'Jawaban dihentikan.'}:{}),files:e.files?.map(({name,kind,info,bytes,url})=>({name,kind,info,bytes,url}))}))}
}
type Turn={noWeb?:boolean;noImages?:boolean;automaticImage?:boolean;prompt:string;history:Entry[];attachments:Attachment[];mode:Mode;level:Level;temporary:boolean;newConversation:boolean}
export async function answer(turn:Turn,signal:AbortSignal,onProgress:(entry:Partial<Entry>)=>void,onQuota?:(quota:Quota)=>void,owner?:string,onMemory?:(notice:MemoryNotice)=>void){
 // A failed or blocked answer invalidates its question and attachments too.
 const history:Entry[]=[]
 for(let i=0;i+1<turn.history.length;i++){
  const user=turn.history[i],reply=turn.history[i+1]
  if(user.role!=='user'||reply.role!=='nurza'||reply.error||reply.pending||reply.stopped)continue
  if(containsSecret(user.body)||sensitiveFiles(user.files))continue
  history.push(user,reply)
 }
 const earlier=turn.mode==='image'||turn.mode==='research'?undefined:history.findLast(e=>e.files?.some(f=>f.text||f.thumb))
 const sourceFiles=turn.attachments.length?turn.attachments:earlier?.files?.filter(f=>(f.thumb||f.text)&&(!f.expires||f.expires>Date.now()))??[]
 const recent=history.slice(-24)
 const carrySources=!turn.newConversation&&!sourceFiles.length&&['chat','reasoning','research'].includes(turn.mode)
 const context=recent.map(({role,body,refs},index)=>{
   const references=carrySources&&role==='nurza'&&index>=recent.length-8?refs?.map(r=>r.url).filter(u=>u.length<=1024&&/^https:\/\/[^?#]+$/.test(u)).slice(0,4):undefined
   return {role,body:body.slice(0,20000),...(references?.length?{references}:{})}
 })
 const res=await request('chat','POST',{...turn,memoryNotices:!!(onMemory&&owner&&!turn.temporary&&!sourceFiles.length),history:context,inheritedAttachments:!turn.attachments.length&&!!sourceFiles.length,attachments:sourceFiles},owner,signal)
 if(res.headers.get('X-Nurza-Mode')==='image')onProgress({mode:'image',automaticImage:true})
 if(!res.body||!res.headers.get('content-type')?.includes('text/event-stream'))throw new Error('Stream tidak tersedia')
 const decoder=new TextDecoder()
 const reader=res.body.getReader()
 let pending='',body='',reasoning=''
 let refs:Reply['refs']
 let finished=false,clarify=false
 let notice:MemoryNotice|undefined
 let picture:Blob|undefined
 try{
   for(;;){
    const item=await reader.read()
    if(item.done)break
    pending+=decoder.decode(item.value,{stream:true})
    const lines=pending.split(/\r?\n/)
    pending=lines.pop()||''
    for(const line of lines){
     if(!line.startsWith('data:'))continue
     const data=JSON.parse(line.slice(5))
     if(data.type==='error')throw new RequestError(data.status||502,data.message,data.code)
     if(data.type==='memory')notice=data.notice
     if(data.type==='quota')onQuota?.(data.quota)
     if(data.type==='status')onProgress({stage:data.text})
     if(data.type==='delta'){body+=data.text;onProgress({body})}
     if(data.type==='clarify')clarify=true
     if(data.type==='image'){
       onProgress({stage:'Menyiapkan PNG'})
       try{picture=await asPng(data.kind,data.data,signal)}
       catch{throw new RequestError(502,'Gambar tidak dapat dibuka di browser ini. Silakan coba lagi.')}
     }
     if(data.type==='refs'){refs=data.refs;onProgress({refs})}
     if(data.type==='summary'){reasoning=data.text;onProgress({reasoning})}
     if(data.type==='done')finished=true
    }
   }
 }finally{await reader.cancel().catch(()=>{})}
 if(!finished||!body.trim())throw new RequestError(502,'Jawaban terputus. Silakan coba lagi.')
 if(notice&&owner&&!turn.temporary&&!signal.aborted)onMemory?.(notice)
 return {body,refs,reasoning,...(picture?{picture,illustrated:true}:{}),...(clarify?{clarify}: {})} as Reply
}
