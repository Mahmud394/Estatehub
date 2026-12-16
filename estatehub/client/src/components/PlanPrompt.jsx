import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Crown } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PLAN_PROMPT_FLAG, PLAN_SHOWN_KEY, PLAN_LIMIT_EVENT } from '../services/planPrompt.js';

// Shows the Free vs Premium choice to Free brokers and Free clients:
//  - once right after they log in or register ("welcome"), and
//  - whenever they hit a Free plan limit (listing limit, saved-search limit, alerts) ("limit").
// Premium users and admins never see it. The backend still enforces every limit; this is only the nudge.
export default function PlanPrompt() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const ref = useRef(null);
  const [state, setState] = useState(null); // { mode, message, info } or null when closed

  const role = user && (user.role === 'broker' || user.role === 'client') ? user.role : null;
  const planPath = role === 'broker' ? '/broker/plan' : '/client/plan';

  const loadInfo = async () => {
    const d = await api(role === 'broker' ? '/subscriptions/me' : '/client-plan/me');
    return role === 'broker'
      ? { plan: d.plan, limit: d.listingLimit, used: d.listingsUsed, monthly: d.prices.monthly }
      : { plan: d.plan, limit: d.freeLimit, premiumLimit: d.premiumLimit, used: d.savedSearchesUsed, monthly: d.prices.monthly };
  };

  // Right after login / register: show it once, only for Free accounts.
  useEffect(() => {
    if (loading || !user) return;
    // Show it after every login/register (flag), and also once per browser session for a user who is still logged in
    // from before (cookie), so a returning Free user is reminded too. Never twice for the same user in one session.
    let show = false;
    try {
      const flagged = sessionStorage.getItem(PLAN_PROMPT_FLAG) === '1';
      sessionStorage.removeItem(PLAN_PROMPT_FLAG);
      show = flagged || sessionStorage.getItem(PLAN_SHOWN_KEY) !== String(user.id);
      sessionStorage.setItem(PLAN_SHOWN_KEY, String(user.id));
    } catch { show = false; /* storage blocked: skip the welcome prompt */ }
    if (!show || !role || pathname === planPath) return;
    loadInfo()
      .then((info) => { if (info.plan === 'free') setState({ mode: 'welcome', info }); })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading]);

  // When an API call is refused because of a Free plan limit (see services/api.js).
  useEffect(() => {
    if (!role) return undefined;
    const onLimit = async (e) => {
      let info = null;
      try { info = await loadInfo(); } catch { /* still show the message */ }
      setState({ mode: 'limit', message: e.detail?.message, info });
    };
    window.addEventListener(PLAN_LIMIT_EVENT, onLimit);
    return () => window.removeEventListener(PLAN_LIMIT_EVENT, onLimit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (state && !dlg.open) dlg.showModal();
    if (!state && dlg.open) dlg.close();
  }, [state]);

  const close = () => setState(null);
  const go = () => { close(); if (pathname !== planPath) navigate(planPath); };

  const info = state?.info;
  const isBroker = role === 'broker';
  const freeLine = isBroker
    ? `Up to ${info?.limit ?? 5} listings${info ? ` (${info.used} used)` : ''}`
    : `${info?.limit ?? 2} saved searches, no alerts${info ? ` (${info.used} used)` : ''}`;
  const premiumLine = isBroker
    ? 'Unlimited listings, plus featured listings and the Trusted badge'
    : `${info?.premiumLimit ?? 20} saved searches and alerts for new matching listings`;

  return (
    <dialog
      ref={ref}
      onCancel={(e) => { e.preventDefault(); close(); }}
      aria-labelledby="plan-prompt-title"
      className="w-full max-w-lg rounded bg-white p-6 shadow-2xl backdrop:bg-midnight/60"
    >
      {state && (
        <>
          <h2 id="plan-prompt-title" className="flex items-center gap-2 text-2xl">
            <Crown className="h-6 w-6 text-forest" aria-hidden="true" />
            {state.mode === 'limit' ? 'You reached your Free plan limit' : 'You are on the Free plan'}
          </h2>
          {state.mode === 'limit' && state.message && <p className="mt-2 text-gray-700">{state.message}</p>}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded border border-gray-200 p-3">
              <p className="font-semibold">Free</p>
              <p className="mt-1 text-sm text-gray-600">{freeLine}</p>
            </div>
            <div className="rounded border border-forest p-3">
              <p className="font-semibold text-forest">Premium</p>
              <p className="mt-1 text-sm text-gray-600">{premiumLine}</p>
              {info?.monthly ? <p className="mt-1 text-sm font-semibold">From ৳{info.monthly} per month</p> : null}
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" onClick={close} className="rounded border border-gray-300 px-4 py-2 hover:bg-gray-50">
              {state.mode === 'limit' ? 'Not now' : 'Continue with Free'}
            </button>
            <button type="button" onClick={go} autoFocus className="rounded bg-forest px-4 py-2 text-white hover:bg-forest/90">
              See Premium plans
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
