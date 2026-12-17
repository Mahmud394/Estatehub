import { useState } from 'react';
import { usePagedAdmin } from '../../hooks/usePagedAdmin.js';
import { FilterSelect, ListFrame, StatusPill, useAction } from '../../components/AdminBits.jsx';
import { formatDate } from '../../utils/format.js';
import EntityPicker from '../../components/EntityPicker.jsx';
import { findListings } from '../../utils/adminLookups.js';

export default function AdminFeatured() {
  const [status, setStatus] = useState('pending');
  const [listing, setListing] = useState(null);
  const [period, setPeriod] = useState('week');
  const list = usePagedAdmin('/admin/featured', { status });
  const { run, banner } = useAction(list.reload);

  const feature = async (e) => {
    e.preventDefault();
    if (await run(`/admin/properties/${listing.id}/feature`, 'POST', { period }, `"${listing.primary}" is now featured.`)) setListing(null);
  };

  return (
    <section aria-labelledby="af">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="af" className="text-2xl">Featured listings</h2>
        <FilterSelect label="Status" value={status} onChange={setStatus} options={['pending', 'active', 'rejected', 'cancelled']} />
      </div>
      {banner}

      <form onSubmit={feature} className="mb-6 flex flex-wrap items-end gap-3 rounded border border-gray-200 bg-white p-4">
        <EntityPicker label="Feature a listing" placeholder="Search by title, area or broker name" fetchOptions={findListings} value={listing} onChange={setListing} />
        <select aria-label="Period" value={period} onChange={(e) => setPeriod(e.target.value)} className="rounded border border-gray-300 bg-white px-2 py-1.5 text-sm">
          <option value="week">7 days</option><option value="month">30 days</option>
        </select>
        <button disabled={!listing} className="rounded bg-forest px-4 py-1.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">Feature</button>
      </form>

      <ListFrame list={list} emptyTitle="No featured requests here">
        {(items) => (
          <ul className="space-y-3">
            {items.map((f) => (
              <li key={f.id} className="rounded border border-gray-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{f.title} <span className="font-normal text-gray-500">(listing {f.propertyId})</span></p>
                    <p className="text-sm text-gray-600">{f.fullName} · {f.email}</p>
                    <p className="text-sm text-gray-600">
                      {f.period === 'week' ? '7 days' : '30 days'} · ৳{Number(f.amount).toLocaleString('en-US')} · {f.paymentMethod}
                      {f.paymentRef ? <> · Transaction ID: <strong>{f.paymentRef}</strong></> : ''}
                    </p>
                    <p className="text-xs text-gray-500">Requested {formatDate(f.createdAt)}{f.endsAt ? ` · featured until ${formatDate(f.endsAt)}` : ''}</p>
                  </div>
                  <StatusPill value={f.status} />
                </div>
                <div className="mt-3 flex gap-2">
                  {f.status === 'pending' && <button onClick={() => run(`/admin/featured/${f.id}/approve`, 'POST', undefined, 'Listing featured.')} className="rounded bg-forest px-3 py-1.5 text-sm text-white">Approve</button>}
                  {f.status === 'pending' && <button onClick={() => run(`/admin/featured/${f.id}/reject`, 'POST', {}, 'Request rejected.')} className="rounded border border-red-700 px-3 py-1.5 text-sm text-red-700">Reject</button>}
                  {f.status === 'active' && <button onClick={() => run(`/admin/featured/${f.id}/cancel`, 'POST', undefined, 'Featuring stopped.')} className="rounded border border-red-700 px-3 py-1.5 text-sm text-red-700">Stop featuring</button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </ListFrame>
    </section>
  );
}
