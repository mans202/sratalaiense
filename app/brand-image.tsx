'use client';
import {useState} from 'react';
type Props={kind:'club'|'sponsor';className?:string;size?:number};
export default function BrandImage({kind,className,size=72}:Props){
 const [failed,setFailed]=useState(false);
 const club=kind==='club';
 const src=club?'/brand-sra-official.jpg':'/sponsor-new-game.jpg';
 const alt=club?'Emblema da Sociedade Recreativa Atalaiense':'Logótipo do patrocinador New Game';
 if(failed)return <span className={['brand-image-fallback',club?'brand-image-club':'brand-image-sponsor',className||''].join(' ')} style={{width:size,height:size}} role="img" aria-label={alt}>{club?<><strong>SR</strong><small>ATALAIENSE</small></>:<><strong>NEW</strong><small>GAME</small></>}</span>;
 return <img className={className} src={src} alt={alt} width={size} height={size} onError={()=>setFailed(true)} style={{objectFit:'contain'}}/>;
}
