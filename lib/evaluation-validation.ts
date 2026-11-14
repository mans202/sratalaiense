import {evaluationCriteria,fieldPositions,legacyCombinedMotorCriterion} from './evaluation-criteria';
export type EvaluationScoreInput={criterion:string;score:number};
const currentCriteria=new Set<string>(evaluationCriteria);
const acceptedCriteria=new Set<string>([...evaluationCriteria,legacyCombinedMotorCriterion]);
const legacyCompleteCriteria=new Set<string>([
 ...evaluationCriteria.filter(c=>c!=='Velocidade de deslocamento'&&c!=='Coordenação de movimentos'),
 legacyCombinedMotorCriterion,
]);
function validScoreItems(value:unknown,allowed:Set<string>,max:number):value is EvaluationScoreInput[]{
 if(!Array.isArray(value)||value.length>max)return false;
 const seen=new Set<string>();
 for(const score of value){
  if(!score||typeof score!=='object')return false;
  const item=score as Record<string,unknown>;
  if(typeof item.criterion!=='string'||!allowed.has(item.criterion)||seen.has(item.criterion)||!Number.isInteger(item.score)||Number(item.score)<1||Number(item.score)>5)return false;
  seen.add(item.criterion);
 }
 return true;
}
export function validateEvaluationScores(value:unknown):value is EvaluationScoreInput[]{
 if(!Array.isArray(value))return false;
 if(validScoreItems(value,acceptedCriteria,evaluationCriteria.length+1)){
  const seen=new Set(value.map(item=>item.criterion));
  const hasAllCurrent=[...currentCriteria].every(criterion=>seen.has(criterion));
  if(hasAllCurrent&&(seen.size===evaluationCriteria.length||seen.size===evaluationCriteria.length+1))return true;
 }
 return value.length===legacyCompleteCriteria.size&&validScoreItems(value,legacyCompleteCriteria,legacyCompleteCriteria.size)
  &&new Set(value.map(item=>item.criterion)).size===legacyCompleteCriteria.size;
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
 return validScoreItems(value,acceptedCriteria,evaluationCriteria.length+1);
}
