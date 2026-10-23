'use client';
import {useState,type FormEvent} from 'react';
type Guardian={id:string;name:string|null;email:string};
type Athlete={id:string;name:string;birthDate?:string|null;licenseNumber?:string|null;biography?:string|null;jerseyNumber?:number|null;photoDataUrl?:string|null;guardians?:{userId:string}[]};
export default function AthleteProfileEditor({athlete,guardians,busy,onSave,onNew}:{athlete:Athlete|null;guardians:Guardian[];busy:boolean;onSave:(data:unknown)=>Promise<boolean>;onNew:()=>void}){
 const [name,setName]=useState(athlete?.name||'');
 const [birthDate,setBirthDate]=useState(athlete?.birthDate?.slice(0,10)||'');
 const [licenseNumber,setLicenseNumber]=useState(athlete?.licenseNumber||'');
 const [biography,setBiography]=useState(athlete?.biography||'');
 const [jerseyNumber,setJerseyNumber]=useState(athlete?.jerseyNumber==null?'':String(athlete.jerseyNumber));
 const [photoDataUrl,setPhotoDataUrl]=useState<string|null>(athlete?.photoDataUrl||null);
 const [guardianIds,setGuardianIds]=useState<string[]>(athlete?.guardians?.map(g=>g.userId)||[]);
 const [photoError,setPhotoError]=useState('');
 const [uploading,setUploading]=useState(false);
 const [photoPreview,setPhotoPreview]=useState<string|null>(null);
 async function upload(file?:File){if(!file)return;setPhotoError('');if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2_000_000){setPhotoError('Utiliza JPG, PNG ou WebP até 2 MB.');return;}setUploading(true);try{const form=new FormData();form.append('file',file);const response=await fetch('/api/admin/athlete-photo',{method:'POST',body:form});const result=await response.json();if(!response.ok||!result.url)throw new Error(result.error||'Erro no upload.');setPhotoDataUrl(result.url);const reader=new FileReader();reader.onload=()=>{if(typeof reader.result==='string')setPhotoPreview(reader.result)};reader.readAsDataURL(file);}catch(error){setPhotoError(error instanceof Error?error.message:'Erro no upload.')}finally{setUploading(false)}}
 async function submit(e:FormEvent){e.preventDefault();if(photoError||uploading)return;await onSave({name,birthDate,licenseNumber,biography,jerseyNumber:jerseyNumber===''?null:Number(jerseyNumber),photoDataUrl,guardianIds});}
 return <section className="sports-panel sports-form-panel sports-athlete-editor"><div className="sports-panel-head"><h2>{athlete?'Ficha do atleta':'Registar atleta'}</h2>{athlete&&<button type="button" className="sports-action" onClick={onNew}>Novo atleta</button>}</div><p className="muted">Dados pessoais e desportivos para gestão interna do clube.</p>
 <form onSubmit={submit}><div className="sports-photo-field"><div className="sports-photo-preview">{photoDataUrl?<img src={photoPreview|| (athlete?.id&&photoDataUrl===athlete.photoDataUrl?`/api/athlete-photo?id=${encodeURIComponent(athlete.id)}`:photoDataUrl?.includes(".private.blob.")?"/api/athlete-photo?id="+encodeURIComponent(athlete?.id||""):photoDataUrl)} alt="Fotografia do atleta"/>:<span aria-hidden="true">♙</span>}</div><label>Fotografia<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>upload(e.target.files?.[0])}/><small>JPG, PNG ou WebP · até 2 MB</small></label>{photoDataUrl&&<button type="button" className="sports-action" onClick={()=>{setPhotoDataUrl(null);setPhotoPreview(null)}}>Remover</button>}</div>{photoError&&<p role="alert" className="sports-error">{photoError}</p>}
 <label>Nome completo<input required minLength={2} maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label>
 <div className="sports-form-pair"><label>Data de nascimento<input type="date" max={new Date().toISOString().slice(0,10)} value={birthDate} onChange={e=>setBirthDate(e.target.value)}/></label><label>N.º de camisola<input type="number" min={0} max={99} value={jerseyNumber} onChange={e=>setJerseyNumber(e.target.value)}/></label></div>
 <label>Número de licença<input maxLength={60} value={licenseNumber} onChange={e=>setLicenseNumber(e.target.value)} placeholder="Licença federativa"/></label>
 <label>Biografia<textarea rows={4} maxLength={2000} value={biography} onChange={e=>setBiography(e.target.value)} placeholder="Percurso e características do atleta"/></label>
 <fieldset className="sports-guardian-field"><legend>Encarregado(s) de educação</legend>{guardians.length?guardians.map(g=><label className="sports-guardian-option" key={g.id}><input type="checkbox" checked={guardianIds.includes(g.id)} onChange={e=>setGuardianIds(old=>e.target.checked?[...old,g.id]:old.filter(x=>x!==g.id))}/><span>{g.name||g.email}<small>{g.email}</small></span></label>):<p className="muted">Sem encarregados registados. Cria primeiro o utilizador com perfil GUARDIAN.</p>}</fieldset>
 <button type="submit" disabled={busy||uploading||!!photoError}>{uploading?'A carregar fotografia…':athlete?'Guardar ficha':'Registar atleta'}</button></form></section>;
}
