export const BACKUP_TABLES=['categories','menu','catalog_inventory','inventory','customers','motoboys','delivery_fees','campaigns','seasonal_campaigns','closures','orders','landing_content','landing_stories','settings','storefront_settings','control_records','operation_audit'] as const
export type StoreBackup={format:string;version:number;tenant_id:string;created_at:string;tables:Record<string,Record<string,unknown>[]>;excluded:string[]}
export function validateBackup(data:StoreBackup,tenant:string){
 if(!data||data.format!=='loyola-operational-backup'||data.version!==1||data.tenant_id!==tenant||!Number.isFinite(Date.parse(data.created_at)))throw Error('Arquivo inválido ou pertencente a outro estabelecimento.')
 if(!data.tables||Object.keys(data.tables).sort().join()!==[...BACKUP_TABLES].sort().join())throw Error('A cópia está incompleta ou usa outra versão de estrutura.')
 for(const table of BACKUP_TABLES){if(!Array.isArray(data.tables[table])||data.tables[table].some(row=>!row||row.tenant_id!==tenant))throw Error('Registro inválido no backup: '+table)}
 return Object.fromEntries(BACKUP_TABLES.map(table=>[table,data.tables[table].length]))
}
async function sha256(text:string){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')}
export async function packBackup(data:StoreBackup,tenant:string){const counts=validateBackup(data,tenant),payload=JSON.stringify(data);return {format:'loyola-backup-file',version:1,sha256:await sha256(payload),counts,payload}}
export async function checkBackupFile(text:string,tenant:string){const file=JSON.parse(text);if(file.format!=='loyola-backup-file'||file.version!==1||typeof file.payload!=='string'||await sha256(file.payload)!==file.sha256)throw Error('Arquivo incompleto, alterado ou com integridade inválida.');const data=JSON.parse(file.payload) as StoreBackup;return {data,counts:validateBackup(data,tenant)}}
