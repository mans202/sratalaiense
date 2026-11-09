'use client';
import {evaluationGroupAverages} from '../../lib/evaluation-analytics';
type Score={criterion:string;score:number};
export default function EvaluationRadar({scores,compact=false}:{scores:Score[];compact?:boolean}){
 const groups=evaluationGroupAverages(scores);
 const point=(i:number,v:number)=>{const a=-Math.PI/2+i*Math.PI*2/5;return [150+105*Math.cos(a)*v/5,150+105*Math.sin(a)*v/5]};
 const polygon=(v:number[])=>v.map((n,i)=>point(i,n).join(',')).join(' ');
 return <section className={`evaluation-radar-panel${compact?" evaluation-radar-compact":""}`} aria-label="Perfil das cinco competências"><h3>Perfil de competências</h3><div className="evaluation-radar-layout">
 <svg viewBox="0 0 300 300" className="evaluation-radar" role="img" aria-label="Gráfico radar das cinco competências numa escala de 1 a 5">
 {[1,2,3,4,5].map(n=><polygon key={n} points={polygon(groups.map(()=>n))} fill="none" stroke="#bdd3c5"/>)}
 {groups.map((g,i)=><line key={g.title} x1="150" y1="150" x2={point(i,5)[0]} y2={point(i,5)[1]} stroke="#bdd3c5"/>)}
 <polygon points={polygon(groups.map(g=>g.average??0))} fill="#14814a" fillOpacity=".2" stroke="#08743b" strokeWidth="3"/>
 </svg><table><thead><tr><th>Competência</th><th>Média</th></tr></thead><tbody>{groups.map(g=><tr key={g.title}><th scope="row">{g.title.replace('Competências ','')}</th><td>{g.average===null?'—':g.average.toFixed(2)} / 5 ({g.answered}/{g.total})</td></tr>)}</tbody></table></div>
 <p className="muted">As médias incluem apenas critérios preenchidos.</p></section>;
}
