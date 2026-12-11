import { normalizeInitialRoute, getViewPathRoutingMode } from '../routing-mode';

function runNormalization(
  pathname: string,
  search: string,
  hash: string,
  mode: 'fragment' | 'path',
) {
  const replaceState = jest.fn();
  const history = { state: { allowLocalNetwork: true }, replaceState } as unknown as History;
  const changed = normalizeInitialRoute({ pathname, search, hash } as Location, history, mode);
  return { changed, replaceState };
}

describe('view path routing mode', () => {
  test('defaults to fragment mode when webpack has not injected a mode', () => {
    expect(getViewPathRoutingMode()).toBe('fragment');
  });

  test('rewrites path URLs to fragment URLs without dropping the outer schema query', () => {
    const { changed, replaceState } = runNormalization(
      '/view/%23/%23%2Fdefinitions%2FAppSchema',
      '?url=https%3A%2F%2Fexample.test%2Fschema.json',
      '',
      'fragment',
    );

    expect(changed).toBe(true);
    expect(replaceState).toHaveBeenCalledWith(
      { allowLocalNetwork: true },
      '',
      '/?url=https%3A%2F%2Fexample.test%2Fschema.json#/view/%23/%23%2Fdefinitions%2FAppSchema',
    );
  });

  test('rewrites fragment URLs to path URLs and merges route query with outer query', () => {
    const { changed, replaceState } = runNormalization(
      '/',
      '',
      '#/view/%23/%23%2Fdefinitions?url=https%3A%2F%2Fexample.test%2Fschema.json',
      'path',
    );

    expect(changed).toBe(true);
    expect(replaceState).toHaveBeenCalledWith(
      { allowLocalNetwork: true },
      '',
      '/view/%23/%23%2Fdefinitions?url=https%3A%2F%2Fexample.test%2Fschema.json',
    );
  });

  test('rewrites old page routes and preserves a legacy private schema source in the fragment', () => {
    const schemaUrl = 'https://example.test/schema.json?token=secret';
    const { replaceState } = runNormalization(
      '/view/%23',
      '',
      `#schema-url=${encodeURIComponent(schemaUrl)}`,
      'fragment',
    );

    expect(replaceState).toHaveBeenCalledWith(
      { allowLocalNetwork: true },
      '',
      `/#/view/%23?schema-url=${encodeURIComponent(schemaUrl)}`,
    );
  });

  test('converts all application paths, not only viewer paths', () => {
    expect(runNormalization('/docs/usage', '', '', 'fragment').replaceState).toHaveBeenCalledWith(
      { allowLocalNetwork: true }, '', '/#/docs/usage',
    );
  });

  test('does not rewrite a URL that is already in the selected mode', () => {
    const { changed, replaceState } = runNormalization('/', '', '#/view/%23', 'fragment');
    expect(changed).toBe(false);
    expect(replaceState).not.toHaveBeenCalled();
  });
});
