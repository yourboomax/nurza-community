import test from 'node:test'
import assert from 'node:assert/strict'
import {releaseNotes,isUpdate,timeline} from '../shared/updates.ts'
import {published} from '../src/guide/updates.ts'

test('Catatan terbit valid dan tidak menggandakan versi produk',()=>{
  assert.ok(published.every(isUpdate))
  assert.deepEqual(timeline([...published,...published]),published)
  const block=value=>'<!-- nurza-updates\n'+JSON.stringify(value)+'\n-->'
  for (const {date,tag,...note} of published) {
  assert.deepEqual(releaseNotes(block([note])),[note])
  for(const input of [[],[note,note],[{...note,id:null}],[{...note,en:{title:'<script>',detail:'x'}}]])assert.deepEqual(releaseNotes(block(input)),[])
  assert.equal(isUpdate({...note,date,tag:tag+'/extra'}),false)
  }
})
