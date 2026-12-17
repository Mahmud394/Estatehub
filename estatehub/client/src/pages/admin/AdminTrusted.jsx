import { useState } from 'react';
import { usePagedAdmin } from '../../hooks/usePagedAdmin.js';
import { FilterSelect, ListFrame, StatusPill, useAction } from '../../components/AdminBits.jsx';
import { formatDate } from '../../utils/format.js';
import EntityPicker from '../../components/EntityPicker.jsx';
import { findUsers } from '../../utils/adminLookups.js';

export default function AdminTrusted() {
  const [status, setStatus] = useState('pending');
  const [broker, setBroker] = useState(null);
  const list = usePagedAdmin('/admin/trusted', { status });
  const { run, banner } = useAction(list.reload);

  const grant = async (e) => {
    e.preventDefault();
    if (await run(`/admin/brokers/${broker.id}/grant-trusted`, 'POST', undefined, `Trusted badge granted to ${broker.primary}.`)) setBroker(null);
  };
  const reject = (id) => {
    const reason = window.prompt('Reason for the broker (optional):', '');
    if (reason === null) return;
    run(`/admin/trusted/${id}/reject`, 'POST', reason.trim() ? { reason: reason.trim() } : {}, 'Request rejected.');
  };

  return (
    <section aria-labelledby="at">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="at" className="text-2xl">Trusted badge requests</h2>
        <FilterSelect label="Status" value={status} onChange={setStatus} options={['pending', 'approved', 'rejected', 'cancelled']} />
      </div>
      {banner}

      <form onSubmit={grant} className="mb-6 flex flex-wrap items-end gap-3 rounded border border-gray-200 bg-white p-4">
        <EntityPicker label="Give the badge to a verified broker" placeholder="Search by name or email" fetchOptions={findUsers('broker')} value={broker} onChange={setBroker} />
        <button disabled={!broker} className="rounded bg-forest px-4 py-1.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">Grant 12 months</button>
      </form>

      <ListFrame list={list} emptyTitle="No badge requests here">
        {(items) => (
          <ul className="space-y-3">
            {items.map((t) => (
              <li key={t.id} className="rounded border border-gray-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="text-sm">
                    <p className="text-base font-semibold">{t.businessName} <span className="font-normal text-gray-500">({t.fullName}, ID {t.userId})</span></p>
                    <p className="text-gray-600">{t.email} · Phone: <strong>{t.phone}</strong></p>
                    <p className="text-gray-600">Trade license: <strong>{t.licenseNumber}</strong></p>
                    {t.pageUrl && <p className="text-gray-600">Page: <a href={t.pageUrl} target="_blank" rel="noopener noreferrer nofollow" className="text-forest underline">{t.pageUrl}</a></p>}
                    {t.note && <p className="text-gray-600">Note: {t.note}</p>}
                    <p className="text-gray-600">৳{Number(t.amount).toLocaleString('en-US')} · {t.paymentMethod}{t.paymentRef ? <> · Transaction ID: <strong>{t.paymentRef}</strong></> : ''}</p>
                    <p className="text-xs text-gray-500">Requested {formatDate(t.createdAt)}{t.endsAt ? ` · badge until ${formatDate(t.endsAt)}` : ''}{t.rejectReason ? ` · Reason: ${t.rejectReason}` : ''}</p>
                  </div>
                  <StatusPill value={t.status} />
                </div>
                <div className="mt-3 flex gap-2">
                  {t.status === 'pending' && <button onClick={() => run(`/admin/trusted/${t.id}/approve`, 'POST', undefined, 'Trusted badge activated.')} className="rounded bg-forest px-3 py-1.5 text-sm text-white">Approve</button>}
                  {t.status === 'pending' && <button onClick={() => reject(t.id)} className="rounded border border-red-700 px-3 py-1.5 text-sm text-red-700">Reject</button>}
                  {t.status === 'approved' && <button onClick={() => run(`/admin/trusted/${t.id}/revoke`, 'POST', undefined, 'Badge revoked.')} className="rounded border border-red-700 px-3 py-1.5 text-sm text-red-700">Revoke badge</button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </ListFrame>
    </section>
  );
}
