import { createRouter } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';

export function getRouter() {
  return createRouter({
    routeTree,
    scrollRestoration: true,
    // TanStack intent preloading: routes preload on hover/focus/touch of
    // <Link preload="intent"> (and any Link by default).
    defaultPreload: 'intent',
    defaultPreloadDelay: 50,
  });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
