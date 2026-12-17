import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';

// Search-as-you-type picker, so an admin can choose a person or a listing by name or email instead of typing an ID.
//   fetchOptions(text) -> Promise<[{ id, primary, secondary }]>     (called while the admin types, and once on focus)
//   value: the chosen { id, primary, secondary } or null            onChange(option | null)
export default function EntityPicker({ label, placeholder, fetchOptions, value, onChange }) {
  const uid = useId();
  const listId = `${uid}-list`;
  const [text, setText] = useState('');
  const [options, setOptions] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [state, setState] = useState('idle'); // idle | loading | error
  const seq = useRef(0);
  const box = useRef(null);

  // Look up matches 250 ms after the admin stops typing. An older, slower answer never replaces a newer one.
  useEffect(() => {
    if (!open || value) return undefined;
    const mine = ++seq.current;
    setState('loading');
    const t = setTimeout(() => {
      fetchOptions(text.trim())
        .then((rows) => { if (mine === seq.current) { setOptions(rows); setActive(rows.length ? 0 : -1); setState('idle'); } })
        .catch(() => { if (mine === seq.current) { setOptions([]); setState('error'); } });
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, open, value]);

  useEffect(() => {
    const away = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, []);

  const choose = (o) => { onChange(o); setText(''); setOpen(false); };
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((i) => Math.min(options.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === 'Enter' && open && active >= 0 && options[active]) { e.preventDefault(); choose(options[active]); }
    else if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div ref={box} className="relative w-full min-w-[16rem] max-w-md">
      <label htmlFor={`${uid}-in`} className="mb-1 block text-sm font-medium">{label}</label>
      {value ? (
        <div className="flex items-center justify-between gap-2 rounded border border-forest bg-forest/5 px-3 py-1.5 text-sm">
          <span className="min-w-0">
            <span className="block truncate font-semibold">{value.primary}</span>
            {value.secondary && <span className="block truncate text-xs text-gray-600">{value.secondary}</span>}
          </span>
          <button type="button" onClick={() => onChange(null)} aria-label={`Clear ${value.primary}`} className="shrink-0 rounded p-1 text-gray-500 hover:bg-black/5 hover:text-midnight">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <>
          <input
            id={`${uid}-in`}
            type="text"
            role="combobox"
            autoComplete="off"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && active >= 0 ? `${uid}-opt-${active}` : undefined}
            value={text}
            placeholder={placeholder}
            onChange={(e) => { setText(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKey}
            className="w-full rounded border border-gray-300 px-3 py-1.5 text-sm"
          />
          {open && (
            <ul id={listId} role="listbox" aria-label={label} className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded border border-gray-200 bg-white py-1 shadow-lg">
              {state === 'loading' && !options.length && <li className="px-3 py-2 text-sm text-gray-500">Searching…</li>}
              {state === 'error' && <li className="px-3 py-2 text-sm text-red-700">Could not search. Try again.</li>}
              {state === 'idle' && !options.length && <li className="px-3 py-2 text-sm text-gray-500">No match. Try a different name or email.</li>}
              {options.map((o, i) => (
                <li
                  key={o.id}
                  id={`${uid}-opt-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => { e.preventDefault(); choose(o); }}
                  onMouseEnter={() => setActive(i)}
                  className={`cursor-pointer px-3 py-2 text-sm ${i === active ? 'bg-forest/10' : ''}`}
                >
                  <span className="block font-medium">{o.primary}</span>
                  {o.secondary && <span className="block text-xs text-gray-600">{o.secondary}</span>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
