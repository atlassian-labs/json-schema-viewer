import { getSchemaFromReference, InternalLookup } from '../lookup';

describe('internal reference traversal boundaries', () => {
  test('returns for a self-referential root instead of recursing forever', () => {
    const schema = { $ref: '#' } as any;
    expect(getSchemaFromReference('#', new InternalLookup(schema))).toBeUndefined();
  });

  test('does not follow inherited object properties', () => {
    const schema = JSON.parse('{"properties":{"safe":{"type":"string"}}}');
    const lookup = new InternalLookup(schema);
    expect(getSchemaFromReference('#/properties/safe', lookup)).toEqual({ type: 'string' });
    expect(getSchemaFromReference('#/constructor', lookup)).toBeUndefined();
  });

  test('resolves escaped JSON Pointer property names', () => {
    const schema = { properties: { 'a/b~c': { type: 'string' } } } as any;
    expect(getSchemaFromReference('#/properties/a~1b~0c', new InternalLookup(schema))).toEqual({ type: 'string' });
  });
});
