import { CatalogItem, FulfillmentStatus, OrderItem, PaymentMethod, PaymentReport, Pedido } from '../types';
import { getDayLabelFromISO, getTodayISO, normalizeName } from '../data/defaultState';

export const PEDIDOS_QR_URL_KEY = 'kerikura_pedidos_qr_url';
export const PEDIDOS_QR_PIN_KEY = 'kerikura_pedidos_qr_pin';

/**
 * URL por defecto vacía para evitar apuntar a una implementación eliminada o vieja.
 * El usuario debe pegar su URL activa terminada en /exec desde el botón ⚙️.
 */
export const DEFAULT_PEDIDOS_QR_URL = '';

export interface QRConfig {
  url: string;
  pin: string;
}

export function loadQRConfig(): QRConfig {
  try {
    const savedUrl = window.localStorage.getItem(PEDIDOS_QR_URL_KEY);
    // Clave guardada por aparato (localStorage): no reingresar en cada apertura.
    // Migra la clave de sesión anterior si existe.
    const savedPin = window.localStorage.getItem(PEDIDOS_QR_PIN_KEY)
      ?? window.sessionStorage.getItem(PEDIDOS_QR_PIN_KEY);
    if (savedPin) window.localStorage.setItem(PEDIDOS_QR_PIN_KEY, savedPin);
    return {
      url: savedUrl && savedUrl.trim() ? savedUrl.trim() : DEFAULT_PEDIDOS_QR_URL,
      pin: savedPin ?? '',
    };
  } catch {
    return { url: DEFAULT_PEDIDOS_QR_URL, pin: '' };
  }
}

export function saveQRConfig(config: QRConfig): void {
  try {
    window.localStorage.setItem(PEDIDOS_QR_URL_KEY, config.url.trim());
    if (config.pin.trim()) window.localStorage.setItem(PEDIDOS_QR_PIN_KEY, config.pin.trim());
    else window.localStorage.removeItem(PEDIDOS_QR_PIN_KEY);
    window.sessionStorage.removeItem(PEDIDOS_QR_PIN_KEY);
  } catch {
    // ignore storage errors
  }
}

export const QR_ID_ALIASES: Record<string, string> = {
  chispitas: 'chispas', chispas_clasicas: 'chispas', rol_canela: 'rol',
  pack_post_entreno: 'pack_post', grande_rellena: 'rellena', rellena_grande: 'rellena',
  caja_vecino: 'caja_domingo', caja_vecino_de_domingo: 'caja_domingo', combo_recreo: 'combo_recreo',
  red_velvet_rellena: 'red_velvet',
};

const SHEET_STATUS_MAP: Record<FulfillmentStatus, string> = {
  confirmado: 'Confirmado',
  en_produccion: 'En proceso',
  en_camino: 'En entrega',
  entregado: 'Entregado',
};

function mapFulfillmentStatus(raw: unknown): FulfillmentStatus {
  const s = normalizeName(String(raw ?? ''));
  if (s.includes('entregado')) return 'entregado';
  if (s.includes('entrega') || s.includes('camino')) return 'en_camino';
  if (s.includes('proceso') || s.includes('produccion') || s.includes('horno')) return 'en_produccion';
  return 'confirmado';
}

function mapPaymentMethod(raw: unknown): PaymentMethod {
  const s = normalizeName(String(raw ?? ''));
  if (s.includes('zelle')) return 'Zelle';
  if (s.includes('efectivo') || s.includes('cash') || s.includes('usd')) return 'Efectivo USD';
  if (s.includes('mixto')) return 'Mixto';
  return 'Pago Móvil';
}

