import { JsonSchema } from './schema';

export const MAX_SCHEMA_BYTES = 5 * 1024 * 1024;
const MAX_SCHEMA_DEPTH = 100;
const MAX_SCHEMA_NODES = 50_000;

export type SchemaInputResult = { ok: true; schema: JsonSchema } | { ok: false; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Validate JSON shape and bound structural work before schema code traverses it. */
export function validateSchemaInput(value: unknown): SchemaInputResult {
  if (typeof value === 'boolean') return { ok: true, schema: value };
  if (!isRecord(value)) return { ok: false, message: 'The response must be a JSON Schema object or boolean.' };

  const stack: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop()!;
    nodes += 1;
    if (nodes > MAX_SCHEMA_NODES) return { ok: false, message: 'The schema contains too many values to display.' };
    if (current.depth > MAX_SCHEMA_DEPTH) return { ok: false, message: 'The schema is nested too deeply to display.' };
    if (Array.isArray(current.value)) {
      for (const item of current.value) stack.push({ value: item, depth: current.depth + 1 });
    } else if (isRecord(current.value)) {
      for (const item of Object.values(current.value)) stack.push({ value: item, depth: current.depth + 1 });
    }
  }

  const schemaStack: unknown[] = [value];
  while (schemaStack.length > 0) {
    const candidate = schemaStack.pop();
    if (typeof candidate === 'boolean') continue;
    if (!isRecord(candidate)) return { ok: false, message: 'Schema keywords must contain objects, arrays, or booleans.' };

    if ('type' in candidate && !(typeof candidate.type === 'string' ||
      (Array.isArray(candidate.type) && candidate.type.every(type =>
        typeof type === 'string' && ['null', 'boolean', 'object', 'array', 'number', 'integer', 'string'].includes(type)
      )))) {
      return { ok: false, message: 'The schema contains an invalid "type" value.' };
    }
    if (typeof candidate.type === 'string' && !['null', 'boolean', 'object', 'array', 'number', 'integer', 'string'].includes(candidate.type)) {
      return { ok: false, message: 'The schema contains an invalid "type" value.' };
    }
    for (const keyword of ['required', 'enum', 'examples', 'allOf', 'anyOf', 'oneOf'] as const) {
      if (keyword in candidate && !Array.isArray(candidate[keyword])) {
        return { ok: false, message: `The schema contains an invalid "${keyword}" value.` };
      }
    }
    if ('properties' in candidate && !isRecord(candidate.properties)) {
      return { ok: false, message: 'The schema contains an invalid "properties" value.' };
    }
    if ('title' in candidate && typeof candidate.title !== 'string') {
      return { ok: false, message: 'The schema contains an invalid "title" value.' };
    }
    if ('description' in candidate && typeof candidate.description !== 'string') {
      return { ok: false, message: 'The schema contains an invalid "description" value.' };
    }
    if (typeof candidate.description === 'string' && candidate.description.length > 65_536) {
      return { ok: false, message: 'Schema descriptions must be 64 KiB or smaller.' };
    }
    if ('minItems' in candidate && (!Number.isSafeInteger(candidate.minItems) || (candidate.minItems as number) < 0)) {
      return { ok: false, message: 'The schema contains an invalid "minItems" value.' };
    }
    if (isRecord(candidate.properties)) schemaStack.push(...Object.values(candidate.properties));
    for (const mapKey of ['definitions', '$defs', 'patternProperties', 'dependentSchemas'] as const) {
      if (mapKey in candidate) {
        if (!isRecord(candidate[mapKey])) return { ok: false, message: `The schema contains an invalid "${mapKey}" value.` };
        schemaStack.push(...Object.values(candidate[mapKey] as Record<string, unknown>));
      }
    }
    for (const key of ['items', 'additionalItems', 'additionalProperties', 'not', 'if', 'then', 'else'] as const) {
      if (key in candidate) {
        const nested = candidate[key];
        if (key === 'items' && Array.isArray(nested)) schemaStack.push(...nested);
        else schemaStack.push(nested);
      }
    }
    for (const key of ['allOf', 'anyOf', 'oneOf'] as const) {
      if (Array.isArray(candidate[key])) schemaStack.push(...candidate[key] as unknown[]);
    }
    if ('dependencies' in candidate) {
      if (!isRecord(candidate.dependencies)) return { ok: false, message: 'The schema contains an invalid "dependencies" value.' };
      for (const dependency of Object.values(candidate.dependencies)) {
        if (Array.isArray(dependency)) {
          if (!dependency.every(item => typeof item === 'string')) return { ok: false, message: 'The schema contains an invalid dependency list.' };
        } else schemaStack.push(dependency);
      }
    }
  }
  return { ok: true, schema: value as JsonSchema };
}

export async function readLimitedJson(response: Response): Promise<unknown> {
  if (response.ok === false) throw new Error(`Schema request failed with HTTP ${response.status}.`);
  const contentLengthHeader = response.headers?.get('content-length');
  const contentLength = contentLengthHeader === null || contentLengthHeader === undefined ? NaN : Number(contentLengthHeader);
  if (Number.isFinite(contentLength) && contentLength > MAX_SCHEMA_BYTES) {
    throw new Error('The schema response is larger than the 5 MiB limit.');
  }
  if (!response.body) {
    if (typeof response.text !== 'function') return response.json();
    const text = await response.text();
    if (new TextEncoder().encode(text).byteLength > MAX_SCHEMA_BYTES) {
      throw new Error('The schema response is larger than the 5 MiB limit.');
    }
    return JSON.parse(text);
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_SCHEMA_BYTES) {
        await reader.cancel();
        throw new Error('The schema response is larger than the 5 MiB limit.');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}
