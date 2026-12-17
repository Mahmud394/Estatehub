import { useEffect } from 'react';
import { useLocation, useNavigationType, matchPath } from 'react-router-dom';
import { formatTitle } from '../hooks/useDocumentTitle.js';

// Also scrolls to the top when you open a new page (for example View Details on a home page card),
// so a page never opens halfway down. Back/forward keep the browser's own scroll position.
//
// Sets the browser tab title for every page from one list, so each page does not need its own code.
// Pages that know a better title once their data loads (a property name, a broker name)
// call useDocumentTitle(...) themselves; this list gives them a sensible title while loading.
const HOME_TITLE = 'EstateHub';

const TITLES = [
  ['/', null], // home uses HOME_TITLE
  ['/properties', 'Properties for sale and rent'],
  ['/properties/:id', 'Property details'],
  ['/brokers', 'Find a broker'],
  ['/brokers/:id', 'Broker profile'],
  ['/assistant', 'EstateAI assistant'],
  ['/about', 'About EstateHub'],
  ['/terms', 'Terms and conditions'],
  ['/privacy', 'Privacy policy'],
  ['/login', 'Log in'],
  ['/register', 'Create an account'],
  ['/forgot-password', 'Forgot password'],
  ['/reset-password', 'Reset password'],
  ['/favorites', 'My favorites'],
  ['/saved-searches', 'Saved searches'],
  ['/client/plan', 'Premium plan'],
  ['/messages', 'Messages'],
  ['/messages/:id', 'Messages'],
  ['/account', 'My account'],
  ['/broker', 'Broker dashboard'],
  ['/broker/properties/new', 'Add a property'],
  ['/broker/properties/:id/edit', 'Edit property'],
  ['/broker/profile', 'My broker profile'],
  ['/broker/messages', 'Messages'],
  ['/broker/messages/:id', 'Messages'],
  ['/broker/comments', 'Comments on my listings'],
  ['/broker/plan', 'My plan'],
  ['/broker/featured', 'Feature a listing'],
  ['/broker/trusted', 'Trusted badge'],
  ['/admin', 'Admin dashboard'],
  ['/admin/listings', 'Admin: listings'],
  ['/admin/brokers', 'Admin: brokers'],
  ['/admin/users', 'Admin: users'],
  ['/admin/moderation', 'Admin: moderation'],
  ['/admin/reports', 'Admin: reports'],
  ['/admin/subscriptions', 'Admin: plans'],
  ['/admin/featured', 'Admin: featured listings'],
  ['/admin/trusted', 'Admin: trusted badges'],
  ['/admin/audit', 'Admin: audit log'],
];

export default function TitleManager() {
  const { pathname, hash } = useLocation();
  const navType = useNavigationType();

  useEffect(() => {
    if (navType === 'POP') return;
    if (hash) {
      const el = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (el) { el.scrollIntoView(); return; }
    }
    window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    const hit = TITLES.find(([path]) => matchPath({ path, end: true }, pathname));
    if (!hit) document.title = formatTitle('Page not found');
    else document.title = hit[1] ? formatTitle(hit[1]) : HOME_TITLE;
  }, [pathname]);
  return null;
}
