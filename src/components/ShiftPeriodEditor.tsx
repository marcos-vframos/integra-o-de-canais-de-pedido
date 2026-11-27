import {useEffect,useState} from 'react'
import {Clock3,Save,Settings2,X} from 'lucide-react'
import {addShiftDay,operatingShift} from '@/lib/operatingShift'
import {periodForDay,periodLabel,type ShiftPeriod,type ShiftSchedule} from '@/lib/shiftPeriod'
type Props={schedule:ShiftSchedule;now:Date;loading:boolean;error:string;onReload:()=>void;onSave:(period:ShiftPeriod)=>Promise<ShiftSchedule>;demo?:boolean}
export default function ShiftPeriodEditor({schedule,now,loading,error,onReload,onSave,demo=false}:Props){
 const [open,setOpen]=useState(false),[draft,setDraft]=useState<ShiftPeriod>(()=>periodForDay(operatingShift(now,schedule).day,schedule)),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[problem,setProblem]=useState('')
 const current=operatingShift(now,schedule),day=now.getTime()<current.start?current.day:addShiftDay(current.day,1)
 const next=periodForDay(day,schedule)
 useEffect(()=>{if(!open)setDraft(next)},[open,next.startTime,next.endTime])
 return <div className="shift-period-control"><button type="button" className="cp-action" aria-expanded={open} aria-controls="shift-period-editor" onClick={()=>{setOpen(v=>!v);setProblem('');setMessage('')}}><Settings2 size={16}/>Definir período</button>
 {open&&<form id="shift-period-editor" className="shift-period-editor" onSubmit={async e=>{e.preventDefault();setBusy(true);setProblem('');setMessage('');try{const result=await onSave(draft);const saved=result.periods.find(p=>p.day===day);setMessage(`${demo?'Prévia atualizada':'Período salvo'}: ${periodLabel(saved||draft)} · a partir de ${new Date(day+'T12:00:00Z').toLocaleDateString('pt-BR')}.`)}catch(e:any){setProblem(e.message)}finally{setBusy(false)}}}><div className="cp-box-head"><h3><Clock3 size={18}/>Horários do turno</h3><button className="cp-action" type="button" aria-label="Recolher definição de período" onClick={()=>setOpen(false)}><X size={16}/></button></div>
 <p className="cp-note">Horário de Brasília. As alterações valem para o próximo turno ainda não iniciado, a partir de {new Date(day+'T12:00:00Z').toLocaleDateString('pt-BR')}. Turnos iniciados e registros anteriores mantêm seu período.</p>
 <fieldset disabled={busy||loading||Boolean(error)}><div className="shift-period-fields"><label>Início<input required type="time" aria-label="Início do turno" value={draft.startTime} onChange={e=>setDraft(d=>({...d,startTime:e.target.value}))}/></label><label>Encerramento<input required type="time" aria-label="Encerramento do turno" value={draft.endTime} onChange={e=>setDraft(d=>({...d,endTime:e.target.value}))}/></label><button className="cp-action primary" type="submit"><Save size={16}/>{busy?'Salvando…':demo?'Aplicar na prévia':'Salvar período'}</button></div></fieldset>
 {loading&&<p role="status" className="cp-note">Consultando período…</p>}{error&&<p role="alert" className="cp-warning">{error} <button className="cp-action" type="button" onClick={onReload}>Consultar novamente</button></p>}{problem&&<p role="alert" className="cp-warning">{problem}</p>}{message&&<p role="status" className="cp-notice">{message}</p>}
 </form>}</div>
}
