import { AppState } from '../types';

export const DB_SYNC_URL_KEY = 'ke_rikura_sync_url';
export const DB_SYNC_KEY_KEY = 'kerikura_db_state_key';
export const DB_SYNC_META_KEY = 'kerikura_db_sync_meta';

/** Una celda de Google Sheets admite ~50.000 caracteres: el estado que se
 * sube a DB_State debe quedar por debajo, con margen. */
export const DB_SYNC_MAX_CHARS = 45000;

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
  /** true si la nube respondió bien pero todavía no tiene estado guardado. */
  empty?: boolean;
}

export class DbConflictError extends Error {
  cloudVersion: number;
  constructor(cloudVersion: number) {
    super('Conflicto de sincronización: la nube cambió desde este aparato.');
    this.cloudVersion = cloudVersion;
  }
}

/**
 * Quita del estado sincronizado las fotos incrustadas (data: base64).
 * Las fotos personalizadas viven solo en cada aparato: meterlas en la nube
 * inflaba el estado a ~1,7 MB y la celda DB_State (máx. ~50.000 caracteres)
 * rechazaba la subida. Las URL http(s) normales sí se conservan.
 */
export function sanitizeStateForSync<T>(value: T): T {
  if (typeof value === 'string') {
    return (value.startsWith('data:') ? '' : value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((v) => sanitizeStateForSync(v)) as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === 'customPhotos' && v && typeof v === 'object') {
        const photos: Record<string, string> = {};
        for (const [id, url] of Object.entries(v as Record<string, unknown>)) {
          if (typeof url === 'string' && !url.startsWith('data:')) photos[id] = url;
        }
        out[k] = photos;
      } else {
        out[k] = sanitizeStateForSync(v);
      }
    }
    return out as T;
  }
  return value;
}

export interface DbSyncPayloadInfo {
  localKB: number;
  syncKB: number;
  photosExcluded: number;
  tooBig: boolean;
}

export function syncPayloadInfo(state: AppState): DbSyncPayloadInfo {
  const local = JSON.stringify(state) ?? '';
  const sync = JSON.stringify(sanitizeStateForSync(state)) ?? '';
  const photos = state.customPhotos ?? {};
  return {
    localKB: local.length / 1024,
    syncKB: sync.length / 1024,
    photosExcluded: Object.values(photos).filter(
      (u) => typeof u === 'string' && u.startsWith('data:')
    ).length,
    tooBig: sync.length > DB_SYNC_MAX_CHARS,
  };
}

export function hashState(state: unknown): string {
  // Hash sobre el estado sincronizable: cambiar solo una foto local no
  // debe disparar una subida a la nube.
  const text = JSON.stringify(sanitizeStateForSync(state)) ?? '';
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
    throw new Error(
      'Apps Script respondió algo que no son datos (posible página de error o de inicio de sesión). Revisa que la implementación tenga acceso «Cualquier usuario» y que la URL /exec sea la vigente.'
    );
  }
}

