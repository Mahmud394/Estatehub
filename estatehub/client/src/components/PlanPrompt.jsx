import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Crown, Minus, X } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PLAN_PROMPT_FLAG, PLAN_SHOWN_KEY, PLAN_LIMIT_EVENT } from '../services/planPrompt.js';

const money = (n) => `৳${Number(n).toLocaleString('en-US')}`;

// Shows the Free vs Premium choice to Free brokers and Free clients:
//  - after they log in or register, and once per browser session for a user who is still logged in ("welcome"), and
//  - whenever they hit a Free plan limit (listing limit, saved-search limit, alerts) ("limit").
// Premium users and admins never see it. The backend still enforces every limit; this is only the nudge.
export default function PlanPrompt() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const ref = useRef(null);
  const primaryRef = useRef(null);
  const [state, setState] = useState(null); // { mode, message, info } or null when closed

  const role = user && (user.role === 'broker' || user.role === 'client') ? user.role : null;
  const planPath = role === 'broker' ? '/broker/plan' : '/client/plan';

  const loadInfo = async () => {
    const d = await api(role === 'broker' ? '/subscriptions/me' : '/client-plan/me');
    return role === 'broker'
      ? { plan: d.plan, limit: d.listingLimit, used: d.listingsUsed, monthly: d.prices.monthly, yearly: d.prices.yearly }
      : { plan: d.plan, limit: d.freeLimit, premiumLimit: d.premiumLimit, used: d.savedSearchesUsed, monthly: d.prices.monthly, yearly: d.prices.yearly };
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
    if (state && !dlg.open) {
      dlg.showModal();
      // Start on the main button (not the close X) so keyboard users can just press Enter.
      requestAnimationFrame(() => primaryRef.current?.focus());
    }
    if (!state && dlg.open) dlg.close();
  }, [state]);

  const close = () => setState(null);
  const go = () => { close(); if (pathname !== planPath) navigate(planPath); };

  const info = state?.info;
  const isBroker = role === 'broker';
  const isLimit = state?.mode === 'limit';
  const firstName = user?.fullName?.split(' ')[0];
  const used = info?.used ?? 0;
  const limit = info?.limit ?? (isBroker ? 5 : 2);
  const pct = Math.min(100, Math.round((used / Math.max(limit, 1)) * 100));
  const unit = isBroker ? 'listings' : 'saved searches';

  const freeFeatures = isBroker
    ? [[true, `Up to ${limit} listings`], [true, 'Messages, comments and reviews'], [false, 'More than ' + limit + ' listings']]
    : [[true, `${limit} saved searches`], [true, 'Messages, favorites and reviews'], [false, 'Alerts for new matches']];
  const premiumFeatures = isBroker
    ? ['Unlimited listings', 'Pay monthly or yearly', 'Featured listings and the Trusted badge as add-ons']
    : [`${info?.premiumLimit ?? 20} saved searches`, 'Alerts by notification and email', 'Pay monthly or yearly'];

  return (
    <dialog
      ref={ref}
      onCancel={(e) => { e.preventDefault(); close(); }}
      aria-labelledby="plan-prompt-title"
      aria-describedby="plan-prompt-desc"
      className="plan-dialog m-auto w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-2xl border-0 bg-white p-0 shadow-2xl backdrop:bg-midnight/70 backdrop:backdrop-blur-sm"
    >
      {state && (
        <div className="max-h-[calc(100vh-2rem)] overflow-y-auto">
          {/* Header */}
          <div className="relative bg-midnight px-6 pb-7 pt-6 text-white sm:px-8 [background-image:radial-gradient(120%_140%_at_100%_0%,rgba(23,76,60,0.95),rgba(16,24,32,0)_60%)]">
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="absolute right-3 top-3 rounded-full p-2 text-white/70 transition hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-gold/15 ring-1 ring-gold/40">
              <Crown className="h-6 w-6 text-gold" aria-hidden="true" />
            </span>
            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-gold">
              {isLimit ? 'Free plan limit reached' : firstName ? `Welcome, ${firstName}` : 'Welcome'}
            </p>
            <h2 id="plan-prompt-title" className="mt-1 font-serif text-3xl leading-tight sm:text-4xl">
              {isLimit ? 'Unlock more with Premium' : 'You are on the Free plan'}
            </h2>
            <p id="plan-prompt-desc" className="mt-2 max-w-lg text-sm text-white/75 sm:text-base">
              {isLimit && state.message
                ? state.message
                : isBroker
                  ? 'List more homes and reach more buyers. Upgrade whenever you are ready.'
                  : 'Save more searches and get alerted the moment a matching home is listed.'}
            </p>
          </div>

          {/* Body */}
          <div className="bg-ivory px-6 py-6 sm:px-8">
            {info && (
              <div className="mb-5 rounded-xl bg-white p-4 shadow-sm ring-1 ring-black/5">
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium text-gray-700">Your {unit}</span>
                  <span className="font-semibold text-midnight">{used} of {limit} used</span>
                </div>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={limit}
                  aria-valuenow={Math.min(used, limit)}
                  aria-label={`${used} of ${limit} ${unit} used`}
                  className="mt-2 h-2 overflow-hidden rounded-full bg-gray-200"
                >
                  <div className={`h-full rounded-full ${pct >= 100 ? 'bg-amber-500' : 'bg-forest'}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              {/* Free */}
              <section className="rounded-xl bg-white p-5 ring-1 ring-black/10">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-xl">Free</h3>
                  <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">Your plan</span>
                </div>
                <p className="mt-2 font-serif text-3xl">{money(0)}</p>
                <ul className="mt-4 space-y-2.5 text-sm">
                  {freeFeatures.map(([ok, text]) => (
                    <li key={text} className={`flex items-start gap-2 ${ok ? 'text-gray-700' : 'text-gray-400'}`}>
                      {ok
                        ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
                        : <Minus className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Premium */}
              <section className="relative rounded-xl bg-white p-5 shadow-lg ring-2 ring-forest">
                <span className="absolute -top-3 right-4 rounded-full bg-gold px-3 py-0.5 text-xs font-bold uppercase tracking-wide text-midnight shadow-sm">
                  Recommended
                </span>
                <h3 className="font-serif text-xl text-forest">Premium</h3>
                <p className="mt-2 font-serif text-3xl">
                  {info?.monthly ? money(info.monthly) : 'Premium'}
                  {info?.monthly ? <span className="text-base text-gray-500"> / month</span> : null}
                </p>
                {info?.yearly ? <p className="text-xs text-gray-500">or {money(info.yearly)} / year</p> : <p className="text-xs">&nbsp;</p>}
                <ul className="mt-4 space-y-2.5 text-sm text-gray-800">
                  {premiumFeatures.map((text) => (
                    <li key={text} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <div className="mt-6 flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={close}
                className="rounded-lg px-4 py-2.5 text-sm font-medium text-gray-600 transition hover:bg-black/5 hover:text-midnight"
              >
                {isLimit ? 'Not now' : 'Continue with Free'}
              </button>
              <button
                type="button"
                ref={primaryRef}
                onClick={go}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-forest px-5 py-2.5 font-semibold text-white shadow-md transition hover:bg-forest/90 hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
              >
                See Premium plans
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
