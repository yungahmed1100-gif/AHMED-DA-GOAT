import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Menu, X } from 'lucide-react';
import { siteConfig } from '../config/site.config';

const HISTORY_MARK = 'menu';

/**
 * The menu on phones. Its button stays in the corner of the screen. The menu is a dialog, so the browser keeps
 * the focus inside and closes it with Escape. Opening it adds a step to the history, so going back closes it too.
 */
export function MobileMenu() {
  const { nav, cta } = siteConfig;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    const wide = window.matchMedia('(min-width: 860px) and (min-height: 500px)');
    const close = () => dialog?.close();
    window.addEventListener('popstate', close);
    wide.addEventListener('change', close);
    return () => {
      window.removeEventListener('popstate', close);
      wide.removeEventListener('change', close);
    };
  }, []);

  const open = () => {
    history.pushState({ [HISTORY_MARK]: true }, '');
    dialogRef.current?.showModal();
    setIsOpen(true);
  };

  /** Closed by a button or Escape: the step that opening added has to go again. */
  const handleClose = () => {
    setIsOpen(false);
    if (history.state?.[HISTORY_MARK]) history.back();
  };

  /** The link takes the place of that step, so going back from a section leads to where the visitor was. */
  const follow = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const { hash } = event.currentTarget;
    history.replaceState(null, '');
    dialogRef.current?.close();
    window.location.replace(hash);
  };

  return (
    <nav aria-label="Menu" className="desk:hidden">
      <button type="button" onClick={open} aria-label="Open the menu" aria-haspopup="dialog" aria-expanded={isOpen} className="menu-button">
        <Menu aria-hidden="true" className="h-6 w-6" />
      </button>
      <dialog ref={dialogRef} onClose={handleClose} aria-label="Menu" className="menu-sheet">
        <button type="button" onClick={() => dialogRef.current?.close()} aria-label="Close the menu" className="menu-button">
          <X aria-hidden="true" className="h-6 w-6" />
        </button>
        <ul className="menu-links">
          {nav.map(({ label, href }) => (
            <li key={href}>
              <a href={href} onClick={follow}>{label}</a>
            </li>
          ))}
        </ul>
        <a href={cta.href} onClick={follow} className="pill pill-solid self-start">{cta.label}</a>
      </dialog>
    </nav>
  );
}
