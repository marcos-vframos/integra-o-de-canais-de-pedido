import {analyticsOrigin, ConnectorError, makeProtector, makeRemote, operate, publicState, uuidPattern} from './connector.mjs'

export function makeHandler({env, storage, fetcher}) {
  const allowed = new Set((env.testTenants ?? '').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean))
  const origins = new Set((env.browserOrigins ?? '').split(',').map(x=>x.trim()).filter(Boolean))
  return async req => {
    const browser = req.headers.get('origin')
    const cors = browser && origins.has(browser) ? {'Access-Control-Allow-Origin':browser,'Vary':'Origin'} : {}
    const reply = (status,body) => new Response(body == null ? null : JSON.stringify(body), {status,headers:{
      ...cors,'Cache-Control':'no-store','Content-Type':'application/json',
      'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info',
      'Access-Control-Allow-Methods':'POST, OPTIONS',
    }})
    if (browser && !origins.has(browser)) return reply(403,{error:'Origem não autorizada.'})
    if (req.method === 'OPTIONS') return reply(204)
    if (req.method !== 'POST') return reply(405,{error:'Método não permitido.'})
    const bearer = req.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1]
    if (!bearer) return reply(401,{error:'Sessão inválida.'})
    let release
    try {
      const actor = await storage.authenticate(bearer)
      if (!actor) return reply(401,{error:'Sessão inválida.'})
      const raw = await req.text()
      if (raw.length > 2048) return reply(413,{error:'Solicitação muito grande.'})
      let input
      try {input = JSON.parse(raw)} catch {return reply(400,{error:'Solicitação inválida.'})}
      const tenant = typeof input?.tenantId === 'string' ? input.tenantId.toLowerCase() : ''
      if (!uuidPattern.test(tenant) || allowed.size !== 2 || ![...allowed].every(x=>uuidPattern.test(x)) ||
          !allowed.has(tenant) || !await storage.isOwner(actor,tenant)) {
        return reply(403,{error:'Integração indisponível para esta empresa ou usuário.'})
      }
      const action = input.action
      if (action === 'status') return reply(200,publicState(await storage.get(tenant)))
      if (!['generate','claim','test','disconnect'].includes(action)) return reply(400,{error:'Ação inválida.'})
      const origin = action === 'disconnect' ? null : analyticsOrigin(env.analyticsUrl)
      const protector = action === 'disconnect' ? null : makeProtector(env.key)
      const lease = await storage.acquire(tenant)
      if (!lease) return reply(409,{error:'Outra ação está em andamento. Tente novamente em instantes.'})
      release = lease.release
      return reply(200,await operate({action,input,tenant,row:lease.row,save:lease.save,
        protector,origin,remote:makeRemote(origin,fetcher)}))
    } catch (error) {
      return error instanceof ConnectorError ? reply(error.status,{error:error.message}) :
        reply(500,{error:'O Gestor não confirmou a operação. Atualize o estado antes de tentar novamente.'})
    } finally {
      if (release) await release().catch(()=>{}) // Lease also expires if the process stops.
    }
  }
}
