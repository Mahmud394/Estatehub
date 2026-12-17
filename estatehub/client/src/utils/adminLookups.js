import { api } from '../services/api.js';

// Look-ups for EntityPicker. Each returns [{ id, primary, secondary }].
const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v != null)).toString();

export const findUsers = (role) => async (text) => {
  const d = await api(`/admin/users?${qs({ role, status: 'active', q: text, limit: 8 })}`);
  return d.items.map((u) => ({ id: u.id, primary: u.fullName, secondary: u.email }));
};

// Only approved listings can be featured.
export const findListings = async (text) => {
  const d = await api(`/admin/properties?${qs({ status: 'approved', q: text, limit: 8 })}`);
  return d.items.map((p) => ({ id: p.id, primary: p.title, secondary: `${[p.area, p.city].filter(Boolean).join(', ')} · by ${p.brokerName}` }));
};
