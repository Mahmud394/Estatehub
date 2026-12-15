import { useState } from 'react';
import { usePagedAdmin } from '../../hooks/usePagedAdmin.js';
import { FilterSelect, ListFrame, StatusPill, useAction } from '../../components/AdminBits.jsx';
import { formatDate } from '../../utils/format.js';

export default function AdminSubscriptions() {
  const [status, setStatus] = useState('pending');
  const [brokerId, setBrokerId] = useState('');
  const [grantPeriod, setGrantPeriod] = useState('monthly');
  const [clientId, setClientId] = useState('');
  const list = usePagedAdmin('/admin/subscriptions', { status });
  const { run, banner } = useAction(list.reload);

  const grant = async (e) => {
    e.preventDefault();
    if (await run(`/admin/brokers/${Number(brokerId)}/grant-plan`, 'POST', { period: grantPeriod }, 'Premium granted.')) setBrokerId('');
  };

  const grantClient = async (e) => {
    e.preventDefault();
    if (await run(`/admin/clients/${Number(clientId)}/grant-plan`, 'POST', { period: grantPeriod }, 'Premium granted.')) setClientId('');
  };

  return (
    <section aria-labelledby="as">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="as" className="text-2xl">Broker plans</h2>
        <FilterSelect label="Status" value={status} onChange={setStatus} options={['pending', 'active', 'rejected', 'cancelled']} />
      </div>
      {banner}

      <form onSubmit={grant} className="mb-6 flex flex-wrap items-end gap-3 rounded border border-gray-200 bg-white p-4">
        <div>
          <label htmlFor="gid" className="mb-1 block text-sm font-medium">Give Premium to broker (user ID)</label>
          <input id="gid" type="number" min="1" required value={brokerId} onChange={(e) => setBrokerId(e.target.value)} className="w-32 rounded border border-gray-300 px-3 py-1.5 text-sm" />
        </div>
        <select aria-label="Period" value={grantPeriod} onChange={(e) => setGrantPeriod(e.target.value)} className="rounded border border-gray-300 bg-white px-2 py-1.5 text-sm">
          <option value="monthly">1 month</option><option value="yearly">1 year</option>
        </select>
        <button className="rounded bg-forest px-4 py-1.5 text-sm font-semibold text-white">Grant</button>
      </form>

      <form onSubmit={grantClient} className="mb-6 flex flex-wrap items-end gap-3 rounded border border-gray-200 bg-white p-4">
        <div>
          <label htmlFor="cid" className="mb-1 block text-sm font-medium">Give Premium to client (user ID)</label>
          <input id="cid" type="number" min="1" required value={clientId} onChange={(e) => setClientId(e.target.value)} className="w-32 rounded border border-gray-300 px-3 py-1.5 text-sm" />
        </div>
        <span className="pb-2 text-sm text-gray-500">uses the period chosen above</span>
        <button className="rounded bg-forest px-4 py-1.5 text-sm font-semibold text-white">Grant</button>
      </form>

      <ListFrame list={list} emptyTitle="No plan requests here">
        {(items) => (
          <ul className="space-y-3">
            {items.map((s) => (
              <li key={s.id} className="rounded border border-gray-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{s.fullName} <span className="font-normal text-gray-500">(ID {s.userId}, {s.role})</span></p>
                    <p className="text-sm text-gray-600">{s.email}</p>
                    <p className="text-sm text-gray-600">
                      <span className="capitalize">{s.period}</span> · ৳{Number(s.amount).toLocaleString('en-US')} · {s.paymentMethod}
                      {s.paymentRef ? <> · Transaction ID: <strong>{s.paymentRef}</strong></> : ''}
                    </p>
                    <p className="text-xs text-gray-500">Requested {formatDate(s.createdAt)}{s.endsAt ? ` · valid until ${formatDate(s.endsAt)}` : ''}</p>
                  </div>
                  <StatusPill value={s.status} />
                </div>
                <div className="mt-3 flex gap-2">
                  {s.status === 'pending' && <button onClick={() => run(`/admin/subscriptions/${s.id}/approve`, 'POST', undefined, 'Premium activated.')} className="rounded bg-forest px-3 py-1.5 text-sm text-white">Approve</button>}
                  {s.status === 'pending' && <button onClick={() => run(`/admin/subscriptions/${s.id}/reject`, 'POST', {}, 'Request rejected.')} className="rounded border border-red-700 px-3 py-1.5 text-sm text-red-700">Reject</button>}
                  {s.status === 'active' && <button onClick={() => run(`/admin/subscriptions/${s.id}/cancel`, 'POST', undefined, 'Plan cancelled.')} className="rounded border border-red-700 px-3 py-1.5 text-sm text-red-700">Cancel plan</button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </ListFrame>
    </section>
  );
}
