import {toggleMapFilter} from '@/lib/deliveryMapFilters'
export default function DeliveryFilterMenu({label,options,values,onChange}:{label:string;options:{value:string;label:string}[];values:string[];onChange:(values:string[])=>void}){
 const selected=options.filter(o=>values.includes(o.value))
 const summary=selected.length===1?selected[0].label:selected.length?`${selected.length} opções selecionadas`:'Selecionar opções'
 return <details className="relative min-w-0 rounded-lg border border-zinc-700 bg-zinc-950 text-xs text-white">
  <summary aria-label={label} title={selected.map(o=>o.label).join(', ')} className="cursor-pointer list-inside p-2">{summary}</summary>
  <div className="absolute left-0 right-0 top-full z-[100] mt-1 max-h-72 space-y-1 overflow-y-auto rounded-lg border border-zinc-600 bg-zinc-950 p-2 shadow-xl" role="group" aria-label={label+' — seleção múltipla'}>
   {options.map(option=><label key={option.value} className="flex cursor-pointer items-center gap-2 rounded px-2 py-2 hover:bg-zinc-800"><input type="checkbox" aria-label={option.label} checked={values.includes(option.value)} onChange={()=>onChange(toggleMapFilter(values,option.value))} className="accent-red-600"/><span>{option.label}</span></label>)}
   <p className="px-2 pt-1 text-[10px] text-zinc-400">As opções marcadas são somadas.</p>
  </div>
 </details>
}
