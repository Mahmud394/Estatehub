import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Crown } from 'lucide-react';
import { api } from '../../services/api.js';
import { LoadingSpinner, ErrorMessage } from '../../components/StateViews.jsx';
import { StatusPill } from '../../components/AdminBits.jsx';
import { formatDate } from '../../utils/format.js';

import PaymentBox from '../../components/PaymentBox.jsx';
import { announcePaymentSent } from '../../services/planPrompt.js';

const money = (n) => `৳${Number(n).toLocaleString('en-US')}`;

export default function BrokerPlan() {
  const [state, setState] = useState({ loading: true });
  const [period, setPeriod] = useState('monthly');
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const load = useCallback(() => {
    api('/subscriptions/me').then((data) => setState({ data })).catch((e) => setState({ error: e.message }));
  }, []);
  useEffect(load, [load]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg({ type: '', text: '' });
    try {
      const body = { period };
      if (ref.trim()) body.paymentRef = ref.trim();
      const res = await api('/subscriptions/checkout', { method: 'POST', body });
      setMsg({ type: 'ok', text: res.status === 'active' ? 'Demo payment accepted. Premium is active.' : 'Request sent. An admin will activate Premium after checking your payment.' });
      if (!(res.status === 'active')) announcePaymentSent('your Premium plan');
      setRef('');
      load();
    } catch (err) {
      setMsg({ type: 'err', text: err.errors ? Object.values(err.errors).join(' ') : err.message });
    } finally { setBusy(false); }
  };

  if (state.error) return <div className="mx-auto max-w-4xl px-4 py-10"><ErrorMessage message={state.error} onRetry={load} /></div>;
  if (!state.data) return <div className="mx-auto max-w-4xl px-4 py-10"><LoadingSpinner /></div>;
  const d = state.data;
  const premium = d.plan === 'premium';
  const sandbox = d.paymentMode === 'sandbox';

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="text-4xl">My plan</h1>

      <section aria-labelledby="cur" className="mt-6 rounded border border-gray-200 bg-white p-5">
        <h2 id="cur" className="flex items-center gap-2 text-2xl">
          <Crown className={`h-5 w-5 ${premium ? 'text-amber-600' : 'text-gray-400'}`} aria-hidden="true" />
          {premium ? 'Premium' : 'Free'} plan
        </h2>
        {premium
          ? <p className="mt-2 text-gray-700">Active until <strong>{formatDate(d.expiresAt)}</strong>. You can add unlimited listings.</p>
          : <p className="mt-2 text-gray-700">You have used <strong>{d.listingsUsed}</strong> of <strong>{d.listingLimit}</strong> listings.</p>}
        {!premium && (
          <div className="mt-3 h-2 w-full rounded bg-gray-100" role="progressbar" aria-valuemin={0} aria-valuemax={d.listingLimit} aria-valuenow={Math.min(d.listingsUsed, d.listingLimit)} aria-label="Listings used">
            <div className="h-2 rounded bg-forest" style={{ width: `${Math.min(100, (d.listingsUsed / d.listingLimit) * 100)}%` }} />
          </div>
        )}
        <p className="mt-3 text-sm text-gray-500">If a Premium plan ends, your existing listings stay online. You just cannot add new ones above the Free limit.</p>
      </section>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded border border-gray-200 bg-white p-5">
          <h3 className="text-xl">Free</h3>
          <p className="mt-1 font-serif text-3xl">{money(0)}</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="flex gap-2"><Check className="h-4 w-4 text-forest" aria-hidden="true" /> Up to {d.listingLimit ?? 5} listings</li>
            <li className="flex gap-2"><Check className="h-4 w-4 text-forest" aria-hidden="true" /> Messages, comments and reviews</li>
          </ul>
        </div>
        <div className="rounded border-2 border-amber-500 bg-white p-5">
          <h3 className="text-xl">Premium</h3>
          <p className="mt-1 font-serif text-3xl">{money(d.prices.monthly)}<span className="text-base text-gray-500"> / month</span></p>
          <p className="text-sm text-gray-600">or {money(d.prices.yearly)} / year</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="flex gap-2"><Check className="h-4 w-4 text-forest" aria-hidden="true" /> Unlimited listings</li>
            <li className="flex gap-2"><Check className="h-4 w-4 text-forest" aria-hidden="true" /> Everything in Free</li>
          </ul>
        </div>
      </div>

      <section aria-labelledby="up" className="mt-8 rounded border border-gray-200 bg-white p-5">
        <h2 id="up" className="text-2xl">{premium ? 'Extend Premium' : 'Get Premium'}</h2>
        {d.hasPendingRequest ? (
          <p role="status" className="mt-3 rounded bg-amber-50 p-3 text-sm text-amber-900">Your request is waiting for an admin to check the payment.</p>
        ) : (
          <form onSubmit={submit} className="mt-3 space-y-4">
            <fieldset>
              <legend className="mb-1 text-sm font-medium">Period</legend>
              <div className="flex flex-wrap gap-4">
                {[['monthly', `Monthly, ${money(d.prices.monthly)}`], ['yearly', `Yearly, ${money(d.prices.yearly)}`]].map(([v, label]) => (
                  <label key={v} className="flex items-center gap-2 text-sm"><input type="radio" name="period" value={v} checked={period === v} onChange={() => setPeriod(v)} /> {label}</label>
                ))}
              </div>
            </fieldset>
            {sandbox ? (
              <p className="rounded bg-blue-50 p-3 text-sm text-blue-900">Demo mode: no real money is used. Premium turns on instantly.</p>
            ) : (
              <>
                <PaymentBox amount={money(period === 'yearly' ? d.prices.yearly : d.prices.monthly)} number={d.payNumber}>
                  Then enter the transaction ID below. An admin checks it and activates your plan.
                </PaymentBox>
                <div>
                  <label htmlFor="trx" className="mb-1 block text-sm font-medium">Transaction ID</label>
                  <input id="trx" value={ref} onChange={(e) => setRef(e.target.value)} maxLength={80} required minLength={4}
                    className="w-full max-w-sm rounded border border-gray-300 bg-white px-3 py-2 focus:border-forest focus:outline-none focus:ring-1 focus:ring-forest" />
                </div>
              </>
            )}
            <button disabled={busy} className="rounded bg-forest px-5 py-2 font-semibold text-white disabled:opacity-60">
              {busy ? 'Sending…' : sandbox ? 'Activate Premium (demo)' : 'Send request'}
            </button>
          </form>
        )}
        {msg.text && <p role={msg.type === 'err' ? 'alert' : 'status'} className={`mt-4 rounded p-3 text-sm ${msg.type === 'err' ? 'bg-red-50 text-red-900' : 'bg-green-50 text-green-900'}`}>{msg.text}</p>}
      </section>

      {d.history.length > 0 && (
        <section aria-labelledby="hist" className="mt-8">
          <h2 id="hist" className="text-2xl">History</h2>
          <div className="mt-3 overflow-x-auto rounded border border-gray-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr><th className="px-4 py-3">Requested</th><th className="px-4 py-3">Period</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Valid until</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {d.history.map((h) => (
                  <tr key={h.id}>
                    <td className="px-4 py-3">{formatDate(h.createdAt)}</td>
                    <td className="px-4 py-3 capitalize">{h.period}</td>
                    <td className="px-4 py-3">{h.amount > 0 ? money(h.amount) : 'Free grant'}</td>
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
