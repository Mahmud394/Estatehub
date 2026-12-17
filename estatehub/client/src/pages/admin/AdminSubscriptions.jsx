import { useState } from 'react';
import { usePagedAdmin } from '../../hooks/usePagedAdmin.js';
import { FilterSelect, ListFrame, StatusPill, useAction } from '../../components/AdminBits.jsx';
import { formatDate } from '../../utils/format.js';
import EntityPicker from '../../components/EntityPicker.jsx';
import { findUsers } from '../../utils/adminLookups.js';

export default function AdminSubscriptions() {
  const [status, setStatus] = useState('pending');
  const [broker, setBroker] = useState(null);
  const [grantPeriod, setGrantPeriod] = useState('monthly');
  const [client, setClient] = useState(null);
  const list = usePagedAdmin('/admin/subscriptions', { status });
  const { run, banner } = useAction(list.reload);

  const grant = async (e) => {
    e.preventDefault();
    if (await run(`/admin/brokers/${broker.id}/grant-plan`, 'POST', { period: grantPeriod }, `Premium granted to ${broker.primary}.`)) setBroker(null);
  };

  const grantClient = async (e) => {
    e.preventDefault();
    if (await run(`/admin/clients/${client.id}/grant-plan`, 'POST', { period: grantPeriod }, `Premium granted to ${client.primary}.`)) setClient(null);
  };

  return (
    <section aria-labelledby="as">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="as" className="text-2xl">Broker plans</h2>
        <FilterSelect label="Status" value={status} onChange={setStatus} options={['pending', 'active', 'rejected', 'cancelled']} />
      </div>
      {banner}

      <form onSubmit={grant} className="mb-6 flex flex-wrap items-end gap-3 rounded border border-gray-200 bg-white p-4">
        <EntityPicker label="Give Premium to broker" placeholder="Search by name or email" fetchOptions={findUsers('broker')} value={broker} onChange={setBroker} />
        <select aria-label="Period" value={grantPeriod} onChange={(e) => setGrantPeriod(e.target.value)} className="rounded border border-gray-300 bg-white px-2 py-1.5 text-sm">
          <option value="monthly">1 month</option><option value="yearly">1 year</option>
        </select>
<button disabled={!broker} className="rounded bg-forest px-4 py-1.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">Grant</button>
      </form>

      <form onSubmit={grantClient} className="mb-6 flex flex-wrap items-end gap-3 rounded border border-gray-200 bg-white p-4">
        <EntityPicker label="Give Premium to client" placeholder="Search by name or email" fetchOptions={findUsers('client')} value={client} onChange={setClient} />
        <span className="pb-2 text-sm text-gray-500">uses the period chosen above</span>
        <button disabled={!client} className="rounded bg-forest px-4 py-1.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">Grant</button>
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
