'use client';
import {fieldPositions} from '../../lib/evaluation-criteria';
import type {EvaluationFieldFormat} from '../../lib/evaluation-position';

const spotMap:Record<string,{x:number;y:number;short:string}>={
 'Guarda-redes':{x:50,y:88,short:'GR'},
 'Defesa esquerdo':{x:18,y:67,short:'DE'},
 'Defesa central':{x:50,y:72,short:'DC'},
 'Defesa direito':{x:82,y:67,short:'DD'},
 'Médio defensivo':{x:50,y:58,short:'MD'},
 'Médio centro':{x:50,y:44,short:'MC'},
 'Médio ofensivo':{x:50,y:30,short:'MO'},
 'Extremo esquerdo':{x:18,y:20,short:'EE'},
 'Extremo direito':{x:82,y:20,short:'ED'},
 'Avançado':{x:50,y:12,short:'AV'}
};
const positionsByFormat:Record<EvaluationFieldFormat,readonly string[]>={
 FUTEBOL_11:fieldPositions,
 FUTEBOL_7:['Guarda-redes','Defesa esquerdo','Defesa central','Defesa direito','Médio centro','Médio ofensivo','Extremo esquerdo','Extremo direito','Avançado'],
 FUTEBOL_5:['Guarda-redes','Defesa central','Médio centro','Extremo esquerdo','Extremo direito','Avançado']
};
const labels:Record<EvaluationFieldFormat,string>={FUTEBOL_11:'Futebol 11',FUTEBOL_7:'Futebol 7',FUTEBOL_5:'Futebol 5'};
export default function PositionPitch({value,onChange,fieldFormat,onFieldFormatChange}:{value:string[];onChange:(value:string[])=>void;fieldFormat:EvaluationFieldFormat;onFieldFormatChange:(value:EvaluationFieldFormat)=>void}){
 function toggle(position:string){onChange(value.includes(position)?value.filter(item=>item!==position):[...value,position]);}
 const available=positionsByFormat[fieldFormat];
 return <fieldset className="pitch-fieldset"><legend>Posições habituais em campo <span className="muted">(podes selecionar várias)</span></legend>
 <div className="pitch-model-select"><label htmlFor="evaluation-field-format">Modelo de campo</label><select id="evaluation-field-format" value={fieldFormat} onChange={e=>onFieldFormatChange(e.target.value as EvaluationFieldFormat)}>{(Object.keys(labels) as EvaluationFieldFormat[]).map(format=><option key={format} value={format}>{labels[format]}</option>)}</select></div>
 <p className="muted">Seleciona uma ou várias posições no campo ou na lista. O esquema adapta-se ao modelo de futebol escolhido.</p>
 <div className="pitch-layout"><div className={'pitch pitch-'+fieldFormat.toLowerCase()} role="group" aria-label={'Posições disponíveis em campo de '+labels[fieldFormat]}>
 <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><rect x="2" y="2" width="96" height="96" rx="3" fill="none" stroke="white" strokeWidth="1.2"/><path d="M2 50H98" stroke="white" strokeWidth="1.2"/><circle cx="50" cy="50" r="13" stroke="white" strokeWidth="1.2" fill="none"/><rect x="25" y="2" width="50" height="16" stroke="white" fill="none"/><rect x="25" y="82" width="50" height="16" stroke="white" fill="none"/><circle cx="50" cy="50" r="1.4" fill="white"/></svg>
 {available.map(name=>{const spot=spotMap[name];return <button key={name} type="button" title={name} aria-label={name} aria-pressed={value.includes(name)} className={value.includes(name)?'pitch-dot selected':'pitch-dot'} style={{left:spot.x+'%',top:spot.y+'%'}} onClick={()=>toggle(name)}>{spot.short}</button>})}</div>
 <div className="pitch-legend"><strong>Posições selecionadas ({value.length})</strong><div className="pitch-position-options">{available.map(name=><label key={name}><input type="checkbox" checked={value.includes(name)} onChange={()=>toggle(name)}/><span>{name}</span></label>)}</div>{value.length>0&&<button type="button" className="pitch-clear" onClick={()=>onChange([])}>Limpar posições</button>}<p role="status">{value.length?value.join(', '):'Nenhuma posição selecionada.'}</p></div></div></fieldset>;
}
