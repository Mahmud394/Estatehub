import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

// "Continue with Google". Renders nothing unless VITE_GOOGLE_CLIENT_ID is set (so the site works without it).
// Google's own script draws the button and hands us an ID token, which the server verifies.
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const SRC = 'https://accounts.google.com/gsi/client?hl=en'; // hl=en: always English text

function loadScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  return new Promise((resolve, reject) => {
    let s = document.querySelector(`script[src="${SRC}"]`);
    if (!s) {
      s = document.createElement('script');
      s.src = SRC; s.async = true;
      document.head.appendChild(s);
    }
    s.addEventListener('load', resolve);
    s.addEventListener('error', reject);
  });
}

export default function GoogleButton({ role = 'client', onSuccess, onError }) {
  const { googleLogin } = useAuth();
  const box = useRef(null);
  const roleRef = useRef(role);
  const [failed, setFailed] = useState(false);
  roleRef.current = role; // the button is drawn once, but always sends the latest chosen role

  useEffect(() => {
    if (!CLIENT_ID) return undefined;
    let cancelled = false;
    loadScript().then(() => {
      if (cancelled || !box.current) return;
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: async ({ credential }) => {
          try {
            const result = await googleLogin(credential, roleRef.current);
            onSuccess?.(result);
          } catch (err) {
            onError?.(err.message);
          }
        },
      });
      window.google.accounts.id.renderButton(box.current, { theme: 'outline', size: 'large', text: 'continue_with', locale: 'en', width: 320 });
    }).catch(() => setFailed(true));
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!CLIENT_ID) return null;
  return (
    <div className="mt-6">
      <div className="mb-4 flex items-center gap-3 text-xs uppercase tracking-wide text-gray-500">
        <span className="h-px flex-1 bg-gray-200" />or<span className="h-px flex-1 bg-gray-200" />
      </div>
      {/* Our own English label is drawn underneath; Google's real (invisible) button sits on top and receives the click.
          This way the text is always English, whatever language Google picks for its button. */}
      <div className="relative mx-auto h-10 w-[320px] max-w-full">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center gap-3 rounded border border-gray-300 bg-white text-sm font-medium text-gray-700">
          <svg width="18" height="18" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.3l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.5-4.1 7-10.2 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>
          Continue with Google
        </div>
        <div ref={box} className="absolute inset-0 flex justify-center overflow-hidden opacity-[0.01]" />
      </div>
      {failed && <p className="mt-2 text-center text-sm text-red-700">Google sign-in could not load. Check your connection or use your email.</p>}
    </div>
  );
}
