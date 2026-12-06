'use client';
import {useMemo,useState,type FormEvent} from 'react';
type Guardian={id:string;name:string|null;email:string};
type Team={id:string;name:string;season:string};
type Athlete={id:string;name:string;fullName?:string;displayName?:string|null;birthDate?:string|null;licenseNumber?:string|null;biography?:string|null;jerseyNumber?:number|null;photoDataUrl?:string|null;guardians?:{userId:string}[]};
export default function AthleteProfileEditor({athlete,guardians,teams,requireTeam,busy,canCreate,onSave,onNew}:{athlete:Athlete|null;guardians:Guardian[];teams:Team[];requireTeam:boolean;busy:boolean;canCreate:boolean;onSave:(data:unknown)=>Promise<boolean>;onNew:()=>void}){
 const [fullName,setFullName]=useState(athlete?.fullName||athlete?.name||'');
 const [displayName,setDisplayName]=useState(athlete?.displayName||'');
 const [teamId,setTeamId]=useState('');
 const [birthDate,setBirthDate]=useState(athlete?.birthDate?.slice(0,10)||'');
 const [licenseNumber,setLicenseNumber]=useState(athlete?.licenseNumber||'');
 const [biography,setBiography]=useState(athlete?.biography||'');
 const [jerseyNumber,setJerseyNumber]=useState(athlete?.jerseyNumber==null?'':String(athlete.jerseyNumber));
 const [photoDataUrl,setPhotoDataUrl]=useState<string|null>(athlete?.photoDataUrl||null);
 const [guardianIds,setGuardianIds]=useState<string[]>(athlete?.guardians?.map(g=>g.userId)||[]);
 const [photoError,setPhotoError]=useState('');
 const [guardianQuery,setGuardianQuery]=useState('');
 const [guardianFocused,setGuardianFocused]=useState(false);
 const selectedGuardians=useMemo(()=>guardianIds.map(id=>guardians.find(g=>g.id===id)).filter((g):g is Guardian=>Boolean(g)),[guardianIds,guardians]);
 const guardianMatches=useMemo(()=>{const q=guardianQuery.trim().toLocaleLowerCase('pt-PT');return q.length<2?[]:guardians.filter(g=>!guardianIds.includes(g.id)&&[g.name||'',g.email].join(' ').toLocaleLowerCase('pt-PT').includes(q)).slice(0,8)},[guardianQuery,guardians,guardianIds]);
 function addGuardian(id:string){setGuardianIds(old=>old.includes(id)?old:[...old,id]);setGuardianQuery('');setGuardianFocused(false)}
 function upload(file?:File){if(!file)return;setPhotoError('');if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>250000){setPhotoError('Fotografia inválida: utiliza JPG, PNG ou WebP até 250 KB.');return;}const reader=new FileReader();reader.onload=()=>{if(typeof reader.result==='string')setPhotoDataUrl(reader.result)};reader.onerror=()=>setPhotoError('Não foi possível ler a imagem.');reader.readAsDataURL(file);}
 async function submit(e:FormEvent){e.preventDefault();if(photoError||(!athlete&&requireTeam&&!teamId))return;await onSave({fullName,displayName,birthDate,licenseNumber,biography,jerseyNumber:jerseyNumber===''?null:Number(jerseyNumber),photoDataUrl,guardianIds,...(!athlete?{teamId:teamId||undefined}:{})});}
 return <section className="sports-panel sports-form-panel sports-athlete-editor"><div className="sports-panel-head"><h2>{athlete?'Ficha do atleta':'Registar atleta'}</h2>{athlete&&canCreate&&<button type="button" className="sports-action" onClick={onNew}>Novo atleta</button>}</div><p className="muted">Dados pessoais e desportivos para gestão interna do clube.</p>
 <form onSubmit={submit}><div className="sports-photo-field"><div className="sports-photo-preview">{photoDataUrl?<img src={photoDataUrl} alt="Fotografia do atleta"/>:<span aria-hidden="true">♙</span>}</div><label>Fotografia<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>upload(e.target.files?.[0])}/><small>JPG, PNG ou WebP · até 250 KB</small></label>{photoDataUrl&&<button type="button" className="sports-action" onClick={()=>setPhotoDataUrl(null)}>Remover</button>}</div>{photoError&&<p role="alert" className="sports-error">{photoError}</p>}
 <label>Nome completo<input required minLength={2} maxLength={120} value={fullName} onChange={e=>setFullName(e.target.value)} autoComplete="name"/><small>Nome oficial do atleta.</small></label>
 <label>Nome de utilização<input maxLength={120} value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="Nome habitual ou alcunha"/><small>Se ficar vazio, será apresentado o nome completo.</small></label>
 {!athlete&&<label>Associar ao escalão / equipa{requireTeam?' *':' (opcional)'}<select value={teamId} onChange={e=>setTeamId(e.target.value)} required={requireTeam}><option value="">{requireTeam?'Selecionar o teu escalão':'Sem escalão (associar mais tarde)'}</option>{teams.map(team=><option key={team.id} value={team.id}>{team.name} · {team.season}</option>)}</select></label>}
 <div className="sports-form-pair"><label>Data de nascimento<input type="date" max={new Date().toISOString().slice(0,10)} value={birthDate} onChange={e=>setBirthDate(e.target.value)}/></label><label>N.º de camisola<input type="number" min={0} max={99} value={jerseyNumber} onChange={e=>setJerseyNumber(e.target.value)}/></label></div>
 <label>Número de licença<input maxLength={60} value={licenseNumber} onChange={e=>setLicenseNumber(e.target.value)} placeholder="Licença federativa"/></label>
 <label>Biografia<textarea rows={4} maxLength={2000} value={biography} onChange={e=>setBiography(e.target.value)} placeholder="Percurso e características do atleta"/></label>
 <fieldset className="sports-guardian-field"><legend>Encarregado(s) de educação</legend>{guardians.length?<div className="sports-guardian-picker">
 <p className="sports-guardian-help">Pesquisa por nome ou email e associa um ou mais encarregados ao atleta.</p>
 {selectedGuardians.length>0&&<div className="sports-guardian-selected" aria-label="Encarregados associados">{selectedGuardians.map(g=><span className="sports-guardian-chip" key={g.id}><span>{g.name||g.email}</span><button type="button" aria-label={'Remover '+(g.name||g.email)} title="Remover associação" onClick={()=>setGuardianIds(old=>old.filter(id=>id!==g.id))}>×</button></span>)}</div>}
 <div className="sports-guardian-search"><label htmlFor="guardian-search">Adicionar encarregado</label><input id="guardian-search" type="search" autoComplete="off" placeholder="Escreve pelo menos 2 caracteres…" value={guardianQuery} onChange={e=>{setGuardianQuery(e.target.value);setGuardianFocused(true)}} onFocus={()=>setGuardianFocused(true)} onKeyDown={e=>{if(e.key==='Escape')setGuardianFocused(false);if(e.key==='Enter'&&guardianFocused&&guardianMatches.length){e.preventDefault();addGuardian(guardianMatches[0].id)}}} aria-describedby="guardian-search-help"/>
 {guardianFocused&&guardianQuery.trim().length>=2&&<div className="sports-guardian-results" role="group" aria-label="Sugestões de encarregados">{guardianMatches.length?guardianMatches.map(g=><button type="button" key={g.id} onClick={()=>addGuardian(g.id)}><strong>{g.name||g.email}</strong><small>{g.email}</small></button>):<p>Sem resultados disponíveis.</p>}</div>}
 <small id="guardian-search-help">{guardianIds.length} associado(s) · pesquisa por nome ou email</small></div></div>:<p className="muted">Sem encarregados registados. Cria primeiro o utilizador com perfil GUARDIAN.</p>}</fieldset>
 <button type="submit" disabled={busy||!!photoError}>{athlete?'Guardar ficha':'Registar atleta'}</button></form></section>;
}
