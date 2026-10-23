export type MonthlyAttendance = {month:string;recorded:number;attended:number;rate:number|null};
export type TechnicalIndicator = {criterion:string;average:number;count:number};
export function monthlyAttendance(records:readonly {month:string;participation:string;status:string}[]):MonthlyAttendance[]{
 const result=new Map<string,{recorded:number;attended:number}>();
 for(const r of records){
  if(r.status!=='COMPLETED'||!['PRESENT','CONDITIONED','JUSTIFIED_ABSENCE','UNJUSTIFIED_ABSENCE','INJURED','EXCUSED','SUSPENDED'].includes(r.participation))continue;
  const v=result.get(r.month)||{recorded:0,attended:0};
  v.recorded++;
  if(r.participation==='PRESENT'||r.participation==='CONDITIONED')v.attended++;
  result.set(r.month,v);
 }
 return [...result.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([month,v])=>({month,...v,rate:v.recorded?Math.round(v.attended/v.recorded*1000)/10:null}));
}
export function technicalIndicators(evaluations:readonly {scores:readonly {criterion:string;score:number}[]}[]):TechnicalIndicator[]{
 const grouped=new Map<string,{total:number;count:number}>();
 for(const evaluation of evaluations)for(const {criterion,score} of evaluation.scores){
  if(!criterion||!Number.isFinite(score)||score<0||score>5)continue;
  const current=grouped.get(criterion)||{total:0,count:0};
  current.total+=score;current.count++;grouped.set(criterion,current);
 }
 return [...grouped.entries()].map(([criterion,v])=>({criterion,count:v.count,average:Math.round(v.total/v.count*100)/100})).sort((a,b)=>a.criterion.localeCompare(b.criterion));
}
