import { useEffect } from 'react';

export const SITE_NAME = 'EstateHub';

// "Properties" -> "Properties | EstateHub"
export const formatTitle = (title) => (title ? `${title} | ${SITE_NAME}` : SITE_NAME);

// Sets the browser tab title. Pass nothing (null/undefined) to leave the current title alone,
// which is handy while a page is still loading its data.
export function useDocumentTitle(title) {
  useEffect(() => {
    if (title) document.title = formatTitle(title);
  }, [title]);
}