function parsePaymentReport(row: Record<string, unknown>, notaRaw: string): PaymentReport | undefined {
  const rawMethod = String(getField(row, 'paymentMethod', 'Pago_Metodo', 'pagoMetodo') ?? '').trim();
  const rawStatus = normalizeName(String(getField(row, 'paymentStatus', 'Pago_Estado', 'pagoEstado') ?? ''));
  const noteMatch = notaRaw.match(/PAGO (REPORTADO|PENDIENTE) \| Método: ([^|]+)(?:\| Ref: ([^|]+))?(?:\| Monto: (Bs|USD) ([0-9.,]+))?(?:\| Banco: ([^|]+))?(?:\| Teléfono emisor: ([^|]+))?/i);
  if (!rawMethod && !noteMatch) return undefined;
  const methodText = rawMethod || noteMatch?.[2]?.trim() || '';
  const reported = rawStatus ? rawStatus.includes('reportado') : noteMatch?.[1]?.toUpperCase() === 'REPORTADO';
  const method = normalizeName(methodText).includes('entregar')
    ? 'Pagar al entregar' as const
    : mapPaymentMethod(methodText);
  const amountRaw = getField(row, 'paymentAmount', 'Pago_Monto', 'pagoMonto') ?? noteMatch?.[5];
  const amount = Number(String(amountRaw ?? '').replace(',', '.')) || undefined;
  const clean = (v: unknown) => {
    const t = String(v ?? '').trim();
    return t && t !== '-' ? t : undefined;
  };
  return {
    method,
    reported,
    status: reported ? 'reportado' : 'pendiente',
    reference: clean(getField(row, 'paymentReference', 'Pago_Referencia', 'pagoReferencia') ?? noteMatch?.[3]),
    amount,
    currency: (clean(getField(row, 'paymentCurrency', 'Pago_Moneda', 'pagoMoneda') ?? noteMatch?.[4]) as 'Bs' | 'USD' | undefined),
    bank: clean(getField(row, 'paymentBank', 'Pago_Banco', 'pagoBanco') ?? noteMatch?.[6]),
    phone: clean(getField(row, 'paymentPhone', 'Pago_Telefono', 'pagoTelefono') ?? noteMatch?.[7]),
    proofUrl: clean(getField(row, 'paymentProofUrl', 'Pago_Captura_URL')),
    reportedAt: clean(getField(row, 'paymentReportedAt', 'Pago_Reportado_En')),
  };
}

function normalizeDateISO(raw: unknown): string {
  const str = String(raw ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    const yyyy = parsed.getFullYear();
    const mm = String(parsed.getMonth() + 1).padStart(2, '0');
    const dd = String(parsed.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  return getTodayISO();
}

function getField(row: Record<string, unknown>, ...keys: string[]): unknown {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== null && row[k] !== '') {
      return row[k];
    }
  }
  const lowerMap = new Map<string, unknown>();
  for (const [k, v] of Object.entries(row)) {
    lowerMap.set(k.toLowerCase().replace(/[^a-z0-9]/g, ''), v);
  }
  for (const k of keys) {
    const norm = k.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (lowerMap.has(norm)) {
      const val = lowerMap.get(norm);
      if (val !== undefined && val !== null && val !== '') return val;
    }
  }
  return undefined;
}

export function extractQROrderCode(orderId: string, notes?: string): string {
  const fromId = orderId.replace(/^ped_qr_/i, '').trim().toUpperCase();
  if (fromId && !fromId.startsWith('17')) {
    return fromId;
  }
  if (notes) {
    const match = notes.match(/QR\s+([A-Z0-9-]+)/i);
    if (match?.[1]) return match[1].trim().toUpperCase();
  }
  return fromId;
}

function validateScriptUrl(rawUrl: string): string | null {
  const url = rawUrl.trim();
  if (!url) {
    return 'Configura tu URL de Apps Script (Pedidos_QR) en el botón ⚙️.';
  }
  if (!url.startsWith('https://')) {
    return 'La URL debe empezar por https://';
  }
  if (!url.includes('/exec')) {
    return 'Usa la URL pública de implementación (debe terminar en /exec, no en /dev).';
  }
  return null;
}

function parseAppsScriptResponse(text: string): {
  json: Record<string, unknown> | unknown[] | null;
  errorMessage?: string;
} {
  const trimmed = text.trim();
  if (!trimmed) {
    return { json: null, errorMessage: 'Apps Script devolvió una respuesta vacía.' };
  }
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown> | unknown[];
    return { json: parsed };
  } catch {
    const lower = trimmed.toLowerCase();
    if (lower.includes('no existe') || lower.includes('sorry, unable to open')) {
      return {
        json: null,
        errorMessage:
          'Esa URL de Apps Script ya no existe. Copia la URL /exec activa desde Implementar → Gestionar implementaciones.',
      };
    }
    if (lower.includes('accounts.google.com') || lower.includes('sign in') || lower.includes('iniciar sesión')) {
      return {
        json: null,
        errorMessage:
          'Apps Script pide iniciar sesión. Cambia "Quién tiene acceso" a "Cualquier usuario" y crea una Nueva versión.',
      };
    }
    return {
      json: null,
      errorMessage:
        'Apps Script no devolvió JSON válido. Verifica que Pedidos_QR.gs esté desplegado como Aplicación web para "Cualquier usuario".',
    };
  }
}

