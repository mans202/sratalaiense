'use client';
import {fieldPositions} from '../../lib/evaluation-criteria';
const spots=[
 {name:'Guarda-redes',x:50,y:88},{name:'Defesa esquerdo',x:19,y:68},{name:'Defesa central',x:50,y:71},{name:'Defesa direito',x:81,y:68},
 {name:'Médio defensivo',x:50,y:55},{name:'Médio centro',x:50,y:43},{name:'Médio ofensivo',x:50,y:30},
 {name:'Extremo esquerdo',x:18,y:20},{name:'Extremo direito',x:82,y:20},{name:'Avançado',x:50,y:12}
] as const;
export default function PositionPitch({value,onChange}:{value:string;onChange:(value:string)=>void}){
 return <fieldset className="pitch-fieldset"><legend>Posição habitual em campo <span className="muted">(opcional)</span></legend>
 <p className="muted">Seleciona a posição no campo ou utiliza a lista abaixo. Esquema ilustrativo, não representa uma formação tática.</p>
 <div className="pitch-layout"><div className="pitch" role="group" aria-label="Posições no campo de futebol">
 <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><rect x="2" y="2" width="96" height="96" rx="3" fill="none" stroke="white" strokeWidth="1.2"/><path d="M2 50H98" stroke="white" strokeWidth="1.2"/><circle cx="50" cy="50" r="13" stroke="white" strokeWidth="1.2" fill="none"/><rect x="25" y="2" width="50" height="16" stroke="white" fill="none"/><rect x="25" y="82" width="50" height="16" stroke="white" fill="none"/><circle cx="50" cy="50" r="1.4" fill="white"/></svg>
 {spots.map(s=><button key={s.name} type="button" title={s.name} aria-label={s.name} aria-pressed={value===s.name} className={value===s.name?'pitch-dot selected':'pitch-dot'} style={{left:s.x+'%',top:s.y+'%'}} onClick={()=>onChange(value===s.name?'':s.name)}>{s.name==='Guarda-redes'?'GR':s.name==='Avançado'?'AV':s.name==='Médio centro'?'MC':s.name==='Médio ofensivo'?'MO':s.name==='Médio defensivo'?'MD':s.name==='Defesa central'?'DC':s.name==='Defesa esquerdo'?'DE':s.name==='Defesa direito'?'DD':s.name==='Extremo esquerdo'?'EE':'ED'}</button>)}</div>
 <div className="pitch-legend"><label htmlFor="player-position">Posição selecionada</label><select id="player-position" value={value} onChange={e=>onChange(e.target.value)}><option value="">Não indicada</option>{fieldPositions.map(p=><option key={p} value={p}>{p}</option>)}</select><p role="status">{value||'Seleciona um marcador no campo.'}</p></div></div></fieldset>;
}
