export type TrainingDateRange={from:Date;to:Date};
export type TrainingDateRangeResult={range:TrainingDateRange;error:null}|{range:null;error:string};

const isoDateTime=/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?(?:Z|[+-]\\d{2}:\\d{2})$/;
const maxCalendarRangeMs=32*24*60*60*1000;

export function resolveTrainingDateRange(month:string,fromValue:string|null,toValue:string|null):TrainingDateRangeResult{
  if(!/^\\d{4}-(0[1-9]|1[0-2])$/.test(month))return {range:null,error:'Mês inválido'};
  if((fromValue===null)!==(toValue===null))return {range:null,error:'Intervalo inválido'};
  if(fromValue!==null&&toValue!==null){
    if(!isoDateTime.test(fromValue)||!isoDateTime.test(toValue))return {range:null,error:'Intervalo inválido'};
    const from=new Date(fromValue),to=new Date(toValue),duration=to.getTime()-from.getTime();
    if(!Number.isFinite(from.getTime())||!Number.isFinite(to.getTime())||duration<=0||duration>maxCalendarRangeMs)return {range:null,error:'Intervalo inválido'};
    return {range:{from,to},error:null};
  }
  const [year,monthNumber]=month.split('-').map(Number);
  return {range:{from:new Date(Date.UTC(year,monthNumber-1,1)),to:new Date(Date.UTC(year,monthNumber,1))},error:null};
}
