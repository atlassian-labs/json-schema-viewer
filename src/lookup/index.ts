import { JsonSchema, JsonSchema1 } from '../schema';

export function getSchemaFromReference(reference: string, lookup: Lookup): JsonSchema | undefined {
  return getSchemaFromResult(loadReference(reference, lookup));
}

export function loadReference(reference: string, lookup: Lookup): LookupResult {
  return lookup.getSchema({ $ref: reference });
}

export function getSchemaFromResult(result: LookupResult): JsonSchema | undefined {
  return result === undefined ? undefined : result.schema;
}

export type LookupResult = undefined | {
  schema: JsonSchema;
  baseReference?: string;
}

export interface Lookup {
  getSchema: (s: JsonSchema) => LookupResult;
}

function isReference(s: JsonSchema1): boolean {
  return s.$ref !== undefined;
}

export class IdLookup implements Lookup {
  public getSchema(schema: JsonSchema): LookupResult {
    if (typeof schema === 'boolean') {
      return { schema };
    }

    if (isReference(schema)) {
      return undefined;
    }

    return { schema };
  }
}

export class InternalLookup implements Lookup {
  private schema: JsonSchema;

  constructor(schema: JsonSchema) {
    this.schema = schema;
  }

  public getSchema(schema: JsonSchema): LookupResult {
    if (typeof schema === 'boolean') {
      return { schema };
    }

    if (schema.$ref === undefined) {
      return { schema };
    }

    let current: JsonSchema = schema;
    let baseReference: string | undefined;
    const visited = new Set<string>();
    for (let hop = 0; hop < 100; hop += 1) {
      if (typeof current === 'boolean' || current.$ref === undefined) {
        return { schema: current, baseReference };
      }
      const ref = current.$ref;
      if (!ref.startsWith('#') || (ref !== '#' && !ref.startsWith('#/')) || visited.has(ref)) {
      // This class does not support non-internal references
        return undefined;
      }
      visited.add(ref);
      baseReference = ref;
      const pointer = ref.slice(1);
      let result: unknown = this.schema;
      if (pointer !== '') {
        for (const encodedPart of pointer.slice(1).split('/')) {
          const part = encodedPart.replace(/~1/g, '/').replace(/~0/g, '~');
          if (result === null || (typeof result !== 'object' && typeof result !== 'string') ||
            !Object.prototype.hasOwnProperty.call(result, part)) return undefined;
          result = (result as Record<string, unknown>)[part];
        }
      }
      if (typeof result !== 'boolean' && (result === null || typeof result !== 'object' || Array.isArray(result))) return undefined;
      current = result as JsonSchema;
    }
    return undefined;
  }
}
