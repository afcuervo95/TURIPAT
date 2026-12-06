import { TOURIST_NAV_ITEMS } from '@layouts/tourist-layout/tourist-nav';
import { PlaceDetailPage } from './places/pages/place-detail-page/place-detail-page';
import { TOURIST_ROUTES } from './tourist.routes';

describe('TOURIST_ROUTES', () => {
  it('redirects the tourist root to explore', () => {
    const panelRoute = TOURIST_ROUTES.find((route) => route.path === '' && route.children);
    const rootRoute = panelRoute?.children?.find((route) => route.path === '');

    expect(rootRoute?.redirectTo).toBe('explore');
  });

  it('registers a route for each tourist navigation item', () => {
    const panelRoute = TOURIST_ROUTES.find((route) => route.path === '' && route.children);
    const childPaths = panelRoute?.children?.map((route) => `/${route.path ?? ''}`) ?? [];

    expect(TOURIST_NAV_ITEMS.every((item) => childPaths.includes(item.route))).toBe(true);
  });

  it('place/:id abre la ficha del lugar (mockup 10 · T07)', async () => {
    const panelRoute = TOURIST_ROUTES.find((route) => route.path === '' && route.children);
    const placeRoute = panelRoute?.children?.find((route) => route.path === 'place/:id');

    expect(placeRoute?.title).toBe('Lugar · TURIPAT');
    await expect((placeRoute?.loadComponent as () => Promise<unknown>)()).resolves.toBe(
      PlaceDetailPage,
    );
  });
});
