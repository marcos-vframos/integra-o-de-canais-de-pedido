export const SHIFT_ROLES=[['chapeiro','Chapeiro'],['atendente','Atendente'],['motoboy','Motoboy'],['cozinha','Cozinha']] as const
export type ShiftRole=typeof SHIFT_ROLES[number][0]
export type ShiftBudgetData={roles:Record<ShiftRole,number|null>;supplies:{name:string;amount:number|null}[];expectedProfit:number|null}
export type ShiftBudget={day:string;data:ShiftBudgetData;revision:number;updated_at:string}
export function emptyShiftBudget():ShiftBudgetData{return {roles:{chapeiro:null,atendente:null,motoboy:null,cozinha:null},supplies:Array.from({length:5},()=>({name:'',amount:null})),expectedProfit:null}}
export function validateShiftBudget(data:ShiftBudgetData){
 const check=(n:unknown)=>n===null||(typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e9&&Math.abs(n*100-Math.round(n*100))<.00001)
 if(!data?.roles||SHIFT_ROLES.some(([key])=>!check(data.roles[key]))||!check(data.expectedProfit))throw Error('Informe valores positivos ou zero, com no máximo duas casas decimais.')
 if(!Array.isArray(data.supplies)||data.supplies.length<5||data.supplies.length>20||data.supplies.some(s=>typeof s.name!=='string'||s.name.length>80||!check(s.amount)))throw Error('Preencha de 5 a 20 espaços opcionais de insumos, com nomes de até 80 caracteres.')
 return {roles:{...data.roles},supplies:data.supplies.map(s=>({name:s.name.trim(),amount:s.amount})),expectedProfit:data.expectedProfit}
}
export function parseBudgetMoney(value:string):number|null{
 const s=value.trim();if(!s)return null
 if(!/^\d+(?:[.,]\d{1,2})?$/.test(s))throw Error('Use valores como 120 ou 120,50, sem separador de milhar.')
 const n=Number(s.replace(',','.'));if(!Number.isFinite(n)||n>1e9)throw Error('Valor acima do limite permitido.')
 return n
}
export function shiftBudgetTotals(data:ShiftBudgetData){
 validateShiftBudget(data)
 const total=[...Object.values(data.roles),...data.supplies.map(s=>s.amount)].reduce<number>((sum,n)=>sum+Math.round((n??0)*100),0)/100
 const complete=SHIFT_ROLES.every(([key])=>data.roles[key]!==null)&&data.supplies.every(s=>!s.name.trim()||s.amount!==null)
 return {total,complete,expectedProfit:data.expectedProfit,revenueGoal:data.expectedProfit===null?null:Math.round((total+data.expectedProfit)*100)/100}
}
export const budgetResult=(revenue:number,data:ShiftBudgetData)=>Math.round((revenue-shiftBudgetTotals(data).total)*100)/100
