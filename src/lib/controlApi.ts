import {validateSourceArchiveManifest,decryptSourceArchive} from './sourceArchive'
import pb from '@/lib/pocketbase/client'
import {tenantId} from '@/lib/supabase/compat'
import {validateControlDraft,type ControlKind,type ControlRecord} from './controlPanel'
export const controlAccess=()=>pb.send<boolean>('/backend/v1/control/access',{body:{p_tenant:tenantId}})
export const saveControlRecord=(kind:ControlKind,data:Record<string,any>,record?:ControlRecord)=>pb.send<ControlRecord>('/backend/v1/control/save',{body:{p_tenant:tenantId,p_id:record?.id||crypto.randomUUID(),p_kind:kind,p_data:validateControlDraft(kind,data),p_expected_revision:record?.revision||0}})
export async function readSourceArchiveManifest(){
 const response=await fetch('/downloads/source-code.json',{cache:'no-store'})
 if(!response.ok)throw Error('O pacote de código desta publicação ainda não está disponível.')
 let value:unknown;try{value=await response.json()}catch{throw Error('O pacote de código desta publicação ainda não está disponível.')}
 return validateSourceArchiveManifest(value)
}
export async function downloadCompleteSource(){
 const manifest=await readSourceArchiveManifest()
 const keyHex=await pb.send<string>('/backend/v1/control/source-key',{body:{p_tenant:tenantId,p_key_id:manifest.keyId}})
 const response=await fetch('/downloads/source-code.enc',{cache:'no-store'})
 if(!response.ok)throw Error('Falha ao obter o pacote de código.')
 const zip=await decryptSourceArchive(manifest,keyHex,await response.arrayBuffer())
 const url=URL.createObjectURL(new Blob([zip],{type:'application/zip'})),a=document.createElement('a');a.href=url;a.download='loyola-sistema-completo-'+manifest.version+'.zip';a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
