'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function ActiveNavLink({href, icon, label}: {href:string;icon:string;label:string}) {
 const pathname = usePathname();
 const active = pathname === href || (href !== '/' && pathname.startsWith(href + '/'));
 return <Link href={href} className={'sidebar-link' + (active ? ' sidebar-link-active' : '')} aria-current={active ? 'page' : undefined}>
  <span className="sidebar-icon" aria-hidden="true">{icon}</span><span>{label}</span>
 </Link>;
}
