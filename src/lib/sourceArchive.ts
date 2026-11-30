export type SourceArchiveManifest={format:'aes-256-gcm';iv:string;keyId:string;sha256:string;version:string;files:number;createdAt:string}
export function validateSourceArchiveManifest(value:unknown):SourceArchiveManifest{
 const m=value as Partial<SourceArchiveManifest>&{available?:boolean}
 if(m?.available===false)throw Error('O pacote de código ainda não foi preparado nesta publicação.')
 if(!m||m.format!=='aes-256-gcm'||!/^[a-f0-9]{24}$/.test(m.iv||'')||!/^[a-f0-9]{64}$/.test(m.keyId||'')||!/^[a-f0-9]{64}$/.test(m.sha256||'')||!/^([a-f0-9]{12}|local)$/.test(m.version||'')||!Number.isSafeInteger(m.files)||Number(m.files)<1||typeof m.createdAt!=='string'||!Number.isFinite(Date.parse(m.createdAt)))throw Error('Manifesto do pacote inválido. Atualize a página e tente novamente.')
 return m as SourceArchiveManifest
}
export async function decryptSourceArchive(manifest:SourceArchiveManifest,keyHex:string,bytes:ArrayBuffer){
 if(!/^[a-f0-9]{64}$/.test(keyHex))throw Error('Chave de exportação inválida.')
 const hex=(s:string)=>Uint8Array.from(s.match(/.{2}/g)!.map(x=>parseInt(x,16)))
 const digest=async(value:BufferSource)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',value)),x=>x.toString(16).padStart(2,'0')).join('')
 if(await digest(bytes)!==manifest.sha256)throw Error('O pacote não corresponde a esta publicação. Atualize a página.')
 if(await digest(hex(keyHex))!==manifest.keyId)throw Error('A chave não corresponde ao pacote publicado. Atualize a página.')
 const key=await crypto.subtle.importKey('raw',hex(keyHex),'AES-GCM',false,['decrypt'])
 return crypto.subtle.decrypt({name:'AES-GCM',iv:hex(manifest.iv)},key,bytes)
}
