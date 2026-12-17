import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { api } from '../../services/api.js';
import { LoadingSpinner, ErrorMessage } from '../../components/StateViews.jsx';
import { StatusPill } from '../../components/AdminBits.jsx';
import { formatDate } from '../../utils/format.js';

import PaymentBox from '../../components/PaymentBox.jsx';
import { announcePaymentSent } from '../../services/planPrompt.js';

const money = (n) => `৳${Number(n).toLocaleString('en-US')}`;
const inputCls = 'w-full rounded border border-gray-300 bg-white px-3 py-2 focus:border-forest focus:outline-none focus:ring-1 focus:ring-forest';

export default function BrokerTrusted() {
  const [state, setState] = useState({});
  const [form, setForm] = useState({ businessName: '', licenseNumber: '', phone: '', pageUrl: '', note: '', paymentRef: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [fieldErrors, setFieldErrors] = useState({});

  const load = useCallback(() => {
    api('/trusted/me').then((data) => {
      setState({ data });
      setForm((f) => ({ ...f, businessName: f.businessName || data.defaults.businessName, licenseNumber: f.licenseNumber || data.defaults.licenseNumber }));
    }).catch((e) => setState({ error: e.message }));
  }, []);
  useEffect(load, [load]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg({ type: '', text: '' }); setFieldErrors({});
    const body = {};
    Object.entries(form).forEach(([k, v]) => { if (v.trim()) body[k] = v.trim(); });
    try {
      const res = await api('/trusted/request', { method: 'POST', body });
      setMsg({ type: 'ok', text: res.status === 'approved' ? 'Demo payment accepted. The Trusted badge is active.' : 'Request sent. An admin will review your details and payment.' });
      if (!(res.status === 'approved')) announcePaymentSent('the Trusted badge');
      setForm((f) => ({ ...f, paymentRef: '', note: '' }));
      load();
    } catch (err) {
      if (err.errors) setFieldErrors(err.errors);
      setMsg({ type: 'err', text: err.errors ? 'Please fix the highlighted fields.' : err.message });
    } finally { setBusy(false); }
  };

  if (state.error) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorMessage message={state.error} onRetry={load} /></div>;
  if (!state.data) return <div className="mx-auto max-w-3xl px-4 py-10"><LoadingSpinner /></div>;
  const d = state.data;
  const sandbox = d.paymentMode === 'sandbox';
  const field = (id, label, props = {}) => (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</label>
      <input id={id} value={form[id]} onChange={set(id)} className={inputCls} aria-invalid={!!fieldErrors[id]} {...props} />
      {fieldErrors[id] && <p role="alert" className="mt-1 text-sm text-red-700">{fieldErrors[id]}</p>}
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="flex items-center gap-2 text-4xl"><ShieldCheck className="h-7 w-7 text-amber-600" aria-hidden="true" /> Trusted Broker badge</h1>
      <p className="mt-2 text-gray-600">
        Every broker on EstateHub is already checked by an admin (the green "Verified broker" tick, free). The gold <strong>Trusted</strong> badge is an extra step: an admin reviews your business details and contacts you. It shows on your listings, your profile and the brokers page for {d.months} months. Price: <strong>{money(d.price)}</strong>.
      </p>

      <section aria-labelledby="st" className="mt-6 rounded border border-gray-200 bg-white p-5">
        <h2 id="st" className="text-2xl">Your status</h2>
        {d.trusted
          ? <p className="mt-2 text-gray-700">You are a <strong>Trusted Broker</strong> until <strong>{formatDate(d.trustedUntil)}</strong>. You can renew early, the new year starts after this one ends.</p>
          : <p className="mt-2 text-gray-700">You do not have the Trusted badge yet.</p>}
      </section>

      {!d.canApply ? (
        <p role="status" className="mt-6 rounded bg-amber-50 p-4 text-sm text-amber-900">Your broker account must be verified by an admin first. Check your dashboard for the verification status.</p>
      ) : d.hasPending ? (
        <p role="status" className="mt-6 rounded bg-amber-50 p-4 text-sm text-amber-900">Your request is waiting for an admin review.</p>
      ) : (
        <section aria-labelledby="ap" className="mt-6 rounded border border-gray-200 bg-white p-5">
          <h2 id="ap" className="text-2xl">{d.trusted ? 'Renew the badge' : 'Apply for the badge'}</h2>
          <form onSubmit={submit} className="mt-3 space-y-4" noValidate>
            {field('businessName', 'Business name', { required: true, maxLength: 120 })}
            {field('licenseNumber', 'Trade license number', { required: true, maxLength: 80 })}
            <div>
              {field('phone', 'Mobile number', { required: true, inputMode: 'tel', placeholder: '01712345678' })}
              <p className="mt-1 text-xs text-gray-500">Only admins see this number. It is never shown on the website.</p>
            </div>
            {field('pageUrl', 'Website or Facebook page (optional)', { placeholder: 'https://', type: 'url' })}
            <div>
              <label htmlFor="note" className="mb-1 block text-sm font-medium">Anything else for the admin (optional)</label>
              <textarea id="note" value={form.note} onChange={set('note')} rows={3} maxLength={500} className={inputCls} />
            </div>
            {sandbox ? (
              <p className="rounded bg-blue-50 p-3 text-sm text-blue-900">Demo mode: no real money is used and the badge turns on instantly.</p>
            ) : (
              <>
                <PaymentBox amount={money(d.price)} number={d.payNumber}>
                  Then enter the transaction ID.
                </PaymentBox>
                {field('paymentRef', 'Transaction ID', { required: true, minLength: 4, maxLength: 80 })}
              </>
            )}
            <button disabled={busy} className="rounded bg-forest px-5 py-2 font-semibold text-white disabled:opacity-60">
              {busy ? 'Sending…' : sandbox ? 'Activate badge (demo)' : 'Send request'}
            </button>
          </form>
          {msg.text && <p role={msg.type === 'err' ? 'alert' : 'status'} className={`mt-4 rounded p-3 text-sm ${msg.type === 'err' ? 'bg-red-50 text-red-900' : 'bg-green-50 text-green-900'}`}>{msg.text}</p>}
        </section>
      )}
      {d.hasPending && msg.text && <p role="status" className="mt-4 rounded bg-green-50 p-3 text-sm text-green-900">{msg.text}</p>}

      {d.history.length > 0 && (
        <section aria-labelledby="th" className="mt-8">
          <h2 id="th" className="text-2xl">History</h2>
          <div className="mt-3 overflow-x-auto rounded border border-gray-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr><th className="px-4 py-3">Requested</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Valid until</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {d.history.map((h) => (
                  <tr key={h.id}>
                    <td className="px-4 py-3">{formatDate(h.createdAt)}</td>
                    <td className="px-4 py-3">{h.amount > 0 ? money(h.amount) : 'Free'}</td>
                    <td className="px-4 py-3"><StatusPill value={h.status} />{h.rejectReason && <p className="mt-1 text-xs text-red-700">{h.rejectReason}</p>}</td>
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
