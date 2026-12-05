import { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { collection, doc, getDoc, onSnapshot, query, where } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, db } from '../firebase';
import { markNotifRead, notifTarget } from '../lib/fs';
import { alarm } from '../lib/sound';
import { fmtDT } from '../lib/format';
import type { Notif } from '../lib/types';
import { toast } from './Toaster';

/** Bell with a live unread count, an alarm for each new notification, and a list that opens the right page when tapped. */
export default function NotificationBell({ onOpen }: { onOpen: () => void }) {
  const [items, setItems] = useState<Notif[]>([]);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let stopNotifications: (() => void) | undefined;
    let cancelled = false;
    const stopAuth = onAuthStateChanged(auth, (user) => {
      stopNotifications?.();
      stopNotifications = undefined;
      setItems([]);
      if (!user) return;
      getDoc(doc(db, 'users', user.uid)).then((snap) => {
        if (cancelled) return;
        const role = snap.data()?.role;
        const targets = [user.uid, role ? `role:${role}` : ''].filter(Boolean);
        let first = true;
        stopNotifications = onSnapshot(
          query(collection(db, 'notifications'), where('to', 'in', targets)),
          (s) => {
            setItems(s.docs.map((d) => ({ id: d.id, ...d.data() } as Notif)).sort((a, b) => b.createdAt - a.createdAt));
            if (!first) {
              // ring only for notifications that arrived just now (not for the first load)
              s.docChanges().filter((c) => c.type === 'added' && !c.doc.data().read && !c.doc.metadata.hasPendingWrites).forEach((c) => {
                toast(String(c.doc.data().title || 'New notification'), 'info');
                alarm();
              });
            }
            first = false;
          },
          () => setItems([]),
        );
      }).catch(() => setItems([]));
    });
    return () => { cancelled = true; stopNotifications?.(); stopAuth(); };
  }, []);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);

  const unread = items.filter((n) => !n.read);
  const go = (n: Notif) => {
    setOpen(false);
    if (!n.read) markNotifRead(n.id).catch(() => undefined);
    window.dispatchEvent(new CustomEvent('mhd:navigate', { detail: notifTarget(n) }));
  };

  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen((v) => !v)} title="Notifications" aria-expanded={open} aria-label={unread.length ? `Notifications, ${unread.length} unread` : 'Notifications'} className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-active hover:text-heading">
        <Bell className="h-[18px] w-[18px]" strokeWidth={1.6} />
        {unread.length > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-gold px-1 text-[10px] font-extrabold text-black ring-2 ring-surface">{unread.length > 99 ? '99+' : unread.length}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-50 w-[320px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg border border-line bg-surface shadow-xl">
          <div className="max-h-[340px] overflow-y-auto">
            {unread.length === 0 && <p className="p-6 text-center text-[12.5px] text-muted">You are all caught up.</p>}
            {unread.slice(0, 8).map((n) => (
              <button key={n.id} onClick={() => go(n)} className="block w-full border-b border-line px-4 py-3 text-left hover:bg-active">
                <p className="text-[13px] font-semibold text-ink">{n.title}</p>
                <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-muted">{n.body}</p>
                <p className="mt-1 text-[11px] text-ghost">{fmtDT(n.createdAt)}</p>
              </button>
            ))}
          </div>
          <button onClick={() => { setOpen(false); onOpen(); }} className="w-full bg-app px-4 py-2.5 text-[12.5px] font-semibold text-primary-ink hover:underline">View all notifications</button>
        </div>
      )}
    </div>
  );
}
