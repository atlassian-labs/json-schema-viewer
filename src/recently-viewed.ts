export type RecentlyViewedLink = {
  title: string;
  url: string;
};

type StorageRoot = {
  links: Array<RecentlyViewedLink>;
};

const LOCAL_STORAGE_KEY = 'recently-viewed.v1';
const MAXIMUM_RECENT = 10;
const MAXIMUM_TITLE_LENGTH = 200;
const MAXIMUM_URL_LENGTH = 2048;

export function shouldPersistSchemaUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.href.length > MAXIMUM_URL_LENGTH) return false;
    if (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return false;
    return !Array.from(url.searchParams.keys()).some(key =>
      /token|secret|auth|signature|credential|password|api[-_]?key/i.test(key)
    );
  } catch {
    return false;
  }
}

function storage(): Storage | undefined {
  try { return window.localStorage; } catch { return undefined; }
}

function validLink(value: unknown): value is RecentlyViewedLink {
  if (value === null || typeof value !== 'object') return false;
  const link = value as Partial<RecentlyViewedLink>;
  return typeof link.title === 'string' && link.title.length <= MAXIMUM_TITLE_LENGTH &&
    typeof link.url === 'string' && link.url.length <= MAXIMUM_URL_LENGTH && shouldPersistSchemaUrl(link.url);
}

function loadStorageRoot(): StorageRoot | undefined {
  try {
    const recentlyViewed = storage()?.getItem(LOCAL_STORAGE_KEY);
    if (!recentlyViewed || recentlyViewed.length > 100_000) return undefined;
    const root: unknown = JSON.parse(recentlyViewed);
    if (root === null || typeof root !== 'object' || !Array.isArray((root as StorageRoot).links)) return undefined;
    return { links: (root as StorageRoot).links.filter(validLink).slice(0, MAXIMUM_RECENT) };
  } catch (e) {
    return undefined;
  }
}

function saveStorageRoot(root: StorageRoot): void {
  try { storage()?.setItem(LOCAL_STORAGE_KEY, JSON.stringify(root)); } catch { /* History is optional. */ }
}

export function getRecentlyViewedLinks(): Array<RecentlyViewedLink> | undefined {
  return loadStorageRoot()?.links;
}

export function clearRecentlyViewedLinks(): void {
  try { storage()?.removeItem(LOCAL_STORAGE_KEY); } catch { /* History is optional. */ }
}

export function addRecentlyViewedLink(link: RecentlyViewedLink): void {
  if (!validLink(link)) return;
  link = { title: link.title.slice(0, MAXIMUM_TITLE_LENGTH), url: link.url };
  let root = loadStorageRoot();

  if (!root) {
    root = {
      links: [link]
    };
  } else {
    const previousLinks = root.links;
    const linksWithoutCurrent = previousLinks.filter(prevLink => link.url !== prevLink.url);
    root = {
      links: [link, ...linksWithoutCurrent].slice(0, MAXIMUM_RECENT)
    };
  }

  saveStorageRoot(root);
}
