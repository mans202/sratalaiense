'use client';

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type QuickLink = { href: string; label: string; section: string };

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-PT").trim();
}

export default function NavigationCommand({ items }: { items: QuickLink[] }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const results = useMemo(() => {
    const term = normalize(query);
    const matches = term
      ? items.filter(item => normalize(item.label + " " + item.section + " " + item.href).includes(term))
      : items;
    return matches.slice(0, 9);
  }, [items, query]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setQuery("");
        setActiveIndex(0);
        setOpen(true);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) {
      dialog.showModal();
      inputRef.current?.focus();
    } else if (!open && dialog?.open) {
      dialog.close();
    }
  }, [open]);

  function close() {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
  }

  function handleSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "ArrowDown" && results.length) {
      event.preventDefault();
      setActiveIndex(index => (index + 1) % results.length);
    } else if (event.key === "ArrowUp" && results.length) {
      event.preventDefault();
      setActiveIndex(index => (index - 1 + results.length) % results.length);
    } else if (event.key === "Enter" && results[activeIndex]) {
      event.preventDefault();
      const selected = results[activeIndex];
      close();
      router.push(selected.href);
    }
  }

  return (
    <>
      <button
        type="button"
        className="nav-command-trigger"
        aria-labelledby="nav-command-trigger-label nav-command-trigger-shortcut"
        aria-keyshortcuts="Control+K Meta+K"
        aria-haspopup="dialog"
        aria-controls="sra-navigation-command"
        onClick={() => { setQuery(""); setActiveIndex(0); setOpen(true); }}
      >
        <span aria-hidden="true">⌕</span>
        <span id="nav-command-trigger-label" className="nav-command-trigger-label">Ir para</span>
        <kbd id="nav-command-trigger-shortcut">Ctrl/⌘ K</kbd>
      </button>
      <dialog
        ref={dialogRef}
        id="sra-navigation-command"
        className="nav-command-dialog"
        aria-labelledby="nav-command-title"
        onClose={() => setOpen(false)}
      >
        <section className="nav-command-panel">
          <h2 id="nav-command-title" className="visually-hidden">Navegação rápida</h2>
          <label className="visually-hidden" htmlFor="nav-command-search">Pesquisar páginas da plataforma</label>
          <div className="nav-command-search">
            <span aria-hidden="true">⌕</span>
            <input
              ref={inputRef}
              id="nav-command-search"
              type="search"
              autoComplete="off"
              placeholder="Pesquisar páginas, por exemplo “treinos”…"
              value={query}
              onChange={event => { setQuery(event.target.value); setActiveIndex(0); }}
              onKeyDown={handleSearchKeyDown}
            />
            <kbd>Esc</kbd>
          </div>
          <p className="nav-command-caption">Acede diretamente às páginas disponíveis para o teu perfil.</p>
          {results.length ? (
            <ul className="nav-command-results">
              {results.map((item, index) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={"nav-command-result" + (activeIndex === index ? " is-active" : "")}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={close}
                  >
                    <span className="nav-command-result-icon" aria-hidden="true">↗</span>
                    <span className="nav-command-result-copy">
                      <strong>{item.label}</strong>
                      <small>{item.section}</small>
                    </span>
                    {activeIndex === index && <kbd aria-hidden="true">↵</kbd>}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="nav-command-empty">Não encontrei páginas para “{query}”. Tenta outro termo.</p>
          )}
          <div className="nav-command-footer" aria-live="polite">
            {results.length} {results.length === 1 ? "destino" : "destinos"}
            <span><kbd>↑</kbd><kbd>↓</kbd> navegar <kbd>Enter</kbd> abrir</span>
          </div>
        </section>
      </dialog>
    </>
  );
}
