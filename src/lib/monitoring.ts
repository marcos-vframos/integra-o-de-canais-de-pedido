/** External monitoring is dormant until a project DSN is configured. */
export async function initializeMonitoring(){
 const dsn=String(import.meta.env.VITE_SENTRY_DSN||'').trim()
 if(!dsn)return
 const Sentry=await import('@sentry/react')
 Sentry.init({dsn,defaultIntegrations:false,integrations:[Sentry.globalHandlersIntegration()],tracesSampleRate:0,
  beforeSend(event){
   // Never transmit request bodies, messages, breadcrumbs, user or arbitrary context.
   return {type:event.type,event_id:event.event_id,timestamp:event.timestamp,platform:'javascript',level:event.level,
    exception:{values:event.exception?.values?.map(value=>({type:value.type,value:'Erro técnico; conteúdo removido por privacidade',stacktrace:{frames:value.stacktrace?.frames?.map(frame=>({filename:frame.filename?.split(/[?#]/)[0],lineno:frame.lineno,colno:frame.colno,function:frame.function,in_app:frame.in_app}))}}))},
    tags:{application:import.meta.env.MODE==='gestao'?'gestor':'loja'}}
  }
 })
}
