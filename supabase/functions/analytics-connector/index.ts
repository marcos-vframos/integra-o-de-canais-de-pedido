import {createClient} from 'npm:@supabase/supabase-js@2.95.0'
import {makeHandler} from './handler.mjs'

const db = createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{
  auth:{persistSession:false,autoRefreshToken:false},
})
const table = () => db.from('analytics_connections')
const unwrap = <T>(result:{data:T,error:unknown}):T => {
  if (result.error) throw new Error('Falha de armazenamento')
  return result.data
}

Deno.serve(makeHandler({
  env:{
    analyticsUrl:Deno.env.get('ANALYTICS_ORIGIN'),
    browserOrigins:Deno.env.get('ANALYTICS_GESTOR_ORIGINS'),
    testTenants:Deno.env.get('ANALYTICS_TEST_TENANTS'),
    key:Deno.env.get('ANALYTICS_CONNECTOR_KEY'),
  },
  storage:{
    async authenticate(token:string) {
      const {data,error} = await db.auth.getUser(token)
      return error ? null : data.user?.id
    },
    async isOwner(actor:string,tenant:string) {
      const result = await db.from('tenant_memberships').select('id').eq('tenant_id',tenant)
        .eq('user_id',actor).eq('role','owner').eq('active',true).limit(1).maybeSingle()
      return Boolean(unwrap(result))
    },
    async get(tenant:string) {
      return unwrap(await table().select('last_error,code_box,token_box,last_sync_at,last_counts').eq('tenant_id',tenant).maybeSingle())
    },
    async acquire(tenant:string) {
      unwrap(await table().upsert({tenant_id:tenant},{onConflict:'tenant_id',ignoreDuplicates:true}))
      const leaseId = crypto.randomUUID()
      const now = new Date()
      const row = unwrap(await table().update({lease_id:leaseId,lease_until:new Date(now.getTime()+90000).toISOString()})
        .eq('tenant_id',tenant).or('lease_until.is.null,lease_until.lt.'+now.toISOString()).select().maybeSingle())
      if (!row) return null
      const locked = () => table().update({lease_id:null,lease_until:null}).eq('tenant_id',tenant).eq('lease_id',leaseId)
      return {
        row,
        async save(patch:Record<string,unknown>) {
          return unwrap(await table().update(patch).eq('tenant_id',tenant).eq('lease_id',leaseId).select().single())
        },
        async release() {unwrap(await locked())},
      }
    },
  },
}))
