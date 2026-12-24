// Native token storage adapter. Chunk by Unicode code point (max 1536 UTF-8
// bytes per chunk), and publish a manifest only after all chunks succeed.
// Supabase serializes Auth storage writes; this adapter is not a general DB.
export interface SecretStore {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

type Bank = 'a' | 'b';
type Manifest = { bank: Bank; count: number };
const MAX_CHUNKS = 32;
const CHUNK_POINTS = 384;
const validKey = /^[A-Za-z0-9._-]+$/;

function prefix(key: string) {
  if (!validKey.test(key)) throw new Error('Invalid session storage key');
  return 'prepnaija.v1.' + key;
}

function parseManifest(value: string | null): Manifest | null {
  if (!value) return null;
  const m = JSON.parse(value) as Manifest;
  if ((m.bank !== 'a' && m.bank !== 'b') ||
      !Number.isInteger(m.count) || m.count < 1 || m.count > MAX_CHUNKS) {
    throw new Error('Invalid session storage manifest');
  }
  return m;
}

export function createSecureSessionStorage(store: SecretStore) {
  const manifestKey = (base: string) => base + '.manifest';
  const countKey = (base: string, bank: Bank) => base + '.' + bank + '.count';
  const chunkKey = (base: string, bank: Bank, n: number) => base + '.' + bank + '.' + n;

  async function clearBank(base: string, bank: Bank) {
    const raw = await store.getItemAsync(countKey(base, bank));
    if (raw === null) return;
    const count = Number(raw);
    if (!Number.isInteger(count) || count < 1 || count > MAX_CHUNKS) {
      throw new Error('Invalid secure storage bank');
    }
    // Keep the cleanup marker until every chunk was removed, allowing retry.
    for (let n = 0; n < count; n++) await store.deleteItemAsync(chunkKey(base, bank, n));
    await store.deleteItemAsync(countKey(base, bank));
  }

  // Serialize this adapter so separate auth operations cannot interleave banks.
  let pending: Promise<unknown> = Promise.resolve();
  function serial<T>(fn: () => Promise<T>): Promise<T> {
    const operation = pending.then(fn, fn);
    pending = operation.catch(() => undefined);
    return operation;
  }

  return {
    getItem(key: string): Promise<string | null> {
      return serial(async () => {
        const base = prefix(key);
        const m = parseManifest(await store.getItemAsync(manifestKey(base)));
        if (!m) return null;
        let result = '';
        for (let n = 0; n < m.count; n++) {
          const value = await store.getItemAsync(chunkKey(base, m.bank, n));
          if (value === null) throw new Error('Incomplete secure session storage');
          result += value;
        }
        return result;
      });
    },
    setItem(key: string, value: string): Promise<void> {
      return serial(async () => {
        const base = prefix(key);
        const before = parseManifest(await store.getItemAsync(manifestKey(base)));
        const bank: Bank = before?.bank === 'a' ? 'b' : 'a';
        const points = Array.from(value);
        const chunks: string[] = [];
        for (let n = 0; n < points.length; n += CHUNK_POINTS) {
          chunks.push(points.slice(n, n + CHUNK_POINTS).join(''));
        }
        if (!chunks.length) chunks.push('');
        if (chunks.length > MAX_CHUNKS) throw new Error('Session exceeds secure storage limit');
        await clearBank(base, bank);
        // Persist cleanup marker BEFORE writing any secret chunks.
        await store.setItemAsync(countKey(base, bank), String(chunks.length));
        try {
          for (let n = 0; n < chunks.length; n++) {
            await store.setItemAsync(chunkKey(base, bank, n), chunks[n]);
          }
          await store.setItemAsync(manifestKey(base), JSON.stringify({ bank, count: chunks.length }));
        } catch (error) {
          // Old manifest is intact if the commit failed; remove incomplete candidate.
          try { await clearBank(base, bank); } catch { /* cleanup marker retained */ }
          throw error;
        }
        // A crash between commit and cleanup leaves old chunks encrypted and
        // unreachable; the next write or logout removes them via their marker.
        if (before) {
          try { await clearBank(base, before.bank); } catch { /* encrypted obsolete bank; retry on logout/write */ }
        }
      });
    },
    removeItem(key: string): Promise<void> {
      return serial(async () => {
        const base = prefix(key);
        // Remove the active pointer first to fail closed after interrupted logout.
        await store.deleteItemAsync(manifestKey(base));
        await clearBank(base, 'a');
        await clearBank(base, 'b');
      });
    },
  };
}
