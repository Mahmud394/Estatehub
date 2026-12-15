import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, Eye, Crown, Star, ShieldCheck } from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Stars from '../../components/Stars.jsx';
import ConfirmationDialog from '../../components/ConfirmationDialog.jsx';
import { LoadingSpinner, EmptyState, ErrorMessage } from '../../components/StateViews.jsx';
import { formatPrice, CATEGORY_LABELS, formatDate } from '../../utils/format.js';

const APPROVAL_STYLES = {
  approved: 'bg-green-100 text-green-800',
  pending: 'bg-amber-100 text-amber-800',
  rejected: 'bg-red-100 text-red-800',
};

export default function BrokerDashboard() {
  const { user, brokerProfile } = useAuth();
  const [state, setState] = useState({ loading: true });
  const [toDelete, setToDelete] = useState(null);
  const [notice, setNotice] = useState('');
  const [unread, setUnread] = useState(null);
  const [rating, setRating] = useState(null);
  const [plan, setPlan] = useState(null);
  const [trust, setTrust] = useState(null);

  // Unread messages + public rating. (Comments are not counted here: opening that page clears bell entries.)
  useEffect(() => {
    api('/conversations').then((d) => setUnread(d.unreadTotal)).catch(() => {});
    api(`/brokers/${user.id}`).then(setRating).catch(() => {}); // only exists once the broker is verified
    api('/subscriptions/me').then(setPlan).catch(() => {});
    api('/trusted/me').then(setTrust).catch(() => {});
  }, [user.id]);

  const load = useCallback(() => {
    api('/properties/mine')
      .then((items) => setState({ items }))
      .catch((err) => setState({ error: err.message }));
  }, []);
  useEffect(load, [load]);

  const confirmDelete = async () => {
    try {
      await api(`/properties/${toDelete.id}`, { method: 'DELETE' });
      setNotice(`"${toDelete.title}" was deleted.`);
      setToDelete(null);
      load();
    } catch (err) {
      setNotice(err.message);
      setToDelete(null);
    }
  };

  const items = state.items || [];
  const count = (status) => items.filter((p) => p.approvalStatus === status).length;
  const atLimit = plan && plan.listingLimit !== null && plan.listingsUsed >= plan.listingLimit;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Broker dashboard</h1>
          <p className="mt-1 text-gray-600">Hello, {user.fullName}.</p>
        </div>
        <div className="flex gap-3">
          <Link to="/broker/profile" className="rounded border border-gray-300 px-4 py-2 text-sm hover:bg-white">Profile settings</Link>
          {atLimit ? (
            <Link to="/broker/plan" className="flex items-center gap-1 rounded bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700">
              <Crown className="h-4 w-4" aria-hidden="true" /> Upgrade to add more
            </Link>
          ) : (
            <Link to="/broker/properties/new" className="flex items-center gap-1 rounded bg-forest px-4 py-2 text-sm font-semibold text-white hover:bg-forest/90">
              <Plus className="h-4 w-4" aria-hidden="true" /> Add property
            </Link>
          )}
        </div>
      </div>

      {brokerProfile && brokerProfile.verificationStatus !== 'approved' && (
        <p role="status" className="mt-6 rounded bg-amber-50 p-3 text-sm text-amber-900">
          Your broker account is <strong>{brokerProfile.verificationStatus}</strong>. An admin will verify it. You can still prepare listings.
        </p>
      )}
      {plan && (
        <Link to="/broker/plan" className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded border border-gray-200 bg-white p-3 text-sm hover:border-forest">
          <span className="flex items-center gap-2">
            <Crown className={`h-4 w-4 ${plan.plan === 'premium' ? 'text-amber-600' : 'text-gray-400'}`} aria-hidden="true" />
            <strong>{plan.plan === 'premium' ? 'Premium plan' : 'Free plan'}</strong>
            {plan.plan === 'premium'
              ? <span className="text-gray-600">until {formatDate(plan.expiresAt)}, unlimited listings</span>
              : <span className="text-gray-600">{plan.listingsUsed} of {plan.listingLimit} listings used</span>}
          </span>
          <span className="text-forest underline">{plan.plan === 'premium' ? 'Manage plan' : 'See Premium'}</span>
        </Link>
      )}
      {trust && trust.verified && (
        <Link to="/broker/trusted" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-gray-200 bg-white p-3 text-sm hover:border-forest">
          <span className="flex items-center gap-2">
            <ShieldCheck className={`h-4 w-4 ${trust.trusted ? 'text-amber-600' : 'text-gray-400'}`} aria-hidden="true" />
            <strong>{trust.trusted ? 'Trusted Broker' : 'Trusted badge'}</strong>
            <span className="text-gray-600">{trust.trusted ? `active until ${formatDate(trust.trustedUntil)}` : 'Get the gold badge for extra trust'}</span>
          </span>
          <span className="text-forest underline">{trust.trusted ? 'Manage' : 'Learn more'}</span>
        </Link>
      )}
      {notice && <p role="status" className="mt-4 rounded bg-green-50 p-3 text-sm text-green-900">{notice}</p>}

      <dl className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[['Total listings', items.length], ['Approved', count('approved')], ['Pending approval', count('pending')], ['Rejected', count('rejected')]].map(([label, n]) => (
          <div key={label} className="rounded border border-gray-200 bg-white p-4">
            <dt className="text-xs uppercase tracking-wider text-gray-500">{label}</dt>
            <dd className="mt-1 font-serif text-3xl">{n}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Link to="/broker/messages" className="rounded border border-gray-200 bg-white p-4 hover:border-forest">
          <p className="text-xs uppercase tracking-wider text-gray-500">Unread messages</p>
          <p className="mt-1 font-serif text-3xl">{unread ?? '–'}</p>
        </Link>
        <Link to="/broker/comments" className="rounded border border-gray-200 bg-white p-4 hover:border-forest">
          <p className="text-xs uppercase tracking-wider text-gray-500">Comments</p>
          <p className="mt-2 text-sm text-forest underline">See comments on my listings</p>
        </Link>
        <Link to={`/brokers/${user.id}#reviews`} className="rounded border border-gray-200 bg-white p-4 hover:border-forest">
          <p className="text-xs uppercase tracking-wider text-gray-500">My rating</p>
          {rating && rating.averageRating !== null
            ? <p className="mt-2 flex items-center gap-2"><Stars value={rating.averageRating} /><span className="text-sm">{rating.averageRating} ({rating.reviewCount})</span></p>
            : <p className="mt-2 text-sm text-gray-500">{rating ? 'No reviews yet' : 'Shown after verification'}</p>}
        </Link>
      </div>

      <h2 className="mt-10 text-2xl">My listings</h2>
      {state.loading && <LoadingSpinner />}
      {state.error && <ErrorMessage message={state.error} onRetry={load} />}
      {state.items && items.length === 0 && (
        <EmptyState title="No listings yet" message="Add your first property. It will be reviewed by an admin before it appears publicly."
          action={<Link to="/broker/properties/new" className="rounded bg-forest px-4 py-2 text-white">Add property</Link>} />
      )}

      {items.length > 0 && (
        <div className="mt-4 overflow-x-auto rounded border border-gray-200 bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-ivory text-xs uppercase tracking-wider text-gray-600">
              <tr>
                <th className="px-4 py-3">Property</th><th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Approval</th><th className="px-4 py-3">Availability</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{p.title}{p.featured && <span className="ml-2 rounded bg-gold px-1.5 py-0.5 align-middle text-[10px] font-semibold uppercase text-midnight">Featured</span>}</p>
                    <p className="text-xs text-gray-500">{CATEGORY_LABELS[p.category]} · {p.area}, {p.city}</p>
                    {p.approvalStatus === 'rejected' && p.rejectionReason && <p className="text-xs text-red-700">Reason: {p.rejectionReason}</p>}
                  </td>
                  <td className="px-4 py-3">{formatPrice(p.price, p.purpose)}</td>
                  <td className="px-4 py-3"><span className={`rounded px-2 py-1 text-xs font-medium capitalize ${APPROVAL_STYLES[p.approvalStatus]}`}>{p.approvalStatus}</span></td>
                  <td className="px-4 py-3 capitalize">{p.availabilityStatus}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Link to={`/properties/${p.id}`} aria-label={`View ${p.title}`} className="rounded p-2 hover:bg-ivory"><Eye className="h-4 w-4" /></Link>
                      {p.approvalStatus === 'approved' && <Link to={`/broker/featured?property=${p.id}`} aria-label={`Feature ${p.title}`} className="rounded p-2 text-amber-600 hover:bg-ivory"><Star className="h-4 w-4" /></Link>}
                      <Link to={`/broker/properties/${p.id}/edit`} aria-label={`Edit ${p.title}`} className="rounded p-2 hover:bg-ivory"><Pencil className="h-4 w-4" /></Link>
                      <button onClick={() => setToDelete(p)} aria-label={`Delete ${p.title}`} className="rounded p-2 text-red-700 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmationDialog
        open={!!toDelete}
        danger
        title="Delete this listing?"
        message={toDelete ? `"${toDelete.title}" and its photos will be permanently removed.` : ''}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
