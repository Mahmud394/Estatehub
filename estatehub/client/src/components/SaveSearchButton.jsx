import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

// "Save this search" on the Properties page. Clients only. The saved filters are the ones currently in the URL.
export default function SaveSearchButton({ filters }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const active = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''));
  if (Object.keys(active).length === 0) return null; // nothing to save yet
  if (!user) return <Link to="/login" className="text-sm text-forest underline">Log in to save this search</Link>;
  if (user.role !== 'client') return null;

  const suggest = () => {
    const where = active.area || active.city;
    return [active.purpose === 'rent' ? 'Rent' : active.purpose === 'sale' ? 'Buy' : '', active.category || '', where ? `in ${where}` : ''].filter(Boolean).join(' ') || 'My search';
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg({ type: '', text: '' });
    try {
      await api('/saved-searches', { method: 'POST', body: { name: name.trim() || suggest(), filters: active } });
      setMsg({ type: 'ok', text: 'Saved.' });
      setOpen(false); setName('');
    } catch (err) {
      setMsg({ type: 'err', text: err.errors ? Object.values(err.errors).join(' ') : err.message });
    } finally { setBusy(false); }
  };

  return (
    <div className="text-sm">
      {!open ? (
        <button type="button" onClick={() => { setOpen(true); setName(suggest()); setMsg({ type: '', text: '' }); }} className="flex items-center gap-1 rounded border border-forest px-3 py-1.5 text-forest hover:bg-forest hover:text-white">
          <Bookmark className="h-4 w-4" aria-hidden="true" /> Save this search
        </button>
      ) : (
        <form onSubmit={save} className="flex flex-wrap items-center gap-2">
          <label htmlFor="ssname" className="sr-only">Name of this search</label>
          <input id="ssname" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="rounded border border-gray-300 px-2 py-1.5" />
          <button disabled={busy} className="rounded bg-forest px-3 py-1.5 font-semibold text-white disabled:opacity-60">{busy ? 'Saving…' : 'Save'}</button>
          <button type="button" onClick={() => setOpen(false)} className="px-2 py-1.5 text-gray-600 underline">Cancel</button>
        </form>
      )}
      {msg.text && (
        <p role={msg.type === 'err' ? 'alert' : 'status'} className={`mt-2 ${msg.type === 'err' ? 'text-red-700' : 'text-green-800'}`}>
          {msg.text} {msg.type === 'ok' && <Link to="/saved-searches" className="underline">See saved searches</Link>}
          {msg.type === 'err' && /Premium/.test(msg.text) && <> <Link to="/client/plan" className="underline">See Premium</Link></>}
        </p>
      )}
    </div>
  );
}
