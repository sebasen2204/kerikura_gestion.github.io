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
    return window.localStorage.getItem(DB_SYNC_KEY_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveDbSyncKey(key: string): void {
  try {
    if (key.trim()) window.localStorage.setItem(DB_SYNC_KEY_KEY, key.trim());
    else window.localStorage.removeItem(DB_SYNC_KEY_KEY);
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

function cleanScriptUrl(url: string): string {
  const clean = url.trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec(?:\?.*)?$/.test(clean)) {
    throw new Error('La URL de sincronización no es válida: debe ser la dirección completa de Apps Script que termina en /exec.');
  }
  return clean;
}

function networkError(err: unknown): Error {
  const detail = err instanceof Error ? err.message : '';
  return new Error(
    `No se pudo conectar con Apps Script${detail ? ` (${detail})` : ''}. Revisa tu internet, que la URL /exec esté completa y activa, y que la implementación tenga acceso «Cualquier usuario». Luego recarga la app y reintenta.`
  );
}

async function parseDbResponse(res: Response): Promise<Record<string, unknown>> {
  if (!res.ok) throw new Error(`Apps Script respondió HTTP ${res.status}. Revisa la implementación y vuelve a intentar.`);
  const text = await res.text();
  try {
    const data = JSON.parse(text) as Record<string, unknown>;
    if (!data || typeof data !== 'object') throw new Error('invalid');
    return data;
  } catch {
    throw new Error('Apps Script no devolvió datos válidos. Revisa que pegaste el script combinado completo e implementaste una versión nueva.');
  }
}

async function fetchScript(url: string, init: RequestInit): Promise<Response> {
  // Safari/iPad a veces corta la redirección de Apps Script con «Load failed»
  // aunque el servidor responde bien; reintentar unas veces lo resuelve.
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await fetch(cleanScriptUrl(url), {
        ...init,
        redirect: 'follow',
        cache: 'no-store',
      });
    } catch (err) {
      lastErr = err;
      if (attempt < 2) await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
    }
  }
  throw networkError(lastErr);
}

async function postDb(url: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
  // text/plain evita el preflight CORS que Apps Script no responde en Safari/iPad.
  const res = await fetchScript(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
  });
  return parseDbResponse(res);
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
  const res = await fetchScript(url, { method: 'GET' });
  const data = (await parseDbResponse(res)) as AppState & { kerikuraV3?: boolean };
  if (!Array.isArray(data.catalog)) throw new Error('Respuesta inválida de Apps Script.');
  return { state: data, version: 0, updatedAt: '' };
}

export async function pushLegacy(url: string, state: AppState): Promise<void> {
  const res = await fetchScript(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ ...state, kerikuraV3: true }),
  });
  if (!res.ok) throw new Error(`Apps Script respondió HTTP ${res.status}. Revisa la implementación y vuelve a intentar.`);
}

export interface DbSyncDiagnostic { urlTail: string; keyLength: number; }
export function diagnoseDbSync(url: string, key: string): DbSyncDiagnostic {
  const clean = url.trim();
  return { urlTail: clean ? `…${clean.slice(-18)}` : '(sin URL)', keyLength: key.trim().length };
}
/** Prueba pequeña: pull con la clave; si la clave no coincide, el servidor
 * responde «Clave incorrecta.» y eso también prueba que hay conexión. */
export async function testDbSyncConnection(url: string, key: string): Promise<string> {
  try {
    const r = await pullDbState(url, key);
    return `Conexión OK: nube versión ${r.version}.`;
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toLowerCase().includes('clave incorrecta')) {
      return 'Conexión OK, pero la clave no coincide con DB_STATE_KEY.';
    }
    throw err;
  }
}
