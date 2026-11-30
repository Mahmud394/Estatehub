import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

// Label + input + inline error, wired for screen readers.
// Password fields get a show/hide button, so people can check what they typed (useful on phones).
export default function FormField({ id, label, error, hint, as = 'input', children, type, ...props }) {
  const Tag = as;
  const isPassword = Tag === 'input' && type === 'password';
  const [shown, setShown] = useState(false);
  const base =
    'w-full rounded border bg-white px-3 py-2 text-sm focus:outline-none focus:ring-1 ' +
    (isPassword ? 'pr-10 ' : '') +
    (error ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:border-forest focus:ring-forest');
  const field = (
    <Tag id={id} type={isPassword ? (shown ? 'text' : 'password') : type} className={base} aria-invalid={!!error}
      aria-describedby={error ? `${id}-err` : undefined} {...props}>
      {children}
    </Tag>
  );
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</label>
      {isPassword ? (
        <div className="relative">
          {field}
          <button
            type="button"
            onClick={() => setShown((v) => !v)}
            aria-label={shown ? 'Hide password' : 'Show password'}
            aria-pressed={shown}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-gray-500 hover:text-forest focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest"
          >
            {shown ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      ) : field}
      {hint && !error && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
      {error && <p id={`${id}-err`} className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}
