import { readFileSync } from 'node:fs'
import { releaseTag, releaseNotes } from '../shared/updates.ts'
const tag = process.argv[2]
if (!releaseTag.test(tag)) throw Error('Invalid release tag')
const body = readFileSync(new URL(`../docs/releases/${tag}.md`, import.meta.url), 'utf8')
if (!releaseNotes(body).some(note => note.product === 'cli' && 'v' + note.version === tag)) {
  throw Error('Missing bilingual CLI summary for /pembaruan. See docs/updates.md.')
}