/** El script viejo solo listaba por GET con la clave en la URL; la app nueva
 * lista por POST para no exponerla. Si el script en vivo aún es el viejo,
 * responde «Acción no reconocida»: hay que pegar Pedidos_QR.seguro.gs e
 * implementar una versión nueva. No hay compatibilidad segura sin eso. */
export function explainScriptError(raw: unknown): string {
  const message = String(raw ?? '').trim();
  if (normalizeName(message).includes('accion no reconocida')) {
    return 'Tu Apps Script sigue con la versión vieja: pega Pedidos_QR.seguro.gs, crea la propiedad OWNER_PIN con tu clave nueva e implementa una versión nueva. La app ya no manda la clave en la URL.';
  }
  return message || 'Acceso denegado: revisa tu clave.';
}

function parseOrderItems(
  rawItems: unknown,
  catalog: CatalogItem[],
  fallbackTotalUsd: number
): { items: OrderItem[]; computedCostUsd: number; computedTotalUsd: number } {
  let parsed: unknown = rawItems;
  if (typeof rawItems === 'string') {
    const trimmed = rawItems.trim();
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        parsed = [];
      }
    } else {
      parsed = [];
    }
  }

  const list = Array.isArray(parsed) ? parsed : [];
  const items: OrderItem[] = [];
  let computedCostUsd = 0;
  let computedTotalUsd = 0;

  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const rawId = String(getField(obj, 'id', 'catalogId', 'productId') ?? '').trim();
    const rawName = String(getField(obj, 'name', 'nombre', 'producto') ?? '').trim();
    const qty = Math.max(1, Number(getField(obj, 'qty', 'cantidad', 'quantity') ?? 1) || 1);

    const matched = catalog.find(
      (c) =>
        (rawId && c.id === (QR_ID_ALIASES[rawId] ?? rawId)) ||
        (rawName && normalizeName(c.name) === normalizeName(rawName)) ||
        (rawName && normalizeName(c.name).includes(normalizeName(rawName))) ||
        (rawName && normalizeName(rawName).includes(normalizeName(c.name)))
    );

    const unitPriceUsd = Number(
      getField(obj, 'priceUsd', 'unitPriceUsd', 'price', 'precio') ?? matched?.priceUsd ?? 0
    );
    const unitCostUsd = matched?.costUsd ?? Number((unitPriceUsd * 0.45).toFixed(2));

    items.push({
      catalogId: matched?.id ?? (rawId || 'custom'),
      name: rawName || matched?.name || 'Producto QR',
      qty,
      unitPriceUsd: Math.round(unitPriceUsd * 100) / 100,
      unitCostUsd: Math.round(unitCostUsd * 100) / 100,
    });
    computedTotalUsd += unitPriceUsd * qty;
    computedCostUsd += unitCostUsd * qty;
  }

  if (items.length === 0) {
    const label = typeof rawItems === 'string' && rawItems.trim() ? rawItems.trim() : 'Pedido QR';
    items.push({
      catalogId: 'custom',
      name: label,
      qty: 1,
      unitPriceUsd: Math.round(fallbackTotalUsd * 100) / 100,
      unitCostUsd: Math.round(fallbackTotalUsd * 0.45 * 100) / 100,
    });
    computedTotalUsd = fallbackTotalUsd;
    computedCostUsd = fallbackTotalUsd * 0.45;
  }

  return {
    items,
    computedCostUsd: Math.round(computedCostUsd * 100) / 100,
    computedTotalUsd: Math.round(computedTotalUsd * 100) / 100,
  };
}

