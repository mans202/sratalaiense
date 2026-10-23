import {evaluationCriteria,fieldPositions} from './evaluation-criteria';
export type EvaluationScoreInput={criterion:string;score:number};
export function validateEvaluationScores(value:unknown):value is EvaluationScoreInput[]{
 if(!Array.isArray(value)||value.length!==evaluationCriteria.length)return false;
 const criteria=new Set<string>(evaluationCriteria);
 const seen=new Set<string>();
 for(const score of value){
  if(!score||typeof score!=='object')return false;
  const item=score as Record<string,unknown>;
  if(typeof item.criterion!=='string'||!criteria.has(item.criterion)||seen.has(item.criterion)||!Number.isInteger(item.score)||Number(item.score)<1||Number(item.score)>5)return false;
  seen.add(item.criterion);
 }
 return seen.size===evaluationCriteria.length;
}
export function parseEvaluationBirthDate(value:unknown):Date|null|undefined{
 if(value===''||value===null||value===undefined)return null;
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return undefined;
 const date=new Date(value+'T12:00:00.000Z');
 if(Number.isNaN(date.getTime())||date.toISOString().slice(0,10)!==value||date.getTime()>Date.now())return undefined;
 return date;
}
export function validateEvaluationNotes(value:unknown){
 if(!value||typeof value!=='object')return false;
 const input=value as Record<string,unknown>;
 const keys=['observation','strengths','improvements','technicalDirector'];
 return keys.every(key=>typeof input[key]==='string'&&(input[key] as string).length<=3000)
  &&typeof input.position==='string'&&(input.position===''||fieldPositions.some(p=>p===input.position));
}

export function validateDraftScores(value:unknown):value is EvaluationScoreInput[]{
 if(!Array.isArray(value)||value.length>evaluationCriteria.length)return false;
 const criteria=new Set<string>(evaluationCriteria),seen=new Set<string>();
 for(const item of value){
  if(!item||typeof item!=='object')return false;
  const score=item as Record<string,unknown>;
  if(typeof score.criterion!=='string'||!criteria.has(score.criterion)||seen.has(score.criterion)||!Number.isInteger(score.score)||Number(score.score)<1||Number(score.score)>5)return false;
  seen.add(score.criterion);
 }
 return true;
}