async function fetchScript(url: string, init: RequestInit): Promise<Response> {
  // Safari/iPad a veces corta la redirección de Apps Script con «Load failed»
  // aunque el servidor responde bien; reintentar unas veces lo resuelve.
  // Mismo transporte que Pedidos QR, que sí funciona en el iPad.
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

const NOT_COMBINED_MSG =
  'Esa URL responde, pero no reconoce la sincronización: revisa que sea la misma URL /exec de Pedidos QR (script combinado) y que la implementación sea la versión nueva.';

/** Bajada segura: la clave viaja en el cuerpo POST, nunca en la URL. */
export async function pullDbState(url: string, key: string): Promise<DbPullResult> {
  const data = await postDb(url, { action: 'pull', key });
  if (data.ok === false) {
    const msg = String(data.error ?? '');
    if (msg.toLowerCase().includes('acción no reconocida')) throw new Error(NOT_COMBINED_MSG);
    throw new Error(msg || 'No se pudo bajar de la nube.');
  }
  const state = data.state as (AppState & { kerikuraV3?: boolean }) | undefined;
  if (state && Array.isArray(state.catalog)) {
    // Las fotos incrustadas son locales: al bajar, conserva las de este
    // aparato para que la nube (sin fotos) no las borre.
    try {
      const raw = window.localStorage.getItem('kerikura_app_v3_clean');
      const local = raw ? (JSON.parse(raw) as AppState) : null;
      if (local?.customPhotos) {
        state.customPhotos = { ...(state.customPhotos ?? {}), ...local.customPhotos };
      }
    } catch {
      // ignore storage errors
    }
    return {
      state,
      version: Number(data.version) || 0,
      updatedAt: String(data.updatedAt ?? ''),
    };
  }
  // El script combinado responde ok:true con versión aunque la nube esté
  // vacía (todavía nadie subió). Eso NO es script viejo: es nube vacía.
  if (data.ok === true && typeof data.version === 'number') {
    return { state: (state ?? {}) as AppState, version: data.version, updatedAt: String(data.updatedAt ?? ''), empty: true };
  }
  // Script viejo que devuelve el estado directo: se acepta solo para migrar.
  if (Array.isArray(data.catalog)) {
    return { state: data as unknown as AppState, version: 0, updatedAt: '' };
  }
  throw new Error(NOT_COMBINED_MSG);
}

/** Subida segura con control de versión: si la nube cambió, avisa conflicto.
 * Las fotos incrustadas no viajan (ver sanitizeStateForSync). */
export async function pushDbState(
  url: string,
  key: string,
  state: AppState,
  baseVersion: number,
  force = false
): Promise<{ version: number; updatedAt: string }> {
  const clean = sanitizeStateForSync({ ...state, kerikuraV3: true });
  const size = (JSON.stringify(clean) ?? '').length;
  if (size > DB_SYNC_MAX_CHARS) {
    throw new Error(
      `Los datos a sincronizar pesan ${(size / 1024).toFixed(0)} KB y la nube admite unos ${(DB_SYNC_MAX_CHARS / 1024).toFixed(0)} KB por subida. Quita fotos o datos viejos y reintenta.`
    );
  }
  const data = await postDb(url, {
    action: 'push',
    key,
    baseVersion,
    force,
    state: clean,
  });
  if (data.ok === false) {
    const msg = String(data.error ?? '');
    if (msg.toLowerCase().includes('conflicto')) {
      throw new DbConflictError(Number(data.version) || 0);
    }
    if (msg.toLowerCase().includes('acción no reconocida')) throw new Error(NOT_COMBINED_MSG);
    if (msg.toLowerCase().includes('error interno')) {
      throw new Error(
        `El script falló guardando (${(size / 1024).toFixed(0)} KB). Reintenta; si se repite, avisa a Samuel con este mensaje.`
      );
    }
    throw new Error(msg || 'No se pudo subir a la nube.');
  }
  if (typeof data.version !== 'number') throw new Error(NOT_COMBINED_MSG);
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
  const clean = sanitizeStateForSync({ ...state, kerikuraV3: true });
  const res = await fetchScript(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(clean),
  });
  if (!res.ok) throw new Error(`Apps Script respondió HTTP ${res.status}. Revisa la implementación y vuelve a intentar.`);
}

export interface DbSyncDiagnostic { urlTail: string; keyLength: number; }
export function diagnoseDbSync(url: string, key: string): DbSyncDiagnostic {
  const clean = url.trim();
  return { urlTail: clean ? `…${clean.slice(-18)}` : '(sin URL)', keyLength: key.trim().length };
}

/** Prueba pequeña y separada de la subida: un pull liviano. Distingue
 * conexión, clave, nube vacía y script que no reconoce la acción. */
export async function testDbSyncConnection(url: string, key: string): Promise<string> {
  try {
    const r = await pullDbState(url, key);
    return r.empty
      ? 'Conexión OK: la nube está vacía todavía. Toca «Subir a la nube» desde el aparato con los datos buenos.'
      : `Conexión OK: nube versión ${r.version}.`;
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toLowerCase().includes('clave incorrecta')) {
      return 'Conexión OK, pero la clave no coincide con DB_STATE_KEY.';
    }
    throw err;
  }
}
