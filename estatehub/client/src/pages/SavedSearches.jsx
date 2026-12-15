import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Trash2, Crown } from 'lucide-react';
import { api, toQuery } from '../services/api.js';
import { LoadingSpinner, ErrorMessage, EmptyState } from '../components/StateViews.jsx';
import { formatPrice, CATEGORY_LABELS } from '../utils/format.js';

// Turns saved filters into short readable chips.
function describe(f) {
  const out = [];
  if (f.purpose) out.push(f.purpose === 'rent' ? 'For rent' : 'For sale');
  if (f.category) out.push(CATEGORY_LABELS[f.category] || f.category);
  if (f.area) out.push(`Area: ${f.area}`);
  if (f.city) out.push(f.city);
  if (f.q) out.push(`"${f.q}"`);
  if (f.minPrice !== undefined) out.push(`From ${formatPrice(f.minPrice)}`);
  if (f.maxPrice !== undefined) out.push(`Up to ${formatPrice(f.maxPrice)}`);
  if (f.minSize !== undefined) out.push(`${f.minSize}+ sqft`);
  if (f.maxSize !== undefined) out.push(`Up to ${f.maxSize} sqft`);
  if (f.bedrooms !== undefined) out.push(`${f.bedrooms}+ beds`);
  return out;
}

export default function SavedSearches() {
  const [state, setState] = useState({});
  const [msg, setMsg] = useState({ type: '', text: '' });

  const load = useCallback(() => {
    api('/saved-searches').then((data) => setState({ data })).catch((e) => setState({ error: e.message }));
  }, []);
  useEffect(load, [load]);

  const act = async (fn) => {
    setMsg({ type: '', text: '' });
    try { await fn(); load(); } catch (err) { setMsg({ type: 'err', text: err.message }); }
  };
  const toggle = (s) => act(() => api(`/saved-searches/${s.id}`, { method: 'PATCH', body: { alertEnabled: !s.alertEnabled } }));
  const remove = (s) => { if (window.confirm(`Delete "${s.name}"?`)) act(() => api(`/saved-searches/${s.id}`, { method: 'DELETE' })); };

  if (state.error) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorMessage message={state.error} onRetry={load} /></div>;
  if (!state.data) return <div className="mx-auto max-w-3xl px-4 py-10"><LoadingSpinner /></div>;
  const d = state.data;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-4xl">Saved searches</h1>
      <p className="mt-2 text-gray-600">
        {d.used} of {d.limit} used on the <strong>{d.isPremium ? 'Premium' : 'Free'}</strong> plan.
        {d.alertsAvailable
          ? ' Turn on alerts to get a notification and an email when a new matching listing goes live.'
          : <> Alerts for new listings are a Premium feature. <Link to="/client/plan" className="text-forest underline">See Premium</Link></>}
      </p>
      {msg.text && <p role="alert" className="mt-4 rounded bg-red-50 p-3 text-sm text-red-900">{msg.text}</p>}

      {d.items.length === 0 ? (
        <div className="mt-6"><EmptyState title="No saved searches yet" message="Open Properties, choose some filters and press Save this search." action={<Link to="/properties" className="text-forest underline">Go to properties</Link>} /></div>
      ) : (
        <ul className="mt-6 space-y-3">
          {d.items.map((s) => (
            <li key={s.id} className="rounded border border-gray-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl">{s.name}</h2>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {describe(s.filters).map((c) => <li key={c} className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-700">{c}</li>)}
                  </ul>
                </div>
                <div className="flex items-center gap-2">
                  <Link to={`/properties${toQuery(s.filters)}`} className="rounded bg-forest px-3 py-1.5 text-sm font-semibold text-white">View results</Link>
                  <button onClick={() => remove(s)} aria-label={`Delete ${s.name}`} className="rounded p-2 text-red-700 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
              <label className={`mt-3 flex items-center gap-2 text-sm ${d.alertsAvailable ? '' : 'text-gray-400'}`}>
                <input type="checkbox" checked={s.alertEnabled} disabled={!d.alertsAvailable} onChange={() => toggle(s)} />
                <Bell className="h-4 w-4" aria-hidden="true" /> Alert me about new matches
                {!d.alertsAvailable && <span className="flex items-center gap-1 text-xs"><Crown className="h-3 w-3" aria-hidden="true" /> Premium</span>}
                {s.alertEnabled && !s.alertsActive && <span className="text-xs text-amber-700">(paused, your Premium plan ended)</span>}
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
