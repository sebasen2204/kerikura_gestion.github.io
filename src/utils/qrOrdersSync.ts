import { CatalogItem, FulfillmentStatus, OrderItem, PaymentMethod, Pedido } from '../types';
import { getDayLabelFromISO, getTodayISO, normalizeName } from '../data/defaultState';

export const PEDIDOS_QR_URL_KEY = 'kerikura_pedidos_qr_url';
export const PEDIDOS_QR_PIN_KEY = 'kerikura_pedidos_qr_pin';

export const DEFAULT_PEDIDOS_QR_URL =
  'https://script.google.com/macros/s/AKfycbyuybZcOYErgEJthO4yByfVGMEckodtjE8Abm2DWgYls2YXwjjcUyn3K3ReThqH1PYk/exec';

export interface QRConfig {
  url: string;
  pin: string;
}

export function loadQRConfig(): QRConfig {
  try {
    const savedUrl = window.localStorage.getItem(PEDIDOS_QR_URL_KEY);
    const savedPin = window.localStorage.getItem(PEDIDOS_QR_PIN_KEY);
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
    window.localStorage.setItem(PEDIDOS_QR_PIN_KEY, config.pin.trim());
  } catch {
    // ignore storage errors
  }
}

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
        (rawId && c.id === rawId) ||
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

export async function fetchQROrders(
  config: QRConfig,
  catalog: CatalogItem[],
  currentBcv: number
): Promise<Pedido[]> {
  const baseUrl = config.url.trim();
  const pin = config.pin.trim();

  if (!baseUrl || !baseUrl.startsWith('https://')) {
    throw new Error('Ingresa una URL válida de Google Apps Script (debe terminar en /exec).');
  }
  if (!pin) {
    throw new Error('Ingresa tu clave OWNER_PIN de Pedidos_QR.gs para leer los pedidos.');
  }

  const separator = baseUrl.includes('?') ? '&' : '?';
  const requestUrl = `${baseUrl}${separator}action=listar_pedidos&pin=${encodeURIComponent(pin)}`;

  const res = await fetch(requestUrl, {
    method: 'GET',
    redirect: 'follow',
  });
  if (!res.ok) {
    throw new Error(`El servidor respondió con error HTTP ${res.status}.`);
  }

  const text = await res.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(
      'Apps Script no devolvió JSON válido. Verifica que Pedidos_QR.gs tenga acceso en "Cualquier usuario".'
    );
  }

  if (json && typeof json === 'object' && !Array.isArray(json)) {
    const obj = json as Record<string, unknown>;
    if (obj.ok === false || obj.error) {
      throw new Error(String(obj.error || obj.message || 'Acceso denegado: revisa tu OWNER_PIN.'));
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

    const rawCode = String(
      getField(row, 'code', 'Codigo', 'codigo', 'id') ?? ''
    ).trim();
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
    const method = mapPaymentMethod(getField(row, 'method', 'Metodo', 'metodo'));
    const fulfillmentStatus = mapFulfillmentStatus(
      getField(row, 'status', 'Estado', 'estado')
    );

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
    if (notaRaw) noteParts.push(notaRaw);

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
    });
  }

  return result;
}

export async function pushQROrderStatus(
  orderId: string,
  fulfillmentStatus: FulfillmentStatus
): Promise<{ ok: boolean; estado: string; error?: string }> {
  const codigo = orderId.replace('ped_qr_', '').trim().toUpperCase();
  const estado = SHEET_STATUS_MAP[fulfillmentStatus] ?? 'Confirmado';
  const { url, pin } = loadQRConfig();

  if (!url || !pin) {
    return {
      ok: false,
      estado,
      error: 'Configura tu URL y OWNER_PIN en el botón ⚙️ de Pedidos QR.',
    };
  }

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'actualizar_estado',
        pin,
        codigo,
        estado,
      }),
    });

    if (!res.ok) {
      return { ok: false, estado, error: `HTTP ${res.status}` };
    }

    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (data && data.ok === false) {
      return { ok: false, estado, error: data.error || 'No se pudo actualizar en Sheets.' };
    }

    return { ok: true, estado };
  } catch (err) {
    return {
      ok: false,
      estado,
      error: err instanceof Error ? err.message : 'Error de conexión.',
    };
  }
}
