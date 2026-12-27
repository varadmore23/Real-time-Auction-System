import { useCallback } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { AuctionDetail } from '../pages';

/**
 * Click handler for links to a lot: the picture travels from where it was clicked to its place
 * on the lot's page. Browsers without view transitions simply follow the link.
 */
export function useOpenLot() {
  const navigate = useNavigate();
  return useCallback((event, path, picture) => {
    const plainClick = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
    if (!plainClick || !document.startViewTransition || !picture) return;
    event.preventDefault();
    AuctionDetail.preload().then(() => {
      picture.style.viewTransitionName = 'lot-picture';
      document.startViewTransition(() => {
        picture.style.viewTransitionName = '';
        flushSync(() => navigate(path));
        window.scrollTo(0, 0);
      });
    }).catch(() => navigate(path));
  }, [navigate]);
}
