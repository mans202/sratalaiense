'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function ActiveNavLink({href, icon, label}: {href:string;icon:string;label:string}) {
 const pathname = usePathname();
 // Only the exact destination represents the current page; prefix matching
 // incorrectly marks both /financeiro and /financeiro/relatorios as current.
 const normalize = (path: string) => path.length > 1 ? path.replace(/\/+$/, '') : path;
 const active = normalize(pathname) === normalize(href);
 return <Link href={href} className={'sidebar-link' + (active ? ' sidebar-link-active' : '')} aria-current={active ? 'page' : undefined}>
  <span className="sidebar-icon" aria-hidden="true">{icon}</span><span>{label}</span>
 </Link>;
}
