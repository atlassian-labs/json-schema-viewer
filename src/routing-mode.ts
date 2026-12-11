import type { NavigateFunction, NavigateOptions } from 'react-router-dom';

export type ViewPathRoutingMode = 'fragment' | 'path';

declare const __VIEW_PATH_ROUTING_MODE__: ViewPathRoutingMode;

export function getViewPathRoutingMode(): ViewPathRoutingMode {
  return typeof __VIEW_PATH_ROUTING_MODE__ === 'undefined'
    ? 'fragment'
    : __VIEW_PATH_ROUTING_MODE__;
}

export function getCurrentRouteHref(location: { pathname: string; search: string; hash?: string }): string {
  if (getViewPathRoutingMode() === 'fragment') {
    return `${window.location.pathname}${window.location.search}#${location.pathname}${location.search}`;
  }

  return `${location.pathname}${location.search}${location.hash || ''}`;
}

export function navigateToRouteHref(
  navigate: NavigateFunction,
  href: string,
  options?: NavigateOptions,
): void {
  if (getViewPathRoutingMode() === 'path') {
    navigate(href, options);
    return;
  }

  const target = new URL(href, window.location.href);
  if (target.origin !== window.location.origin) {
    window.location.assign(target.href);
    return;
  }

  const route = target.hash.startsWith('#/')
    ? target.hash.slice(1)
    : `${target.pathname}${target.search}`;
  window.history.pushState(window.history.state, '', `${target.pathname}${target.search}${target.hash}`);
  navigate(route, { ...options, replace: true });
  window.history.replaceState(window.history.state, '', target.href);
}

function queryFromSearch(search: string): URLSearchParams {
  return new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
}

function mergeSearches(outerSearch: string, routeSearch: string): string {
  const outer = queryFromSearch(outerSearch);
  const route = queryFromSearch(routeSearch);
  const routeHasSource = route.has('url') || route.has('schema-url');

  if (routeHasSource) {
    outer.delete('url');
    outer.delete('schema-url');
  }

  route.forEach((value, key) => outer.append(key, value));

  const result = outer.toString();
  return result ? `?${result}` : '';
}

function splitRoute(hash: string): { pathname: string; search: string } | undefined {
  if (!hash.startsWith('#/')) return undefined;
  const route = hash.slice(1);
  const queryIndex = route.indexOf('?');
  return queryIndex < 0
    ? { pathname: route, search: '' }
    : { pathname: route.slice(0, queryIndex), search: route.slice(queryIndex) };
}

/**
 * Converts old or opposite-mode URLs before the router reads the initial
 * location. `replaceState` keeps this normalization out of browser history and
 * avoids making a second document request.
 */
export function normalizeInitialRoute(
  location: Pick<Location, 'pathname' | 'search' | 'hash'>,
  history: Pick<History, 'state' | 'replaceState'>,
  mode: ViewPathRoutingMode = getViewPathRoutingMode(),
): boolean {
  const hashRoute = splitRoute(location.hash);

  if (mode === 'fragment') {
    if (hashRoute) return false;

    const isAppPath = location.pathname !== '/' &&
      (location.pathname === '/start' || location.pathname.startsWith('/view/') || location.pathname.startsWith('/docs/'));
    const legacySchemaHash = location.hash.startsWith('#schema-url=')
      ? queryFromSearch(location.hash.slice(1))
      : undefined;

    if (!isAppPath && !legacySchemaHash) return false;

    const routeSearch = legacySchemaHash?.has('schema-url')
      ? `?schema-url=${encodeURIComponent(legacySchemaHash.get('schema-url') || '')}`
      : '';
    const targetSearch = legacySchemaHash?.has('schema-url') ? location.search : mergeSearches('', location.search);
    const target = `/${targetSearch}#${location.pathname}${routeSearch}`;
    history.replaceState(history.state, '', target);
    return true;
  }

  if (!hashRoute) return false;

  const routeParams = queryFromSearch(hashRoute.search);
  const routeSchemaUrl = routeParams.get('schema-url');
  routeParams.delete('schema-url');
  const routeSearch = routeParams.toString() ? `?${routeParams.toString()}` : '';
  const baseSearch = routeSchemaUrl
    ? (() => {
        const params = queryFromSearch(location.search);
        params.delete('url');
        params.delete('schema-url');
        const value = params.toString();
        return value ? `?${value}` : '';
      })()
    : location.search;
  const targetSearch = mergeSearches(baseSearch, routeSearch);
  const targetHash = routeSchemaUrl ? `#schema-url=${encodeURIComponent(routeSchemaUrl)}` : '';
  const target = `${hashRoute.pathname}${targetSearch}${targetHash}`;
  history.replaceState(history.state, '', target);
  return true;
}
