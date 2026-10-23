import {evaluationGroups} from './evaluation-criteria';
export type GroupAverage={title:string;average:number|null;answered:number;total:number};
export function evaluationGroupAverages(scores:readonly {criterion:string;score:number}[]):GroupAverage[]{
 const byCriterion=new Map(scores.map(s=>[s.criterion,s.score]));
 return evaluationGroups.map(group=>{
  const values=group.criteria.map(c=>byCriterion.get(c)).filter((n):n is number=>typeof n==='number'&&Number.isInteger(n)&&n>=1&&n<=5);
  return {title:group.title,average:values.length?values.reduce((a,b)=>a+b,0)/values.length:null,answered:values.length,total:group.criteria.length};
 });
}
export function evaluationGroupChanges(current:readonly {criterion:string;score:number}[],previous:readonly {criterion:string;score:number}[]){
 const currentGroups=evaluationGroupAverages(current),previousGroups=evaluationGroupAverages(previous);
 return currentGroups.map((g,i)=>({...g,previousAverage:previousGroups[i].average,change:g.average===null||previousGroups[i].average===null?null:Number((g.average-previousGroups[i].average).toFixed(2))}));
}
