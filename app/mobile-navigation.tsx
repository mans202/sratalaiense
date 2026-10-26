'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

export default function MobileNavigation() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 700px)');
    const onViewportChange = () => { if (!media.matches) setOpen(false); };
    media.addEventListener('change', onViewportChange);
    return () => media.removeEventListener('change', onViewportChange);
  }, []);
  useEffect(() => {
    const sidebar = document.getElementById('sra-mobile-navigation');
    if (!sidebar) return;
    sidebar.classList.toggle('mobile-nav-open', open);
    const media = window.matchMedia('(max-width: 700px)');
    const syncVisibility = () => sidebar.setAttribute('aria-hidden', media.matches && !open ? 'true' : 'false');
    syncVisibility();
    media.addEventListener('change', syncVisibility);
    if (open) {
      wasOpen.current = true;
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const firstLink = sidebar.querySelector<HTMLElement>('a');
      firstLink?.focus();
      return () => { document.body.style.overflow = previousOverflow; media.removeEventListener('change', syncVisibility); };
    }
    if (wasOpen.current) {
      toggleRef.current?.focus();
      wasOpen.current = false;
    }
    return () => media.removeEventListener('change', syncVisibility);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const sidebar = document.getElementById('sra-mobile-navigation');
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
      if (event.key !== 'Tab' || !sidebar) return;
      const focusables = [...sidebar.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')];
      if (!focusables.length) return;
      const first = focusables[0], last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return <>
    <div className="mobile-nav-bar">
      <span className="mobile-nav-title">SR Atalaiense</span>
      <button ref={toggleRef} type="button" className="mobile-nav-toggle" aria-expanded={open} aria-controls="sra-mobile-navigation" aria-label={open ? 'Fechar menu' : 'Abrir menu'} onClick={() => setOpen(value => !value)}>
        <span aria-hidden="true">{open ? '✕' : '☰'}</span><span>{open ? 'Fechar' : 'Menu'}</span>
      </button>
    </div>
    {open && <button type="button" className="mobile-nav-backdrop" aria-label="Fechar menu de navegação" onClick={() => setOpen(false)} />}
  </>;
}
