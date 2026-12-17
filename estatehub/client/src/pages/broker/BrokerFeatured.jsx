import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Star } from 'lucide-react';
import { api } from '../../services/api.js';
import { LoadingSpinner, ErrorMessage, EmptyState } from '../../components/StateViews.jsx';
import { StatusPill } from '../../components/AdminBits.jsx';
import { formatDate } from '../../utils/format.js';

import PaymentBox from '../../components/PaymentBox.jsx';
import { announcePaymentSent } from '../../services/planPrompt.js';

const money = (n) => `৳${Number(n).toLocaleString('en-US')}`;

export default function BrokerFeatured() {
  const [params] = useSearchParams();
  const [state, setState] = useState({});
  const [propertyId, setPropertyId] = useState(params.get('property') || '');
  const [period, setPeriod] = useState('week');
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const load = useCallback(() => {
    api('/featured/mine').then((data) => setState({ data })).catch((e) => setState({ error: e.message }));
  }, []);
  useEffect(load, [load]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg({ type: '', text: '' });
    try {
      const body = { propertyId: Number(propertyId), period };
      if (ref.trim()) body.paymentRef = ref.trim();
      const res = await api('/featured/request', { method: 'POST', body });
      setMsg({ type: 'ok', text: res.status === 'active' ? 'Demo payment accepted. Your listing is featured.' : 'Request sent. An admin will feature your listing after checking your payment.' });
      if (!(res.status === 'active')) announcePaymentSent('featuring your listing');
      setRef('');
      load();
    } catch (err) {
      setMsg({ type: 'err', text: err.errors ? Object.values(err.errors).join(' ') : err.message });
    } finally { setBusy(false); }
  };

  if (state.error) return <div className="mx-auto max-w-4xl px-4 py-10"><ErrorMessage message={state.error} onRetry={load} /></div>;
  if (!state.data) return <div className="mx-auto max-w-4xl px-4 py-10"><LoadingSpinner /></div>;
  const d = state.data;
  const sandbox = d.paymentMode === 'sandbox';
  const selected = d.listings.find((l) => String(l.id) === String(propertyId));

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="flex items-center gap-2 text-4xl"><Star className="h-7 w-7 text-amber-600" aria-hidden="true" /> Feature a listing</h1>
      <p className="mt-2 text-gray-600">A featured listing is shown at the top of search results with a gold Featured label. Prices: {money(d.prices.week)} for 7 days, {money(d.prices.month)} for 30 days. Free featured places right now: <strong>{d.slotsLeft}</strong> of {d.maxSlots}.</p>

      {d.listings.length === 0 ? (
        <div className="mt-6"><EmptyState title="No approved listings yet" message="Only approved, available listings can be featured." action={<Link to="/broker" className="text-forest underline">Back to dashboard</Link>} /></div>
      ) : (
        <section aria-labelledby="fl" className="mt-6 rounded border border-gray-200 bg-white p-5">
          <h2 id="fl" className="text-2xl">Choose a listing</h2>
          <form onSubmit={submit} className="mt-3 space-y-4">
            <div>
              <label htmlFor="prop" className="mb-1 block text-sm font-medium">Listing</label>
              <select id="prop" required value={propertyId} onChange={(e) => setPropertyId(e.target.value)} className="w-full rounded border border-gray-300 bg-white px-3 py-2">
                <option value="">Select a listing</option>
                {d.listings.map((l) => <option key={l.id} value={l.id}>{l.title} ({l.area}){l.featured ? ` , featured until ${formatDate(l.featuredUntil)}` : ''}</option>)}
              </select>
            </div>
            <fieldset>
              <legend className="mb-1 text-sm font-medium">Period</legend>
              <div className="flex flex-wrap gap-4">
                {[['week', `7 days, ${money(d.prices.week)}`], ['month', `30 days, ${money(d.prices.month)}`]].map(([v, label]) => (
                  <label key={v} className="flex items-center gap-2 text-sm"><input type="radio" name="fperiod" value={v} checked={period === v} onChange={() => setPeriod(v)} /> {label}</label>
                ))}
              </div>
            </fieldset>
            {selected && selected.hasPending ? (
              <p role="status" className="rounded bg-amber-50 p-3 text-sm text-amber-900">This listing already has a request waiting for an admin.</p>
            ) : (
              <>
                {sandbox ? (
                  <p className="rounded bg-blue-50 p-3 text-sm text-blue-900">Demo mode: no real money is used. Your listing is featured instantly.</p>
                ) : (
                  <>
                    <PaymentBox amount={money(d.prices[period])} number={d.payNumber}>
                      Then enter the transaction ID. An admin checks it and features your listing.
                    </PaymentBox>
                    <div>
                      <label htmlFor="ftrx" className="mb-1 block text-sm font-medium">Transaction ID</label>
                      <input id="ftrx" value={ref} onChange={(e) => setRef(e.target.value)} maxLength={80} minLength={4} required
                        className="w-full max-w-sm rounded border border-gray-300 bg-white px-3 py-2 focus:border-forest focus:outline-none focus:ring-1 focus:ring-forest" />
                    </div>
                  </>
                )}
                <button disabled={busy || !propertyId} className="rounded bg-forest px-5 py-2 font-semibold text-white disabled:opacity-60">
                  {busy ? 'Sending…' : sandbox ? 'Feature now (demo)' : 'Send request'}
                </button>
              </>
            )}
          </form>
          {msg.text && <p role={msg.type === 'err' ? 'alert' : 'status'} className={`mt-4 rounded p-3 text-sm ${msg.type === 'err' ? 'bg-red-50 text-red-900' : 'bg-green-50 text-green-900'}`}>{msg.text}</p>}
        </section>
      )}

      {d.history.length > 0 && (
        <section aria-labelledby="fh" className="mt-8">
          <h2 id="fh" className="text-2xl">History</h2>
          <div className="mt-3 overflow-x-auto rounded border border-gray-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr><th className="px-4 py-3">Listing</th><th className="px-4 py-3">Period</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Until</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {d.history.map((h) => (
                  <tr key={h.id}>
                    <td className="px-4 py-3">{h.title}</td>
                    <td className="px-4 py-3">{h.period === 'week' ? '7 days' : '30 days'}</td>
                    <td className="px-4 py-3">{h.amount > 0 ? money(h.amount) : 'Free'}</td>
                    <td className="px-4 py-3"><StatusPill value={h.status} /></td>
                    <td className="px-4 py-3">{h.endsAt ? formatDate(h.endsAt) : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <p className="mt-8 text-sm"><Link to="/broker" className="text-forest underline">Back to dashboard</Link></p>
    </div>
  );
}
