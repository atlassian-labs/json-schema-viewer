import { getViewPathRoutingMode, type ViewPathRoutingMode } from './routing-mode';

export type PathElement = {
  title: string;
  reference: string;
};

export function shouldUseFragmentForSchemaUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.search.length > 0 || url.username.length > 0 || url.password.length > 0 ||
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  } catch {
    return false;
  }
}

export function linkTo(basePathSegments: Array<string>, references: Array<string>): string {
  const firstSection = basePathSegments.length === 0 ? '/' : '/' + basePathSegments.join('/') + '/';
  return firstSection + references.map(ref => encodeURIComponent(ref)).join('/');
}

function linkToComponentInUrl(
  basePathSegments: Array<string>,
  component: string,
  url: string,
  mode: ViewPathRoutingMode,
): string {
  const path = linkTo(basePathSegments, [component]);
  if (mode === 'fragment') {
    return shouldUseFragmentForSchemaUrl(url)
      ? `/#${path}?schema-url=${encodeURIComponent(url)}`
      : `/?url=${encodeURIComponent(url)}#${path}`;
  }

  return shouldUseFragmentForSchemaUrl(url)
    ? `${path}#schema-url=${encodeURIComponent(url)}`
    : `${path}?url=${encodeURIComponent(url)}`;
}

export function linkToRoot(
  basePathSegments: Array<string>,
  url: string,
  mode: ViewPathRoutingMode = getViewPathRoutingMode(),
): string {
  return linkToComponentInUrl(basePathSegments, '#', url, mode);
}

export function externalLinkTo(
  basePathSegments: Array<string>,
  externalRef: string,
  mode: ViewPathRoutingMode = getViewPathRoutingMode(),
): string | null {
  try {
    const parsedUrl = new URL(externalRef);

    // Do not rewrite the protocol (e.g. http -> https) of the external reference: the generated link must point at
    // the same URL as the $ref itself. Browsers may still block fetching an http: URL from an https: page as mixed
    // content, in which case the schema loader shows its regular load failure state. Silently switching the
    // protocol is surprising behaviour (see issue #34) and often points at a URL that does not exist at all.
    const pathSegment = parsedUrl.hash.startsWith('#') ? parsedUrl.hash : '#';
    parsedUrl.hash = '';
    const url = parsedUrl.toString();
    return linkToComponentInUrl(basePathSegments, pathSegment, url, mode);
  } catch(e) {
    return null;
  }
}
