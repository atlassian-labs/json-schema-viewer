import { addRecentlyViewedLink, clearRecentlyViewedLinks, getRecentlyViewedLinks, shouldPersistSchemaUrl } from '../recently-viewed';

describe('recent schema history privacy', () => {
  beforeEach(() => window.localStorage.clear());

  test.each([
    'https://example.test/schema.json?token=secret',
    'https://user:password@example.test/schema.json',
    'http://localhost:8080/schema.json',
  ])('does not persist sensitive or local URL %s', url => {
    expect(shouldPersistSchemaUrl(url)).toBe(false);
    addRecentlyViewedLink({ title: 'schema', url });
    expect(getRecentlyViewedLinks() || []).toEqual([]);
  });

  test('persists ordinary public URLs and can clear the history', () => {
    addRecentlyViewedLink({ title: 'schema', url: 'https://example.test/schema.json' });
    expect(getRecentlyViewedLinks()).toEqual([{ title: 'schema', url: 'https://example.test/schema.json' }]);
    clearRecentlyViewedLinks();
    expect(getRecentlyViewedLinks() || []).toEqual([]);
  });
});
