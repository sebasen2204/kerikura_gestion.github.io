import { AppState } from '../types';

export const DB_SYNC_URL_KEY = 'ke_rikura_sync_url';
export const DB_SYNC_KEY_KEY = 'kerikura_db_state_key';
export const DB_SYNC_META_KEY = 'kerikura_db_sync_meta';

export interface DbSyncMeta {
  version: number;
  updatedAt: string;
  lastSyncAt: string;
  hash: string;
}

export interface DbPullResult {
  state: AppState & { kerikuraV3?: boolean };
  version: number;
  updatedAt: string;
}

export class DbConflictError extends Error {
  cloudVersion: number;
  constructor(cloudVersion: number) {
    super('Conflicto de sincronización: la nube cambió desde este aparato.');
    this.cloudVersion = cloudVersion;
  }
}

export function hashState(state: unknown): string {
  const text = JSON.stringify(state) ?? '';
  let h1 = 5381;
  let h2 = 52711;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = ((h1 << 5) + h1 + c) >>> 0;
    h2 = ((h2 << 5) + h2 + c) >>> 0;
  }
  return `${text.length}:${h1.toString(36)}${h2.toString(36)}`;
}

export function loadDbSyncKey(): string {
  try {
    window.localStorage.removeItem(DB_SYNC_KEY_KEY);
    return window.sessionStorage.getItem(DB_SYNC_KEY_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveDbSyncKey(key: string): void {
  try {
    window.localStorage.removeItem(DB_SYNC_KEY_KEY);
    if (key.trim()) window.sessionStorage.setItem(DB_SYNC_KEY_KEY, key.trim());
    else window.sessionStorage.removeItem(DB_SYNC_KEY_KEY);
  } catch {
    // ignore storage errors
  }
}

export function loadDbSyncMeta(): DbSyncMeta {
  try {
    const raw = window.localStorage.getItem(DB_SYNC_META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DbSyncMeta>;
      return {
        version: Number(parsed.version) || 0,
        updatedAt: String(parsed.updatedAt ?? ''),
        lastSyncAt: String(parsed.lastSyncAt ?? ''),
        hash: String(parsed.hash ?? ''),
      };
    }
  } catch {
    // ignore storage errors
  }
  return { version: 0, updatedAt: '', lastSyncAt: '', hash: '' };
}

export function saveDbSyncMeta(meta: DbSyncMeta): void {
  try {
    window.localStorage.setItem(DB_SYNC_META_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage errors
  }
}

async function postDb(url: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as Record<string, unknown>;
  if (!data || typeof data !== 'object') throw new Error('Respuesta inválida de Apps Script.');
  return data;
}

const OLD_SCRIPT_MSG =
  'El script de sincronización sigue siendo el viejo: pega DbState.seguro.gs, crea DB_STATE_KEY e implementa versión nueva.';

/** Bajada segura: la clave viaja en el cuerpo POST, nunca en la URL. */
export async function pullDbState(url: string, key: string): Promise<DbPullResult> {
  const data = await postDb(url, { action: 'pull', key });
  if (data.ok === false) throw new Error(String(data.error ?? 'No se pudo bajar de la nube.'));
  const state = data.state as (AppState & { kerikuraV3?: boolean }) | undefined;
  if (state && Array.isArray(state.catalog)) {
    return {
      state,
      version: Number(data.version) || 0,
      updatedAt: String(data.updatedAt ?? ''),
    };
  }
  // Script viejo que devuelve el estado directo: se acepta solo para migrar.
  if (Array.isArray(data.catalog)) {
    return { state: data as unknown as AppState, version: 0, updatedAt: '' };
  }
  throw new Error(OLD_SCRIPT_MSG);
}

/** Subida segura con control de versión: si la nube cambió, avisa conflicto. */
export async function pushDbState(
  url: string,
  key: string,
  state: AppState,
  baseVersion: number,
  force = false
): Promise<{ version: number; updatedAt: string }> {
  const data = await postDb(url, {
    action: 'push',
    key,
    baseVersion,
    force,
    state: { ...state, kerikuraV3: true },
  });
  if (data.ok === false) {
    const msg = String(data.error ?? '');
    if (msg.toLowerCase().includes('conflicto')) {
      throw new DbConflictError(Number(data.version) || 0);
    }
    throw new Error(msg || OLD_SCRIPT_MSG);
  }
  if (typeof data.version !== 'number') throw new Error(OLD_SCRIPT_MSG);
  return { version: data.version, updatedAt: String(data.updatedAt ?? '') };
}

/** Compatibilidad transitoria sin clave: comportamiento anterior, solo manual. */
export async function pullLegacy(url: string): Promise<DbPullResult> {
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as AppState & { kerikuraV3?: boolean };
  if (!data || !Array.isArray(data.catalog)) throw new Error('Respuesta inválida');
  return { state: data, version: 0, updatedAt: '' };
}

export async function pushLegacy(url: string, state: AppState): Promise<void> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ ...state, kerikuraV3: true }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}
