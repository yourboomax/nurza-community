// Browser and API use the same narrow, deterministic rule. Never report the matches.
type TextFile={name:string;url?:string;text?:string[]}
const privatePattern=/\b(?:(?:nik|nomor (?:ktp|kartu kredit)|cvv|kode otp|otp|api[_ -]?key|password|kata sandi|private key)\s*(?:aku|saya)?\s*[:=]\s*\S{3,}|(?:sk-|ghp_|gho_|re_)[\w-]{20,}|(?:nik|ktp)\s+(?:saya\s+)?\d{16})\b/
const studentNumber=/\b(?:nim|npm|nomor (?:induk mahasiswa|ijazah))\s*(?:(?:saya|aku)\s*)?[:#=-]?\s*[a-z0-9./-]{0,12}\d{4,}\b/
export function containsSecret(text:string){
 const s=text.normalize('NFKC').toLowerCase().replace(/\s+/gu,' ')
 return privatePattern.test(s)||studentNumber.test(s)
}
export function sensitiveFiles(files:TextFile[]=[]){
 return files.some(f=>containsSecret(f.name)||!!f.url&&containsSecret(f.url)||
   !!f.text?.length&&containsSecret(f.text.join('')))
}
