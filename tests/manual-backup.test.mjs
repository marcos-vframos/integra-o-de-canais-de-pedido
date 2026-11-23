import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BACKUP_TABLES,packBackup,checkBackupFile} from '../src/lib/manualBackup.ts'
const tenant='tenant-a'
const sample=()=>({format:'loyola-operational-backup',version:1,tenant_id:tenant,created_at:new Date().toISOString(),tables:Object.fromEntries(BACKUP_TABLES.map(t=>[t,t==='orders'?[{tenant_id:tenant,id:'1',total:25.5}]:[]])),excluded:['auth']})
test('manual backup preserves rows and detects corrupted, incomplete and cross-tenant files',async()=>{
 const data=sample(),file=await packBackup(data,tenant);assert.deepEqual((await checkBackupFile(JSON.stringify(file),tenant)).data,data)
 await assert.rejects(checkBackupFile(JSON.stringify({...file,payload:file.payload+' '}),tenant))
 await assert.rejects(checkBackupFile(JSON.stringify(file),'tenant-b'))
 delete data.tables.orders;await assert.rejects(packBackup(data,tenant))
 const mixed=sample();mixed.tables.orders[0].tenant_id='tenant-b';await assert.rejects(packBackup(mixed,tenant))
})
