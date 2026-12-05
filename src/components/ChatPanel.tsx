import { useEffect, useRef, useState } from 'react';
import { Phone, Send } from 'lucide-react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../firebase';
import type { MhdUser, ChatMessage, Role } from '../lib/types';
import { telLink } from '../lib/format';
import { ensureThread, sendChatMessage, threadId } from '../lib/fs';
import { toast } from './Toaster';

/** One-to-one chat between two accounts, stored under threads/<uidA>_<uidB>/m. */
export default function ChatPanel({ me, other }: { me: MhdUser; other: { id: string; name: string; phone?: string; role: Role } }) {
  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void ensureThread(me.id, other.id);
    return onSnapshot(query(collection(db, 'threads', threadId(me.id, other.id), 'm'), orderBy('at')),
      (s) => setMsgs(s.docs.map((d) => ({ id: d.id, ...d.data() } as ChatMessage))), () => setMsgs([]));
  }, [me.id, other.id]);

  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [msgs.length]);

  const send = async () => {
    const m = text.trim();
    if (!m) return;
    setText('');
    try { await sendChatMessage(me, other.id, m, other.role); }
    catch { setText(m); toast('Could not send message', 'err'); }
  };

  const tel = telLink(other.phone);
  return (
    <section className="card p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="font-semibold text-heading">Chat with {other.name}</h3>
        {tel && <a href={tel} className="inline-flex items-center gap-1.5 rounded-lg border border-ok-bd px-3 py-1.5 text-[12.5px] font-medium text-ok"><Phone className="h-3.5 w-3.5" /> Call</a>}
      </div>
      <div className="mb-3 flex max-h-80 min-h-[160px] flex-col gap-2 overflow-y-auto">
        {msgs.length === 0 && <p className="py-8 text-center text-[13px] text-muted">No messages yet. Say hello.</p>}
        {msgs.map((m) => (
          <div key={m.id} className={`max-w-[80%] rounded-lg px-3 py-2 text-[13px] ${m.from === me.id ? 'self-end bg-primary text-on-primary' : 'self-start bg-app text-ink'}`}>{m.text}</div>
        ))}
        <div ref={end} />
      </div>
      <div className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void send(); }} placeholder="Type a message…" className="field !min-h-[40px] flex-1 !text-[13px]" />
        <button onClick={() => void send()} className="inline-flex h-[40px] items-center gap-1.5 rounded-lg bg-primary px-4 text-[13px] font-medium text-on-primary hover:bg-primary-d"><Send className="h-4 w-4" /> Send</button>
      </div>
    </section>
  );
}
