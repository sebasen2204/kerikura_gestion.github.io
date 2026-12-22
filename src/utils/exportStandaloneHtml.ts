import { AppState } from '../types';

/**
 * Generates and downloads a standalone single-file HTML snapshot ready for GitHub Pages
 * using Tailwind CSS 3.4.17 CDN, Chart.js 4.4.1 CDN, Fredoka/Inter Google Fonts, and
 * localStorage persistence seeded with the user's current appState.
 */
export function downloadStandaloneHtml(state: AppState): void {
  const safeJson = JSON.stringify(state).replace(/<\/script>/gi, '<\\/script>');

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Ke Rikura · Gestión Integral</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <script src="https://cdn.tailwindcss.com/3.4.17"></script>
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
  <script>
    tailwind.config = {
      theme: {
        extend: {
          colors: {
            crema: '#FFF8E7',
            cacao: '#2C1816',
            cereza: '#D62828',
            naranja: '#F77F00',
            dorado: '#FCBF49',
            cancha: '#2D6A4F',
            tiza: '#FAF9F6'
          },
          fontFamily: {
            display: ['Fredoka', 'sans-serif'],
            sans: ['Inter', 'sans-serif']
          }
        }
      }
    };
  </script>
  <style>
    .no-scrollbar::-webkit-scrollbar { display: none; }
    .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
    .tabular-nums { font-variant-numeric: tabular-nums; }
  </style>
</head>
<body class="bg-crema text-cacao font-sans min-h-screen">
  <header class="sticky top-0 z-40 bg-cacao text-tiza border-b-4 border-dorado shadow">
    <div class="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <div class="w-10 h-10 rounded-full border-2 border-dorado bg-cacao flex items-center justify-center font-display font-bold text-dorado">KR</div>
        <div>
          <div class="flex items-center gap-2">
            <h1 class="font-display text-xl font-bold leading-none">Ke Rikura</h1>
            <span class="px-2 py-0.5 rounded-full bg-cancha text-[10px] font-semibold">Club Horno &amp; Cancha</span>
          </div>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <label class="flex items-center gap-1.5 rounded-lg bg-tiza/10 border border-dorado px-2.5 py-1.5 text-xs">
          <span class="text-dorado font-semibold">BCV</span>
          <input id="bcv-input" type="number" step="0.01" class="w-20 bg-transparent text-tiza font-bold text-right tabular-nums outline-none" />
        </label>
      </div>
    </div>
    <nav class="max-w-7xl mx-auto px-4 pb-2 overflow-x-auto no-scrollbar flex gap-1" id="tabs"></nav>
  </header>
  <main class="max-w-7xl mx-auto px-4 py-6" id="app"></main>
  <div id="toast" class="fixed bottom-4 right-4 hidden bg-cancha text-tiza px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold"></div>
  <script>
    const KEY = 'kerikura_app_v3_clean';
    const SEED = ${safeJson};
    const TABS = ['Dashboard','Proyección','Menú','Recetas','Compras','Inventario','Pedidos','Producción','Pagos','Socios','Objetivos'];
    let tab = 'Dashboard';
    let charts = [];
    let state = (function() {
      try {
        const s = JSON.parse(localStorage.getItem(KEY) || 'null');
        return s && Array.isArray(s.catalog) ? s : SEED;
      } catch { return SEED; }
    })();
    function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} }
    function ceil50(x) { return (!isFinite(x) || x <= 0) ? 0 : Math.ceil(x / 50) * 50; }
    function fmtUSD(n) { return '$' + (n || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    function fmtBs(n) { return 'Bs ' + ceil50(n || 0).toLocaleString('es-VE'); }
    function toast(msg) { const el = document.getElementById('toast'); el.textContent = msg; el.classList.remove('hidden'); setTimeout(() => el.classList.add('hidden'), 2600); }
    function destroyCharts() { charts.forEach(c => c.destroy()); charts = []; }
    function renderTabs() {
      const el = document.getElementById('tabs');
      el.innerHTML = TABS.map(t => '<button data-tab="' + t + '" class="px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ' + (t === tab ? 'bg-dorado text-cacao' : 'text-tiza/80 hover:bg-tiza/10') + '">' + t + '</button>').join('');
      el.querySelectorAll('button').forEach(b => b.onclick = () => { tab = b.dataset.tab; renderTabs(); renderCurrentTab(); });
    }
    function renderCurrentTab() {
      destroyCharts();
      const app = document.getElementById('app');
      const rev = state.pedidos.reduce((a, p) => a + p.totalUsd, 0);
      const cost = state.pedidos.reduce((a, p) => a + p.costUsd, 0);
      const net = rev - cost;
      if (tab === 'Dashboard') {
        app.innerHTML = '<div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">' +
          '<div class="bg-white rounded-2xl p-4 border border-cacao/10"><p class="text-xs text-cacao/65">Ingresos</p><p class="font-display text-2xl font-bold tabular-nums">' + fmtUSD(rev) + '</p><p class="text-xs text-cancha font-semibold tabular-nums">' + fmtBs(rev * state.bcv) + '</p></div>' +
          '<div class="bg-white rounded-2xl p-4 border border-cacao/10"><p class="text-xs text-cacao/65">Costos</p><p class="font-display text-2xl font-bold tabular-nums">' + fmtUSD(cost) + '</p><p class="text-xs text-naranja font-semibold tabular-nums">' + fmtBs(cost * state.bcv) + '</p></div>' +
          '<div class="bg-cacao text-tiza rounded-2xl p-4"><p class="text-xs text-tiza/70">Utilidad Bruta</p><p class="font-display text-2xl font-bold text-dorado tabular-nums">' + fmtUSD(net) + '</p><p class="text-xs tabular-nums">' + fmtBs(net * state.bcv) + '</p></div>' +
          '</div><div class="bg-white rounded-2xl p-4 border border-cacao/10"><div class="h-64 relative"><canvas id="c1"></canvas></div></div>';
        const ctx = document.getElementById('c1');
        if (window.Chart && ctx) {
          charts.push(new Chart(ctx, { type: 'bar', data: { labels: state.catalog.map(c => c.name), datasets: [{ label: 'PVP ($)', data: state.catalog.map(c => c.priceUsd), backgroundColor: '#2D6A4F' }, { label: 'Costo ($)', data: state.catalog.map(c => c.costUsd), backgroundColor: '#F77F00' }] }, options: { responsive: true, maintainAspectRatio: false } }));
        }
      } else if (tab === 'Menú') {
        app.innerHTML = '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">' + state.catalog.map(c =>
          '<div class="bg-white rounded-2xl p-4 border border-cacao/10"><h3 class="font-display text-lg font-bold">' + c.name + '</h3><p class="text-xs text-cacao/70">' + c.desc + '</p><div class="mt-3 flex justify-between items-baseline"><span class="font-display text-xl font-bold tabular-nums">' + fmtUSD(c.priceUsd) + '</span><span class="text-sm font-bold text-cancha tabular-nums">' + fmtBs(c.priceUsd * state.bcv) + '</span></div><p class="text-xs text-cacao/60 mt-1 tabular-nums">Costo: ' + fmtUSD(c.costUsd) + '</p></div>'
        ).join('') + '</div>';
      } else {
        const list = tab === 'Pedidos' ? state.pedidos.map(p => p.client + ' — ' + (p.fulfillmentStatus || 'confirmado') + ' · ' + fmtUSD(p.totalUsd))
          : tab === 'Pagos' ? state.pedidos.map(p => p.client + ' — ' + fmtUSD(p.totalUsd) + ' (' + p.status + ')')
          : tab === 'Socios' ? state.socios.map(s => s.name + ' · ' + s.role)
          : tab === 'Objetivos' ? state.objetivos.map(o => (o.done ? '✓ ' : '○ ') + o.title + ' [' + o.category + ']')
          : tab === 'Inventario' ? state.inventario.map(i => i.name + ': ' + i.qty + ' ' + i.unit)
          : tab === 'Recetas' ? state.recipes.map(r => r.name + ' — ' + r.yieldLabel)
          : ['Snapshot exportado desde Ke Rikura · Datos locales activos en ' + KEY];
        app.innerHTML = '<div class="bg-white rounded-2xl p-5 border border-cacao/10"><h2 class="font-display text-xl font-bold mb-3">' + tab + '</h2><ul class="divide-y divide-cacao/10 text-sm">' + list.map(l => '<li class="py-2.5">' + l + '</li>').join('') + '</ul></div>';
      }
    }
    const bcvInput = document.getElementById('bcv-input');
    bcvInput.value = state.bcv;
    bcvInput.oninput = (e) => { const v = parseFloat(e.target.value); if (v > 0) { state.bcv = v; save(); renderCurrentTab(); toast('BCV actualizado: ' + v); } };
    renderTabs();
    renderCurrentTab();
  </script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `ke-rikura-gestion-${state.weekKey}.html`;
  a.click();
  URL.revokeObjectURL(a.href);
}
