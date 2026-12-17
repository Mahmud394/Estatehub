import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Building2, Menu, X, ChevronDown } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import NotificationBell from './NotificationBell.jsx';

const LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/properties?purpose=sale', label: 'Buy' },
  { to: '/properties?purpose=rent', label: 'Rent' },
  { to: '/properties?category=commercial', label: 'Commercial' },
  { to: '/brokers', label: 'Find a Broker' },
  { to: '/assistant', label: 'AI Assistant' },
];

// Account-menu links per role. Admin tools arrive in Phase 6.
const MENU = {
  client: [
    { to: '/messages', label: 'Messages' },
    { to: '/favorites', label: 'Saved properties' },
    { to: '/saved-searches', label: 'Saved searches' },
    { to: '/client/plan', label: 'Premium' },
    { to: '/account', label: 'My account' },
  ],
  broker: [
    { to: '/broker', label: 'My dashboard' },
    { to: '/broker/messages', label: 'Messages' },
    { to: '/broker/comments', label: 'Comments' },
    { to: '/broker/plan', label: 'My plan' },
    { to: '/broker/featured', label: 'Feature a listing' },
    { to: '/broker/trusted', label: 'Trusted badge' },
    { to: '/broker/profile', label: 'Profile settings' },
  ],
  admin: [
    { to: '/admin', label: 'Admin dashboard' },
    { to: '/admin/reports', label: 'Reports' },
    { to: '/admin/audit', label: 'Audit log' },
  ],
};

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const onHome = useLocation().pathname === '/'; // transparent over the hero until you scroll
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [solid, setSolid] = useState(false);
  const menuRef = useRef(null);
  const menuButtonRef = useRef(null);
  const { pathname } = useLocation();

  // The account menu closes when you click anywhere else, press Escape, or go to another page.
  useEffect(() => {
    if (!menu) return undefined;
    const onDown = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenu(false); };
    const onKey = (e) => { if (e.key === 'Escape') { setMenu(false); menuButtonRef.current?.focus(); } };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [menu]);
  useEffect(() => { setMenu(false); setOpen(false); }, [pathname]);

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLogout = async () => {
    await logout();
    setMenu(false);
    setOpen(false);
    navigate('/');
  };

  const linkClass = ({ isActive }) =>
    `text-sm font-medium transition-colors hover:text-gold ${isActive ? 'text-gold' : 'text-ivory'}`;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${
        solid || open
          ? 'bg-midnight/95 shadow-lg backdrop-blur'
          : onHome
            ? 'bg-transparent'
            : 'bg-midnight/90 backdrop-blur-sm'
      }`}
    >
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6" aria-label="Main">
        <Link to="/" className="flex items-center gap-2 text-ivory">
          <Building2 className="h-6 w-6 text-gold" aria-hidden="true" />
          <span className="font-serif text-xl font-semibold tracking-wide">EstateHub</span>
        </Link>

        <div className="hidden items-center gap-7 md:flex">
          {LINKS.map((l) => (
            <NavLink key={l.label} to={l.to} end={l.end} className={linkClass}>
              {l.label}
            </NavLink>
          ))}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {user && <NotificationBell />}
          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                ref={menuButtonRef}
                onClick={() => setMenu((m) => !m)}
                aria-expanded={menu}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded border border-gold/50 px-3 py-1.5 text-sm text-ivory hover:border-gold"
              >
                {user.fullName.split(' ')[0]}
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </button>
              {menu && (
                <div role="menu" className="absolute right-0 mt-2 w-48 rounded bg-white py-2 text-sm text-midnight shadow-xl">
                  <p className="px-4 pb-2 text-xs uppercase tracking-wider text-gray-500">{user.role}</p>
                  {MENU[user.role].map((m) => (
                    <Link key={m.to} role="menuitem" to={m.to} onClick={() => setMenu(false)} className="block px-4 py-2 hover:bg-ivory">
                      {m.label}
                    </Link>
                  ))}
                  <button role="menuitem" onClick={handleLogout} className="block w-full px-4 py-2 text-left hover:bg-ivory">
                    Log out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link to="/login" className="text-sm font-medium text-ivory hover:text-gold">Login</Link>
              <Link to="/register" className="rounded bg-gold px-4 py-2 text-sm font-semibold text-midnight hover:bg-gold/90">
                Get Started
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
        {user && <NotificationBell />}
        <button
          className="text-ivory"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
        >
          {open ? <X /> : <Menu />}
        </button>
        </div>
      </nav>

      {open && (
        <div className="space-y-1 border-t border-white/10 px-4 pb-4 pt-2 md:hidden">
          {LINKS.map((l) => (
            <NavLink key={l.label} to={l.to} end={l.end} onClick={() => setOpen(false)} className={(s) => `block py-2 ${linkClass(s)}`}>
              {l.label}
            </NavLink>
          ))}
          {user ? (
            <>
              {MENU[user.role].map((m) => (
                <Link key={m.to} to={m.to} onClick={() => setOpen(false)} className="block py-2 text-sm text-ivory">{m.label}</Link>
              ))}
              <button onClick={handleLogout} className="block py-2 text-sm text-ivory">Log out</button>
            </>
          ) : (
            <div className="flex gap-3 pt-2">
              <Link to="/login" onClick={() => setOpen(false)} className="text-sm text-ivory">Login</Link>
              <Link to="/register" onClick={() => setOpen(false)} className="rounded bg-gold px-4 py-2 text-sm font-semibold text-midnight">Get Started</Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
