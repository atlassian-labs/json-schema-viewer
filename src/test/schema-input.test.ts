import { readLimitedJson, validateSchemaInput, MAX_SCHEMA_BYTES } from '../schema-input';

describe('schema input limits', () => {
  const response = (text: string) => ({
    ok: true,
    status: 200,
    headers: { get: () => null },
    body: null,
    text: async () => text,
  } as unknown as Response);

  test('accepts boolean and object schemas including extension keywords', () => {
    expect(validateSchemaInput(true)).toEqual({ ok: true, schema: true });
    expect(validateSchemaInput({ type: 'string', message: 'a legitimate extension' }).ok).toBe(true);
  });

  test.each([null, [], 'schema', { type: 2 }, { required: 'name' }, { properties: [] }])(
    'rejects malformed schema input: %p', input => {
      expect(validateSchemaInput(input).ok).toBe(false);
    }
  );

  test('rejects a response that exceeds the byte limit without content-length', async () => {
    const payload = ' '.repeat(MAX_SCHEMA_BYTES + 1);
    await expect(readLimitedJson(response(payload))).rejects.toThrow('5 MiB limit');
  });

  test('parses a normal streamed response', async () => {
    await expect(readLimitedJson(response('{"type":"object"}'))).resolves.toEqual({ type: 'object' });
  });
});
