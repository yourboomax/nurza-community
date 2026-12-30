export type Mode='chat'|'coding'|'reasoning'|'research'|'image'
export const modes = {
  chat:{label:'Otomatis',hint:'Untuk pertanyaan sehari-hari',placeholder:'Tanya apa saja',waiting:'Membaca pertanyaan'},
  image:{label:'Buat gambar',hint:'Ilustrasi PNG dari teks atau foto referensi',placeholder:'Deskripsikan gambar atau tambahkan referensi',waiting:'Membuat gambar'},
  coding:{label:'Coding',hint:'Menulis dan meninjau kode',placeholder:'Jelaskan masalah atau tempel kode',waiting:'Menyusun kode'},
  reasoning:{label:'Reasoning',hint:'Uraikan soal rumit langkah demi langkah',placeholder:'Tulis soal yang ingin Anda pecahkan',waiting:'Menelaah pertanyaan'},
  research:{label:'Riset',hint:'Telusuri dan bandingkan sumber web',placeholder:'Apa yang ingin Anda telusuri?',waiting:'Menyiapkan riset'}
} as const
export const isMode=(v:unknown):v is Mode=>typeof v==='string' && Object.hasOwn(modes,v)
