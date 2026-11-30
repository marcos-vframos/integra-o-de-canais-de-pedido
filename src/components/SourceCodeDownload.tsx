import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {Download} from 'lucide-react'
import {useAuth} from '@/context/AuthContext'
import {controlAccess,downloadCompleteSource,readSourceArchiveManifest} from '@/lib/controlApi'
import type {SourceArchiveManifest} from '@/lib/sourceArchive'
export default function SourceCodeDownload(){
 const {user}=useAuth(),userId=user?.id
 const [allowed,setAllowed]=useState(false),[busy,setBusy]=useState(false),[checking,setChecking]=useState(true),[message,setMessage]=useState(''),[manifest,setManifest]=useState<SourceArchiveManifest|null>(null)
 useEffect(()=>{let active=true;setAllowed(false);setManifest(null);setChecking(true);setMessage('');
  void (async()=>{try{const access=Boolean(userId&&await controlAccess());if(!active)return;setAllowed(access);if(access){const result=await readSourceArchiveManifest();if(active)setManifest(result)}}catch(e:any){if(active)setMessage(e.message||'Não foi possível preparar o download.')}finally{if(active)setChecking(false)}})()
  return()=>{active=false}
 },[userId])
 async function download(){setBusy(true);setMessage('');try{await downloadCompleteSource();setMessage('Arquivo ZIP liberado. Confira os downloads do navegador.')}catch(e:any){setMessage(e.message)}finally{setBusy(false)}}
 return <section className="sc-card">
  <h3 className="sc-title">Código completo do sistema</h3>
  <p className="sc-sub">Landing, loja, Gestor, Painel de Controle, estrutura e migrações do banco, documentação e testes. O pacote corresponde à versão publicada e exclui arquivos de credenciais e dados operacionais.</p>
  <button type="button" disabled={!allowed||!manifest||busy||checking} className="sc-btn-primary inline-flex items-center gap-2" onClick={()=>void download()}><Download size={16}/>{checking?'Conferindo pacote…':busy?'Preparando download…':'Baixar código completo'}</button>
  {manifest&&<p className="mt-2 text-xs text-[var(--muted)]">Versão {manifest.version} · {manifest.files.toLocaleString('pt-BR')} arquivos · ZIP protegido para a conta proprietária.</p>}
  {!checking&&!allowed&&<p className="mt-3 text-sm">Desbloqueie o painel com seu PIN e abra Configurações → Código-fonte. <Link className="sc-btn-secondary" to="/painel-de-controle/configuracoes">Abrir acesso do proprietário</Link></p>}
  <p role="status" className="mt-3 text-xs text-[var(--muted)]">{message||(checking?'Consultando acesso e pacote desta publicação…':allowed?'O ZIP inclui os arquivos de exemplo para configurar seu próprio ambiente. Não é um backup dos dados de clientes.':'Download exclusivo do proprietário com PIN desbloqueado.')}</p>
 </section>
}
