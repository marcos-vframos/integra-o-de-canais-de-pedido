export type ShiftPeriod={startTime:string;endTime:string}
export type ShiftPeriodVersion=ShiftPeriod&{day:string}
export type ShiftSchedule={revision:number;periods:ShiftPeriodVersion[]}
export const DEFAULT_SHIFT_PERIOD:ShiftPeriod={startTime:'17:00',endTime:'03:00'}
export const DEFAULT_SHIFT_SCHEDULE:ShiftSchedule={revision:0,periods:[]}
export function validateShiftPeriod(period:ShiftPeriod){
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(period.startTime)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(period.endTime))throw Error('Informe horários válidos de início e fim.')
 if(period.startTime===period.endTime)throw Error('O início e o fim precisam ser diferentes.')
 return {startTime:period.startTime,endTime:period.endTime}
}
export function periodForDay(day:string,schedule:ShiftSchedule=DEFAULT_SHIFT_SCHEDULE):ShiftPeriod{
 const period=schedule.periods.filter(p=>p.day<=day).sort((a,b)=>b.day.localeCompare(a.day))[0]||DEFAULT_SHIFT_PERIOD
 return {startTime:period.startTime,endTime:period.endTime}
}
export function periodLabel(period:ShiftPeriod){return `${period.startTime} às ${period.endTime}${period.endTime<period.startTime?' do dia seguinte':''}`}
