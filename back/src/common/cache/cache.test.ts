import { describe, expect, it, vi } from 'vitest';
import { createCacheStore, type CacheRedisClient } from './cache';

const memoryClient = (isReady = true) => {
  const values = new Map<string, string>();
  const client: CacheRedisClient = {
    isReady,
    get: async (key) => values.get(key) ?? null,
    set: async (key, value) => {
      values.set(key, value);
      return 'OK';
    },
    del: async (key) => (values.delete(key) ? 1 : 0),
  };
  return { client, values };
};

describe('cache Redis', () => {
  it('serializa y recupera JSON con un TTL', async () => {
    const { client, values } = memoryClient();
    const set = vi.fn(client.set);
    const cache = createCacheStore(() => ({ ...client, set }));
    const value = { items: [{ id: 'place-1' }], total: 1 };

    await expect(cache.setJson('public:places:list:v1', value, 30)).resolves.toBe(true);
    expect(set).toHaveBeenCalledWith('public:places:list:v1', JSON.stringify(value), { EX: 30 });
    await expect(cache.getJson<typeof value>('public:places:list:v1')).resolves.toEqual(value);
    expect(values.get('public:places:list:v1')).toBe(JSON.stringify(value));
  });

  it('omite la caché cuando Redis no está listo', async () => {
    const { client } = memoryClient(false);
    const cache = createCacheStore(() => client);

    await expect(cache.getJson('key')).resolves.toBeNull();
    await expect(cache.setJson('key', { value: 1 }, 10)).resolves.toBe(false);
    await expect(cache.deleteKey('key')).resolves.toBe(false);
  });

  it('elimina una entrada cuyo JSON está corrupto y devuelve cache miss', async () => {
    const { client, values } = memoryClient();
    const warnings = vi.fn();
    values.set('public:place:1:v1', '{invalid');
    const cache = createCacheStore(() => client, { warn: warnings });

    await expect(cache.getJson('public:place:1:v1')).resolves.toBeNull();
    expect(values.has('public:place:1:v1')).toBe(false);
    expect(warnings).toHaveBeenCalledOnce();
  });

  it('trata fallos Redis como misses o escrituras omitidas', async () => {
    const warnings = vi.fn();
    const client: CacheRedisClient = {
      isReady: true,
      get: async () => {
        throw new Error('connection lost');
      },
      set: async () => {
        throw new Error('connection lost');
      },
      del: async () => {
        throw new Error('connection lost');
      },
    };
    const cache = createCacheStore(() => client, { warn: warnings });

    await expect(cache.getJson('key')).resolves.toBeNull();
    await expect(cache.setJson('key', { value: 1 }, 10)).resolves.toBe(false);
    await expect(cache.deleteKey('key')).resolves.toBe(false);
    expect(warnings).toHaveBeenCalledTimes(3);
  });

  it('rechaza TTL no positivos o fraccionarios', async () => {
    const { client } = memoryClient();
    const cache = createCacheStore(() => client);

    await expect(cache.setJson('key', { value: 1 }, 0)).rejects.toThrow(RangeError);
    await expect(cache.setJson('key', { value: 1 }, 1.5)).rejects.toThrow(RangeError);
  });
});
