const encoder = new TextEncoder()
const decoder = new TextDecoder()
const codePattern = /^NEXO1-[A-Za-z0-9_-]{43}$/
const tokenPattern = /^NXW1-[A-Za-z0-9_-]{43}$/
export const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const analyticsId = value => typeof value === 'string' && (/^[a-f0-9]{32}$/.test(value) || uuidPattern.test(value))
const base64url = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
const unbase64 = value => Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), x => x.charCodeAt(0))
const random = size => crypto.getRandomValues(new Uint8Array(size))

export class ConnectorError extends Error {
  constructor(status, message) { super(message); this.status = status }
}

export function analyticsOrigin(value) {
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' && url.origin === value) return value
  } catch { /* missing or invalid configuration */ }
  throw new ConnectorError(503, 'A origem HTTPS do Analytics não está configurada.')
}

export function makeProtector(secret) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(secret ?? '')) {
    throw new ConnectorError(503, 'O armazenamento protegido da integração não está configurado.')
  }
  const key = crypto.subtle.importKey('raw', unbase64(secret), 'AES-GCM', false, ['encrypt', 'decrypt'])
  const data = (tenant, purpose) => encoder.encode('analytics:v1:' + tenant + ':' + purpose)
  return {
    async seal(value, tenant, purpose) {
      const iv = random(12)
      const encrypted = await crypto.subtle.encrypt({name:'AES-GCM', iv, additionalData:data(tenant, purpose)}, await key, encoder.encode(value))
      return base64url(iv) + '.' + base64url(new Uint8Array(encrypted))
    },
    async open(value, tenant, purpose) {
      const [iv, encrypted] = value.split('.')
      return decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM', iv:unbase64(iv), additionalData:data(tenant,purpose)}, await key, unbase64(encrypted)))
    },
  }
}

const messages = {
  claim_refused: 'Código não autorizado, expirado ou já utilizado. Confira no Analytics ou gere outro código.',
  claim_uncertain: 'Não foi possível confirmar o resgate. Se o Analytics mostrar a conexão ativa, revogue-a e gere outro código.',
  remote_denied: 'Envio não autorizado. Verifique a empresa de destino e se o vínculo foi revogado no Analytics.',
  remote_rejected: 'Lote recusado. Confira o produto de destino, a ordem dos envios ou uma divergência no ID já recebido.',
  remote_offline: 'O Analytics não confirmou o lote. Você pode reenviar os mesmos registros.',
}
export function publicState(row) {
  return {
    state: row?.last_error ? 'error' : row?.token_box ? 'connected' : row?.code_box ? 'pending' : 'disconnected',
    hasConnection: Boolean(row?.token_box), hasPendingCode: Boolean(row?.code_box),
    lastSync: row?.last_sync_at ?? null, counts: row?.last_counts ?? null,
    error: messages[row?.last_error] ?? null,
  }
}

export function fixture(tenant, company, product) {
  if (!analyticsId(company) || !analyticsId(product)) {
    throw new ConnectorError(400, 'Informe os IDs da empresa e do produto fictícios no Analytics.')
  }
  const id = 'gestor-homologacao:' + tenant + ':pedido-1'
  const occurred_at = '2026-01-15T18:00:00-03:00'
  return {
    order: {company_id:company, external_id:id, occurred_at, city:'Pindamonhangaba', region:'Homologação',
      channel:'gestor_homologacao', modality:'retirada', status:'test', discount_cents:0, refund_cents:0,
      freight_cents:0, payment_fee_cents:null, delivery_cost_cents:null,
      items:[{product_id:product, quantity:2, unit_price_cents:1250, cost_cents:null}]},
    event: {company_id:company, external_id:id + ':evento-1', order_external_id:id, occurred_at,
      type:'accepted', payload:{environment:'homologacao'}},
  }
}

export function makeRemote(origin, fetcher = fetch) {
  return async (path, body, token) => {
    try {
      const res = await fetcher(origin + '/api/connections/' + path, {
        method:'POST', redirect:'error', signal:AbortSignal.timeout(8000),
        headers:{'Content-Type':'application/json', ...(token ? {Authorization:'Bearer ' + token} : {})},
        body:JSON.stringify(body),
      })
      if (!res.ok) return {status:res.status, data:null}
      return {status:res.status, data:await res.json()}
    } catch { return {status:0, data:null} }
  }
}

export async function operate({action, input, tenant, row, save, protector, remote, origin, now = () => new Date().toISOString()}) {
  if (action === 'generate') {
    if (row.token_box) throw new ConnectorError(409, 'Desconecte o vínculo atual antes de gerar outro código.')
    const code = 'NEXO1-' + base64url(random(32))
    const saved = await save({code_box:await protector.seal(code,tenant,'code'), analytics_origin:origin, last_error:null})
    return {...publicState(saved), code}
  }
  if (action === 'disconnect') {
    const saved = await save({code_box:null,token_box:null,analytics_origin:null,remote_connection_id:null,
      last_error:null,last_sync_at:null,last_counts:null})
    return {...publicState(saved), revokeRemotely:true}
  }
  if (row.analytics_origin && row.analytics_origin !== origin) {
    throw new ConnectorError(409, 'A origem do Analytics mudou. Desconecte o vínculo anterior antes de prosseguir.')
  }
  if (action === 'claim') {
    if (row.token_box || !row.code_box) throw new ConnectorError(409, 'Gere um código de integração antes de concluir.')
    const code = await protector.open(row.code_box,tenant,'code')
    if (!codePattern.test(code)) throw new ConnectorError(409,'Gere outro código de integração.')
    const res = await remote('claim',{code})
    if (res.status !== 200 || !tokenPattern.test(res.data?.token ?? '') || !analyticsId(res.data?.connection_id)) {
      const kind = res.status === 403 ? 'claim_refused' : 'claim_uncertain'
      return publicState(await save({last_error:kind}))
    }
    const token_box = await protector.seal(res.data.token,tenant,'token')
    return publicState(await save({token_box,code_box:null,analytics_origin:origin,remote_connection_id:res.data.connection_id,last_error:null}))
  }
  if (action !== 'test') throw new ConnectorError(400, 'Ação inválida.')
  if (!row.token_box) throw new ConnectorError(409, 'Conclua a conexão antes de enviar o teste.')
  const {order,event} = fixture(tenant,input.companyId,input.productId)
  const token = await protector.open(row.token_box,tenant,'token')
  let accepted = row
  for (const [kind, record] of [['orders',order],['events',event]]) {
    const res = await remote('ingest',{kind,records:[record]},token)
    const {inserted, duplicates} = res.data ?? {}
    if (res.status !== 200 || !Number.isInteger(inserted) || !Number.isInteger(duplicates) ||
        inserted < 0 || duplicates < 0 || inserted + duplicates !== 1) {
      const kind = res.status === 403 ? 'remote_denied' : [400,422].includes(res.status) ? 'remote_rejected' : 'remote_offline'
      return publicState(await save({last_error:kind}))
    }
    accepted = await save({last_sync_at:now(),last_error:null,last_counts:{...accepted.last_counts,[kind]:{inserted,duplicates}}})
  }
  return publicState(accepted)
}
