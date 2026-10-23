'use client';
import {useEffect,useRef,useState} from 'react';

declare global { interface Window { grecaptcha?: {render:(container:HTMLElement,options:{sitekey:string;callback:(token:string)=>void;'expired-callback':()=>void;'error-callback':()=>void})=>number;reset:(id:number)=>void};onSraRecaptchaReady?:()=>void } }
const siteKey=process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY||'';
export default function Recaptcha({onChange}:{onChange:(token:string)=>void}){
 const container=useRef<HTMLDivElement>(null),widget=useRef<number|null>(null);
 const [error,setError]=useState(!siteKey);
 useEffect(()=>{
  if(!siteKey)return;
  let active=true;
  const render=()=>{if(!active||!container.current||!window.grecaptcha||widget.current!==null)return;widget.current=window.grecaptcha.render(container.current,{sitekey:siteKey,callback:onChange,'expired-callback':()=>onChange(''),'error-callback':()=>{onChange('');setError(true)}})};
  window.onSraRecaptchaReady=render;
  if(window.grecaptcha)render();
  else if(!document.querySelector('script[data-sra-recaptcha]')){const script=document.createElement('script');script.src='https://www.google.com/recaptcha/api.js?onload=onSraRecaptchaReady&render=explicit';script.async=true;script.defer=true;script.dataset.sraRecaptcha='true';script.onerror=()=>setError(true);document.head.appendChild(script)}
  return()=>{active=false;if(window.onSraRecaptchaReady===render)delete window.onSraRecaptchaReady};
 },[onChange]);
 return <div><div ref={container}/>{error&&<p role="alert" className="sra-status" data-variant="error">Não foi possível carregar a verificação de segurança. Tente novamente mais tarde.</p>}</div>;
}