export async function testQRConnection(
  config: QRConfig
): Promise<{ ok: boolean; count?: number; message: string }> {
  const urlError = validateScriptUrl(config.url);
  if (urlError) return { ok: false, message: urlError };
  const pin = config.pin.trim();
  if (!pin) return { ok: false, message: 'Ingresa tu clave OWNER_PIN.' };

  try {
    const baseUrl = config.url.trim();
    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      cache: 'no-store',
      body: JSON.stringify({ action: 'listar_pedidos', pin }),
    });
    if (!res.ok) {
      return { ok: false, message: `Error HTTP ${res.status} desde Apps Script.` };
    }
    const text = await res.text();
    const parsed = parseAppsScriptResponse(text);
    if (!parsed.json) {
      return { ok: false, message: parsed.errorMessage || 'Respuesta inválida.' };
    }
    if (!Array.isArray(parsed.json)) {
      if (parsed.json.ok === false || parsed.json.error) {
        return {
          ok: false,
          message: explainScriptError(parsed.json.error || parsed.json.message || 'OWNER_PIN incorrecto.'),
        };
      }
      const list = Array.isArray(parsed.json.pedidos)
        ? parsed.json.pedidos
        : Array.isArray(parsed.json.orders)
          ? parsed.json.orders
          : Array.isArray(parsed.json.data)
            ? parsed.json.data
            : [];
      return { ok: true, count: list.length, message: `Conexión OK: ${list.length} pedido(s) encontrados.` };
    }
    return {
      ok: true,
      count: parsed.json.length,
      message: `Conexión OK: ${parsed.json.length} pedido(s) encontrados.`,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? `Sin respuesta (${err.message}). Revisa que la URL /exec esté activa y con acceso "Cualquier usuario".`
          : 'No se pudo conectar con Apps Script.',
    };
  }
}

export async function fetchQROrders(
  config: QRConfig,
  catalog: CatalogItem[],
  currentBcv: number
): Promise<Pedido[]> {
  const baseUrl = config.url.trim();
  const pin = config.pin.trim();

  const urlError = validateScriptUrl(baseUrl);
  if (urlError) {
    throw new Error(urlError);
  }
  if (!pin) {
    throw new Error('Ingresa tu clave OWNER_PIN de Pedidos_QR.gs para leer los pedidos.');
  }

  const res = await fetch(baseUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    redirect: 'follow',
    cache: 'no-store',
    body: JSON.stringify({ action: 'listar_pedidos', pin }),
  });
  if (!res.ok) {
    throw new Error(`El servidor respondió con error HTTP ${res.status}.`);
  }

  const text = await res.text();
  const parsed = parseAppsScriptResponse(text);
  if (!parsed.json) {
    throw new Error(parsed.errorMessage || 'Respuesta inválida de Apps Script.');
  }
  const json = parsed.json;

  if (json && typeof json === 'object' && !Array.isArray(json)) {
    const obj = json as Record<string, unknown>;
    if (obj.ok === false || obj.error) {
      throw new Error(explainScriptError(obj.error || obj.message || 'Acceso denegado: revisa tu clave.'));
    }
  }

  let rows: unknown[] = [];
  if (Array.isArray(json)) {
    rows = json;
  } else if (json && typeof json === 'object') {
    const obj = json as Record<string, unknown>;
    if (Array.isArray(obj.pedidos)) rows = obj.pedidos;
    else if (Array.isArray(obj.orders)) rows = obj.orders;
    else if (Array.isArray(obj.data)) rows = obj.data;
    else if (Array.isArray(obj.rows)) rows = obj.rows;
  }

  const result: Pedido[] = [];
  for (const rawRow of rows) {
    if (!rawRow || typeof rawRow !== 'object') continue;
    const row = rawRow as Record<string, unknown>;

    const rawCode = String(getField(row, 'code', 'Codigo', 'codigo', 'id') ?? '')
      .trim()
      .toUpperCase();
    const client = String(
      getField(row, 'customer', 'Cliente', 'cliente', 'client', 'name') ?? ''
    ).trim();
    if (!rawCode && !client) continue;

    const id = rawCode ? `ped_qr_${rawCode}` : `ped_qr_${Date.now()}_${result.length}`;
    const dateISO = normalizeDateISO(getField(row, 'date', 'Fecha', 'fecha'));
    const rawHora = String(getField(row, 'time', 'Hora', 'hora') ?? '').trim();
    const phone = String(getField(row, 'phone', 'Telefono', 'telefono') ?? '').trim();
    const zone = String(getField(row, 'zone', 'Zona', 'zona') ?? 'Por coordinar').trim();
    const notaRaw = String(getField(row, 'note', 'Nota', 'nota', 'notes', 'observacion') ?? '').trim();
    const totalFromSheet = Number(
      String(getField(row, 'totalUsd', 'Total_USD', 'total_usd', 'total') ?? 0).replace(',', '.')
    );
    const paymentReport = parsePaymentReport(row, notaRaw);
    const method = paymentReport && paymentReport.method !== 'Pagar al entregar'
      ? paymentReport.method
      : 'Pago Móvil';
    const fulfillmentStatus = mapFulfillmentStatus(getField(row, 'status', 'Estado', 'estado'));

    const { items, computedCostUsd, computedTotalUsd } = parseOrderItems(
      getField(row, 'items', 'Items_JSON', 'items_json', 'itemsJson', 'productos'),
      catalog,
      Number.isFinite(totalFromSheet) && totalFromSheet > 0 ? totalFromSheet : 0
    );

    const finalTotalUsd =
      Number.isFinite(totalFromSheet) && totalFromSheet > 0
        ? Math.round(totalFromSheet * 100) / 100
        : computedTotalUsd;

    const noteParts: string[] = [];
    if (rawCode) noteParts.push(`QR ${rawCode}`);
    if (rawHora) noteParts.push(rawHora);
    const cleanNote = notaRaw.split(' || ').filter((part) => !/^PAGO (REPORTADO|PENDIENTE) \|/i.test(part.trim())).join(' · ');
    if (cleanNote) noteParts.push(cleanNote);

    result.push({
      id,
      date: dateISO,
      dayLabel: getDayLabelFromISO(dateISO),
      client: client || 'Cliente QR',
      phone,
      zone,
      items,
      totalUsd: finalTotalUsd,
      costUsd: computedCostUsd,
      bcvAtOrder: currentBcv,
      method,
      status: 'pendiente',
      fulfillmentStatus,
      notes: noteParts.join(' · '),
      paymentReport,
    });
  }

  return result;
}

