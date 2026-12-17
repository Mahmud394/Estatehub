// Shared "how to pay" box for every manual payment form (broker plan, featured listing, Trusted badge, client Premium).
// The QR is the project's bKash / Bangla QR. To change it, replace client/public/payment-qr.jpg and the number below
// (or set PAYMENT_NUMBER on the server, which takes priority for the number shown in the text).
const QR_SRC = '/payment-qr.jpg';
const DEFAULT_NUMBER = '01701102547';

export default function PaymentBox({ amount, number, children }) {
  return (
    <div className="rounded bg-gray-50 p-3 text-sm text-gray-700">
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <figure className="shrink-0 text-center">
          <a href={QR_SRC} target="_blank" rel="noreferrer" title="Open the QR code full size">
            <img src={QR_SRC} alt={`Bangla QR code for bKash, number ${number || DEFAULT_NUMBER}`} width="176" className="h-auto rounded-lg border border-gray-200 bg-white" />
          </a>
          <figcaption className="mt-1 text-xs text-gray-500">Scan with bKash or a bank app</figcaption>
        </figure>
        <div className="space-y-2">
          <p>
            Send <strong>{amount}</strong> by bKash to <strong>{number || DEFAULT_NUMBER}</strong>, or scan the QR code.
          </p>
          <p>{children}</p>
        </div>
      </div>
    </div>
  );
}
