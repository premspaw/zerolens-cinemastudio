import React, { useEffect, useRef } from 'react';
import { StudioIcon } from './StudioIcon';
import { visibleStudioItems } from './studioItems';
import { useAppStore } from '../../store';

const primary = ['edits', 'ai', 'studio', 'image', 'templates'];

export function MobileNav({ activeTab, setActiveTab }) {
  const sheet = useRef(null);
  const userProfile = useAppStore((state) => state.userProfile);
  const storeIsAdmin = useAppStore((state) => state.isAdmin);
  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.endsWith('.local'));
  const isAdmin = Boolean(
    storeIsAdmin ||
      userProfile?.role === 'admin' ||
      userProfile?.email === 'premspaw@gmail.com' ||
      isLocalhost
  );

  const items = visibleStudioItems(isAdmin);
  const more = [
    ...items.filter(item => !primary.includes(item.id)),
    { id: 'settings', label: 'Settings' },
  ];
  const current = more.find(item => item.id === activeTab);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)');
    const close = () => sheet.current?.close();
    desktop.addEventListener('change', close);
    return () => desktop.removeEventListener('change', close);
  }, []);

  function destination({ id, label, shortLabel }, compact) {
    return (
      <button key={id} type="button" className="zl-nav-item"
        aria-label={label} aria-current={activeTab === id ? 'page' : undefined}
        onClick={() => {
          sheet.current?.close();
          setActiveTab(id);
        }}>
        <StudioIcon name={id} active={activeTab === id} className="size-[26px]" />
        {compact ? shortLabel : label}
      </button>
    );
  }

  return (
    <nav aria-label="Mobile navigation" className="zl-mobile md:hidden fixed bottom-0 inset-x-0 z-[100]">
      <div className="grid grid-cols-6">
        {primary.map(id => destination(items.find(item => item.id === id), true))}
        <button type="button" className="zl-nav-item" aria-haspopup="dialog"
          data-selected={!!current} aria-label={current ? 'More, current page ' + current.label : 'More'}
          onClick={() => sheet.current?.showModal()}>
          <StudioIcon name="more" active={!!current} className="size-[26px]" />
          More
        </button>
      </div>
      <dialog ref={sheet} aria-label="More tools" onClick={e => {
        if (e.target === sheet.current) sheet.current.close();
      }}>
        <div className="p-3">
          <div className="flex justify-between items-center pl-2 font-semibold">
            More tools
            <button type="button" className="size-11 text-xl" aria-label="Close tools"
              onClick={() => sheet.current.close()}>×</button>
          </div>
          <div className="grid grid-cols-3 gap-1">{more.map(item => destination(item, false))}</div>
        </div>
      </dialog>
    </nav>
  );
}