/**
 * Envía el nuevo estado a Pedidos_QR.gs (Google Sheets) para que el cliente lo vea en vivo.
 * Estrategia resiliente:
 * 1) Intenta POST con text/plain (compatible con Apps Script doPost sin preflight CORS).
 * 2) Si POST falla o es rechazado (ej. redirección CORS en Safari o doPost sin esa ruta),
 *    hace fallback automático a GET con query params.
 */
export async function pushQROrderStatus(
  orderId: string,
  fulfillmentStatus: FulfillmentStatus,
  orderNotes?: string
): Promise<{ ok: boolean; estado: string; error?: string }> {
  const codigo = extractQROrderCode(orderId, orderNotes);
  const estado = SHEET_STATUS_MAP[fulfillmentStatus] ?? 'Confirmado';
  const { url, pin } = loadQRConfig();

  const urlError = validateScriptUrl(url);
  if (urlError || !pin.trim()) {
    return {
      ok: false,
      estado,
      error: urlError || 'Configura tu OWNER_PIN en el botón ⚙️ de Pedidos QR.',
    };
  }

  const baseUrl = url.trim();
  const cleanPin = pin.trim();
  let lastError = 'Error de conexión.';

  // Attempt 1: POST JSON as text/plain (avoids CORS preflight)
  try {
    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      cache: 'no-store',
      body: JSON.stringify({
        action: 'actualizar_estado',
        pin: cleanPin,
        codigo,
        code: codigo,
        estado,
        status: estado,
      }),
    });

    if (res.ok) {
      const text = await res.text();
      const parsed = parseAppsScriptResponse(text);
      if (parsed.json && !Array.isArray(parsed.json)) {
        if (parsed.json.ok === false || parsed.json.error) {
          lastError = explainScriptError(parsed.json.error || parsed.json.message || 'No se pudo actualizar en Sheets.');
        } else {
          return { ok: true, estado };
        }
      } else if (Array.isArray(parsed.json)) {
        return { ok: true, estado };
      } else {
        lastError = parsed.errorMessage || 'Respuesta POST inválida.';
      }
    } else {
      lastError = `HTTP ${res.status}`;
    }
  } catch (err) {
    lastError = err instanceof Error ? err.message : 'Error en POST.';
  }

  return { ok: false, estado, error: lastError };
}
