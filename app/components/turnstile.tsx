'use client';
import {useEffect,useRef,useState} from 'react';
declare global {interface Window {turnstile?:{render:(element:HTMLElement,options:{sitekey:string;action?:string;callback:(token:string)=>void;'expired-callback':()=>void;'error-callback':()=>void})=>string;remove:(id:string)=>void;reset:(id:string)=>void};onSraTurnstileReady?:()=>void}}
const siteKey=process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY||'';
export default function Turnstile({onChange,resetSignal=0}:{onChange:(token:string)=>void;resetSignal?:number}){
 const holder=useRef<HTMLDivElement>(null),widget=useRef<string|null>(null),callback=useRef(onChange);
 const [error,setError]=useState(!siteKey);
 useEffect(()=>{callback.current=onChange},[onChange]);
 useEffect(()=>{if(resetSignal>0&&widget.current!==null&&window.turnstile){callback.current('');window.turnstile.reset(widget.current)}},[resetSignal]);
 useEffect(()=>{
  if(!siteKey)return;
  let active=true;
  const render=()=>{if(!active||!holder.current||!window.turnstile||widget.current!==null)return;widget.current=window.turnstile.render(holder.current,{sitekey:siteKey,action:window.location.pathname==='/login'?'login':'password_reset',callback:token=>callback.current(token),'expired-callback':()=>callback.current(''),'error-callback':()=>{callback.current('');setError(true)}})};
  window.onSraTurnstileReady=render;
  if(window.turnstile)render();
  else if(!document.querySelector('script[data-sra-turnstile]')){const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onSraTurnstileReady&render=explicit';script.async=true;script.defer=true;script.dataset.sraTurnstile='true';script.onerror=()=>setError(true);document.head.appendChild(script)}
  return()=>{active=false;if(widget.current!==null&&window.turnstile){window.turnstile.remove(widget.current);widget.current=null}if(window.onSraTurnstileReady===render)delete window.onSraTurnstileReady};
 },[]);
 return <div><div ref={holder}/>{error&&<p role="alert" className="sra-status" data-variant="error">Não foi possível carregar a verificação de segurança. Tente novamente mais tarde.</p>}</div>;
}
