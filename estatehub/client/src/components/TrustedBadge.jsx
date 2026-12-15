import { ShieldCheck } from 'lucide-react';

// Gold badge for brokers who paid for the extra check (the normal "Verified broker" tick is free and separate).
export default function TrustedBadge({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded bg-gold/20 px-1.5 py-0.5 text-xs font-semibold text-midnight ${className}`} title="This broker's business details were checked by EstateHub">
      <ShieldCheck className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" /> Trusted
    </span>
  );
}
