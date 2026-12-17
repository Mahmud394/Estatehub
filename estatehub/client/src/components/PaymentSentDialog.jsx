import { useEffect, useRef, useState } from 'react';
import { BellRing, CheckCircle2, Clock, Mail } from 'lucide-react';
import { PAYMENT_SENT_EVENT } from '../services/planPrompt.js';

// Opens after a payment request is sent (broker plan, featured listing, Trusted badge, client Premium):
// "we got it, an admin will check it within 24 hours, you will be told by notification and email".
export default function PaymentSentDialog() {
  const ref = useRef(null);
  const okRef = useRef(null);
  const [what, setWhat] = useState(null);

  useEffect(() => {
    const onSent = (e) => setWhat(e.detail?.what || 'your payment');
    window.addEventListener(PAYMENT_SENT_EVENT, onSent);
    return () => window.removeEventListener(PAYMENT_SENT_EVENT, onSent);
  }, []);

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (what && !dlg.open) {
      dlg.showModal();
      requestAnimationFrame(() => okRef.current?.focus());
    }
    if (!what && dlg.open) dlg.close();
  }, [what]);

  const close = () => setWhat(null);
  const steps = [
    [Clock, 'An admin checks your payment', 'This usually takes less than 24 hours.'],
    [BellRing, 'You get a notification', 'It appears on the bell at the top of the page.'],
    [Mail, 'You get an email', 'It tells you if the request was approved or rejected.'],
  ];

  return (
    <dialog
      ref={ref}
      onCancel={(e) => { e.preventDefault(); close(); }}
      aria-labelledby="payment-sent-title"
      className="plan-dialog m-auto w-[calc(100%-2rem)] max-w-md overflow-hidden rounded-2xl border-0 bg-white p-0 shadow-2xl backdrop:bg-midnight/70 backdrop:backdrop-blur-sm"
    >
      {what && (
        <div className="max-h-[calc(100vh-2rem)] overflow-y-auto">
          <div className="bg-midnight px-6 pb-6 pt-7 text-center text-white [background-image:radial-gradient(120%_140%_at_100%_0%,rgba(23,76,60,0.95),rgba(16,24,32,0)_60%)]">
            <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-gold/15 ring-1 ring-gold/40">
              <CheckCircle2 className="h-7 w-7 text-gold" aria-hidden="true" />
            </span>
            <h2 id="payment-sent-title" className="mt-4 font-serif text-3xl leading-tight">We received your payment</h2>
            <p className="mt-2 text-sm text-white/75">Your request for {what} is waiting for an admin to check it.</p>
          </div>
          <div className="bg-ivory px-6 py-5">
            <ol className="space-y-4">
              {steps.map(([Icon, title, text], i) => (
                <li key={title} className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-forest shadow-sm ring-1 ring-black/5">
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-semibold text-midnight"><span className="sr-only">Step {i + 1}: </span>{title}</p>
                    <p className="text-sm text-gray-600">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <button
              type="button"
              ref={okRef}
              onClick={close}
              className="mt-6 w-full rounded-lg bg-forest px-5 py-2.5 font-semibold text-white shadow-md transition hover:bg-forest/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
            >
              OK, got it
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
