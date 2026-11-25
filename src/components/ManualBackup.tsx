import {useEffect,useRef,useState} from 'react'
import {Download,ShieldCheck,LoaderCircle} from 'lucide-react'
import {useAuth} from '@/context/AuthContext'
import {controlAccess} from '@/lib/controlApi'
import pb from '@/lib/pocketbase/client'
import {tenantId} from '@/lib/supabase/compat'
import {packBackup,checkBackupFile,type StoreBackup} from '@/lib/manualBackup'
export default function ManualBackup(){
 const {user}=useAuth(),input=useRef<HTMLInputElement>(null)
 const [allowed,setAllowed]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[last,setLast]=useState('')
 useEffect(()=>{let active=true;setAllowed(false);setMessage('');try{setLast(localStorage.getItem('loyola-backup-download:'+tenantId+':'+user?.id)||'')}catch{/* Local storage may be unavailable; the backup remains usable. */};if(user?.id)void controlAccess().then(ok=>{if(active)setAllowed(ok)}).catch(()=>{});return()=>{active=false}},[user?.id])
 async function download(){setBusy(true);setMessage('Preparando cópia dos dados no servidor…');try{
  const data=await pb.send<StoreBackup>('/backend/v1/control/backup',{body:{}}),file=await packBackup(data,tenantId),text=JSON.stringify(file)
  await checkBackupFile(text,tenantId)
  const url=URL.createObjectURL(new Blob([text],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='loyola-backup-'+data.created_at.replace(/[:.]/g,'-')+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
  const date=new Date().toISOString();setLast(date);try{localStorage.setItem('loyola-backup-download:'+tenantId+':'+user?.id,date)}catch{/* Local storage may be unavailable; the backup remains usable. */}
  setMessage('Download solicitado: '+Object.values(file.counts).reduce((a,b)=>a+b,0)+' registros. Confira se o arquivo foi salvo no aparelho e guarde uma segunda cópia em outro local.')
 }catch(e:any){setMessage('Backup não concluído. '+e.message)}finally{setBusy(false)}}
 async function verify(file?:File){if(!file)return;setBusy(true);try{if(file.size>100*1024*1024)throw Error('Arquivo acima do limite de 100 MB.');const result=await checkBackupFile(await file.text(),tenantId);setMessage('Integridade e estrutura conferidas: '+Object.values(result.counts).reduce((a,b)=>a+b,0)+' registros, gerados em '+new Date(result.data.created_at).toLocaleString('pt-BR')+'. Esta conferência não restaura nem altera os dados em uso.')}catch(e:any){setMessage('Não foi possível validar: '+e.message)}finally{setBusy(false);if(input.current)input.current.value=''}}
 return <section className="sc-card">
  <h3 className="sc-title">Backup manual</h3>
  <p className="sc-sub">Baixe uma cópia dos dados operacionais deste estabelecimento, sem contratar outro plano. Inclui pedidos, clientes, cardápio, estoque, motoboys, taxas, campanhas, fechamentos, configurações e registros do Painel de Controle.</p>
  <div className="flex flex-wrap gap-3"><button type="button" className="sc-btn-primary inline-flex items-center gap-2" disabled={!allowed||busy} onClick={()=>void download()}>{busy?<LoaderCircle size={16} className="animate-spin"/>:<Download size={16}/>} {busy?'Processando…':'Baixar backup dos dados'}</button><button type="button" className="sc-btn-ghost inline-flex items-center gap-2" disabled={!allowed||busy} onClick={()=>input.current?.click()}><ShieldCheck size={16}/>Conferir arquivo de backup</button><input ref={input} type="file" accept=".json,application/json" className="hidden" aria-label="Arquivo de backup para conferir" onChange={e=>void verify(e.target.files?.[0])}/></div>
  <p className="mt-3 text-sm text-[var(--muted)]">{last?'Último download solicitado neste navegador: '+new Date(last).toLocaleString('pt-BR')+'.':'Nenhum download registrado neste navegador.'} Faça uma cópia ao encerrar cada dia de operação.</p>
  <p role="status" aria-live="polite" className="mt-3 text-sm">{message||(!allowed?'Entre com a conta proprietária para gerar ou conferir a cópia.':'O arquivo contém dados de clientes e financeiros. Guarde-o em local privado.')}</p>
  <details className="mt-4 text-sm text-[var(--muted)]"><summary className="cursor-pointer">O que esta cópia cobre e como recuperar</summary><p className="mt-2">Esta é uma cópia lógica dos registros. Fotos e vídeos são referenciados, mas os arquivos de mídia não são baixados. Não inclui senhas, sessões, credenciais das integrações, estrutura do banco ou o banco independente do Nexo. Configurações secretas são excluídas.</p><p className="mt-2">Em caso de perda, entregue o arquivo à manutenção para recuperação em uma base isolada com a mesma estrutura. Os acessos e integrações precisam ser reconfigurados. Conferir integridade não substitui testar a restauração. Este botão não sobrescreve dados e não faz backups automáticos.</p></details>
 </section>
}
