import test from 'node:test'
import assert from 'node:assert/strict'
import {validate,inspect} from '../scripts/examples.mjs'
const base={
 question:'What is 2 + 2?', expected:'Four units.',
 contrast:{question:'What is 2 × 3?',expected:'Six units.'},
 reason:'Adding two pairs gives four. Multiplying two by three yields six.'
}
test('The repository examples pass the same offline checks as new submissions',()=>{
 assert.ok(inspect()>0)
 assert.doesNotThrow(()=>validate(base))
})
test('A sample requires a different case, an outcome, and an explanation or reference',()=>{
 for(const invalid of [{...base,contrast:null},{...base,question:base.contrast.question},{...base,expected:''},{...base,reason:undefined},{...base,reference:{}},{...base,reason:'Use demo@example.com'}])
   assert.throws(()=>validate(invalid))
})
test('References reject local endpoints, credentials, parameters and invalid dates',()=>{
 const {question,expected,contrast}=base
 const reference={url:'https://react.dev/learn/typescript',section:'Using TypeScript',checked:'2025-02-20'}
 const check=change=>validate({question,expected,contrast,reference:{...reference,...change}})
 assert.doesNotThrow(()=>check({}))
 for(const url of ['http://react.dev/','https://localhost/','https://127.0.0.1/','https://user@example.com/','https://react.dev/?private=true','https://react.dev/#token'])
   assert.throws(()=>check({url}))
 assert.throws(()=>check({checked:'2025-02-31'}))
})
