export type ScorePoint = {date:string;score:number};
export type CriterionHistory = {criterion:string;history:ScorePoint[]};

export function progressIndicators(items:CriterionHistory[]) {
 const measured=items.filter(item=>item.history.length>0);
 const latest=measured.map(item=>({criterion:item.criterion,score:item.history[item.history.length-1].score}));
 const mean=latest.length?latest.reduce((sum,item)=>sum+item.score,0)/latest.length:null;
 const trends=measured.map(item=>{
  const first=item.history[0].score;
  const last=item.history[item.history.length-1].score;
  return {criterion:item.criterion,first,last,change:item.history.length>1?last-first:null,count:item.history.length};
 });
 return {mean,trends,measuredCriteria:measured.length,improving:trends.filter(x=>x.change!==null&&x.change>0).length};
}
