import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile,readFile,rm,symlink} from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {randomBytes,createDecipheriv,createHash} from 'node:crypto'
import {unzipSync,strFromU8} from 'fflate'
import {exportable,exportSource,allowedRoots} from '../scripts/export-source.mjs'
import {validateSourceArchiveManifest,decryptSourceArchive} from '../src/lib/sourceArchive.ts'
test('source ZIP includes installation, CI and e2e files, omits credentials/builds/symlinks, and decrypts through browser WebCrypto',async()=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'loyola-export-'))
 try{
  for(const folder of allowedRoots)await mkdir(path.join(root,folder),{recursive:true})
  const examples={'src/main.ts':'export const version=1','.env.example':'VITE_API_URL=YOUR_OWN_URL','.env.supabase.example':'VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_KEY','playwright.config.ts':'export default {}','e2e/order.spec.ts':'fixture','.gitignore':'.env','.oxlintrc.json':'{}','.github/workflows/ci.yml':'name: Build'}
  await mkdir(path.join(root,'.github/workflows'),{recursive:true})
  for(const [file,value] of Object.entries(examples))await writeFile(path.join(root,file),value)
  await writeFile(path.join(root,'.env'),'PRIVATE_TOKEN=not-for-export')
  await mkdir(path.join(root,'public/downloads'));await writeFile(path.join(root,'public/downloads/old.zip'),'old')
  await writeFile(path.join(root,'secret.key'),'secret')
  await symlink(path.join(root,'secret.key'),path.join(root,'src/unsafe.ts'))
  const key=randomBytes(32),out=path.join(root,'output');await exportSource({root,out,key:key.toString('hex')})
  const manifest=validateSourceArchiveManifest(JSON.parse(await readFile(path.join(out,'source-code.json'),'utf8'))),encrypted=await readFile(path.join(out,'source-code.enc'))
  assert.equal(manifest.sha256,createHash('sha256').update(encrypted).digest('hex'))
  const buffer=encrypted.buffer.slice(encrypted.byteOffset,encrypted.byteOffset+encrypted.byteLength)
  const zip=await decryptSourceArchive(manifest,key.toString('hex'),buffer),files=unzipSync(new Uint8Array(zip))
  for(const [file,value] of Object.entries(examples))assert.equal(strFromU8(files['loyola-sistema-completo/'+file]),value)
  assert.equal(Object.keys(files).some(p=>p.endsWith('/.env')||p.includes('old.zip')||p.endsWith('unsafe.ts')),false)
  assert.equal(manifest.files,Object.keys(files).length)
  await assert.rejects(decryptSourceArchive(manifest,randomBytes(32).toString('hex'),buffer),/chave não corresponde/)
  const tampered=encrypted.slice();tampered[0]^=1
  await assert.rejects(decryptSourceArchive(manifest,key.toString('hex'),tampered.buffer.slice(tampered.byteOffset,tampered.byteOffset+tampered.byteLength)),/pacote não corresponde/)
  const forged={...manifest,sha256:createHash('sha256').update(tampered).digest('hex')}
  await assert.rejects(decryptSourceArchive(forged,key.toString('hex'),tampered.buffer.slice(tampered.byteOffset,tampered.byteOffset+tampered.byteLength)))
  for(const file of ['.git/config','.env.local','supabase/.temp/token','public/downloads/code.zip','data.sqlite','secrets.json','../src/main.ts','src/../.env','credentials/private.json'])assert.equal(exportable(file),false,file)
 }finally{await rm(root,{recursive:true,force:true})}
})
test('production source build fails clearly when the build key is missing',async()=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'loyola-export-key-'))
 try{await assert.rejects(exportSource({root,key:'',requiredKey:true}),/SOURCE_EXPORT_KEY is required/);await exportSource({root,key:'',requiredKey:false});assert.equal(JSON.parse(await readFile(path.join(root,'dist-gestao/downloads/source-code.json'),'utf8')).available,false)}finally{await rm(root,{recursive:true,force:true})}
})
test('source manifest rejects unavailable packages, malformed IVs/digests and unsafe download filenames',()=>{
 assert.throws(()=>validateSourceArchiveManifest({available:false}),/não foi preparado/)
 const valid={format:'aes-256-gcm',iv:'a'.repeat(24),keyId:'b'.repeat(64),sha256:'c'.repeat(64),version:'123456abcdef',files:1,createdAt:new Date().toISOString()}
 assert.equal(validateSourceArchiveManifest(valid).files,1)
 for(const change of [{iv:'a'},{sha256:'bad'},{version:'../../file'},{files:0},{files:1.5},{createdAt:'bad'}])assert.throws(()=>validateSourceArchiveManifest({...valid,...change}),/Manifesto/)
})
