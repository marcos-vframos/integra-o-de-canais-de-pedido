export const CLARITY_PROJECT_ID='zjor4kqw2z'
export const CLARITY_CONSENT_KEY='loyolas_optional_analytics_v1'
export function publicClarityPage(mode:string,path:string,search:string,hash:string){
 return mode!=='gestao'&&['/','/loja'].includes(path)&&!search&&['','#inicio','#cardapio','#historia','#avaliacoes','#instagram','#localizacao','#loja'].includes(hash)
}
export function validClarityStatus(value:unknown):value is {enabled:boolean;projectId:string;updatedAt?:string}{
 const v=value as any
 return !!v&&typeof v.enabled==='boolean'&&typeof v.projectId==='string'&&/^[a-z0-9]{6,32}$/.test(v.projectId)
}
