'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

export default function MobileNavigation() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    const sidebar = document.getElementById('sra-mobile-navigation');
    if (!sidebar) return;
    sidebar.classList.toggle('mobile-nav-open', open);
    return () => sidebar.classList.remove('mobile-nav-open');
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onEscape);
    return () => document.removeEventListener('keydown', onEscape);
  }, [open]);
  return <div className="mobile-nav-bar">
    <span className="mobile-nav-title">SR Atalaiense</span>
    <button type="button" className="mobile-nav-toggle" aria-expanded={open} aria-controls="sra-mobile-navigation" aria-label={open ? 'Fechar menu' : 'Abrir menu'} onClick={() => setOpen(!open)}>
      <span aria-hidden="true">{open ? '✕' : '☰'}</span><span>{open ? 'Fechar' : 'Menu'}</span>
    </button>
  </div>;
}
