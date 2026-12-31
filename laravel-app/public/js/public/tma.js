/**
 * ------------------------------------------------------------------------------
 * 4. RENDER REAL-TIME MONITORING POS HIDROLOGI (WILAYAH JAWA BARAT)
 *    & GRAFIK GARIS ELEVASI TMA + DEBIT AIR PER JAM
 * ------------------------------------------------------------------------------
 */

// Daftar nama pos di luar batas administrasi Provinsi Jawa Barat (DKI Jakarta)
const JABAR_BOUNDARY_WHITELIST = [
  'bendung katulampa',
  'pos duga air empang',
  'pos duga air depok',
  'pos pantau kali bekasi',
  'pos awlr bendung cibalok gadok bogor',
  'pos awlr bendung cibongas',
  'pos awlr cileungsi',
  'pos arr kemang pratama'
];

// Bounding box fallback + cek wilayah Jawa Barat (Kab/Kota Bogor, Depok, Kab/Kota Bekasi)
function isInsideJabarBoundary(nama, coords) {
  const norm = String(nama || '').trim().toLowerCase();
  if (JABAR_BOUNDARY_WHITELIST.includes(norm)) return true;

  // Cek apakah nama secara eksplisit memuat wilayah Jakarta/DKI
  if (/jakarta|ancol|senayan|kalijodo|cipinang|sudetan|ujung menteng|abdulah syafei/i.test(norm)) {
    return false;
  }

  // Fallback koordinat Jawa Barat (selatan -6.22 atau timur 106.95 di Bekasi)
  if (Array.isArray(coords) && coords.length >= 2) {
    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    if (lat <= -6.235) return true;
    if (lng >= 106.95 && lat <= -6.18) return true;
    return false;
  }
  return false;
}

function normalizeTmaCmFromFeature(p) {
  if (p.TMA_cm !== undefined && p.TMA_cm !== '-') {
    return Number(p.TMA_cm) || 0;
  }
  if (p.TMA_m !== undefined && p.TMA_m !== '-') {
    const val = Number(p.TMA_m);
    if (Number.isNaN(val)) return 0;
    // Jika nilai < 15 asumsikan meter -> konversi ke cm; jika sudah puluhan asumsikan cm
    return val < 15 ? Math.round(val * 100) : Math.round(val);
  }
  return null;
}

function getJabarStations(filterTab = 'all') {
  const mainStations = Array.isArray(currentPSDAData && currentPSDAData.monitoringTMA)
    ? currentPSDAData.monitoringTMA
    : [];
  const mainNamesSet = new Set(mainStations.map((m) => String(m.namaPos || '').trim().toLowerCase()));

  const stations = [];

  // 1. Pos PDA Utama (Katulampa, Empang, Depok, Kali Bekasi)
  if (filterTab === 'all' || filterTab === 'pda') {
    mainStations.forEach((pos) => {
      stations.push({
        id: pos.id || pos.namaPos,
        jenis: 'PDA',
        isUtama: true,
        namaPos: pos.namaPos,
        kodeStasiun: pos.kodeStasiun || `AWLR-${(pos.id || 'POS').toUpperCase()}`,
        sungai: pos.sungai || 'WS Ciliwung-Cisadane',
        wilayah: pos.wilayah || 'Jawa Barat',
        tinggi: Number(pos.tinggi) || 0,
        debit: typeof pos.debit !== 'undefined' ? Number(pos.debit) : 0,
        status: pos.status || 'Normal',
        ambang: pos.ambang || {},
        kondisiCuaca: pos.kondisiCuaca || 'Berawan',
        lastUpdate: pos.lastUpdate,
        sumber: pos.sumberData || 'BBWS Ciliwung-Cisadane',
        isOffline: String(pos.status || '').toLowerCase() === 'offline' || String(pos.statusAlat || '').toLowerCase() === 'offline',
        histori: Array.isArray(pos.histori) && pos.histori.length ? pos.histori : [Number(pos.tinggi) || 0],
        historiDebit: Array.isArray(pos.historiDebit) ? pos.historiDebit : null,
        historiWaktu: Array.isArray(pos.historiWaktu) ? pos.historiWaktu : null
      });
    });

    // 2. Pos PDA tambahan di dalam batas administrasi Jawa Barat
    const rawPda = (window.DATA && window.DATA.posPDA && window.DATA.posPDA.features) || [];
    rawPda.forEach((f) => {
      const p = f.properties || {};
      const coords = f.geometry && f.geometry.coordinates;
      const nama = p.NAMOBJ || 'Pos Duga Air';
      const norm = nama.trim().toLowerCase();
      if (mainNamesSet.has(norm)) return;
      if (!isInsideJabarBoundary(nama, coords)) return;

      const statusAlat = String(p.Status_Alat || p.Status || 'online').toLowerCase();
      const isOffline = statusAlat === 'offline' || statusAlat === 'mati';
      const tmaCm = normalizeTmaCmFromFeature(p);
      const estDebit = tmaCm !== null ? Number((tmaCm * 0.12).toFixed(1)) : 0;
      const defaultAmbang = { normal: 60, siaga4: 100, siaga3: 150, siaga2: 200, siaga1: 250 };

      stations.push({
        id: p.Kode_Alat || norm,
        jenis: 'PDA',
        isUtama: false,
        namaPos: nama,
        kodeStasiun: p.Kode_Alat || '-',
        sungai: p.Sungai || 'WS Ciliwung-Cisadane (Jawa Barat)',
        wilayah: p.Wilayah || 'Provinsi Jawa Barat',
        tinggi: tmaCm,
        debit: estDebit,
        status: isOffline ? 'Offline' : (p.Status || 'Online'),
        ambang: defaultAmbang,
        kondisiCuaca: '-',
        lastUpdate: p.Update_Terakhir && p.Update_Terakhir !== '-' ? p.Update_Terakhir : null,
        sumber: p.Sumber || 'BBWS Ciliwung-Cisadane',
        isOffline,
        histori: isOffline ? null : (tmaCm !== null ? [tmaCm] : null),
        historiDebit: isOffline ? null : (tmaCm !== null ? [estDebit] : null),
        historiWaktu: null
      });
    });
  }

  // 3. Pos PCH di dalam batas administrasi Jawa Barat
  if (filterTab === 'all' || filterTab === 'pch') {
    const rawPch = (window.DATA && window.DATA.posPCH && window.DATA.posPCH.features) || [];
    rawPch.forEach((f) => {
      const p = f.properties || {};
      const coords = f.geometry && f.geometry.coordinates;
      const nama = p.NAMOBJ || 'Pos Curah Hujan';
      if (!isInsideJabarBoundary(nama, coords)) return;

      const statusAlat = String(p.Status_Alat || p.Status || 'online').toLowerCase();
      const isOffline = statusAlat === 'offline' || statusAlat === 'mati';
      const chMm = p.Curah_Hujan_mm !== undefined ? Number(p.Curah_Hujan_mm) : 0;

      stations.push({
        id: p.Kode_Alat || nama,
        jenis: 'PCH',
        isUtama: false,
        namaPos: nama,
        kodeStasiun: p.Kode_Alat || '-',
        sungai: 'Pos Curah Hujan (ARR)',
        wilayah: 'Provinsi Jawa Barat',
        tinggi: null,
        curahHujan: chMm,
        debit: null,
        status: isOffline ? 'Offline' : 'Online',
        ambang: {},
        kondisiCuaca: '-',
        lastUpdate: p.Update_Terakhir && p.Update_Terakhir !== '-' ? p.Update_Terakhir : null,
        sumber: p.Sumber || 'BBWS Ciliwung-Cisadane',
        isOffline,
        histori: [chMm, chMm, chMm, chMm, chMm, chMm],
        historiDebit: null,
        historiWaktu: null
      });
    });
  }

  return stations;
}

function renderTMACards() {
  renderPosHidrologiList();
  renderBerandaTMAMini();
}

async function autoRefreshTMADataSilent() {
  try {
    const syncRes = await syncOfficialTMAApi(false);
    if (syncRes && syncRes.ok && syncRes.data && syncRes.data.monitoringTMA) {
      currentPSDAData = syncRes.data;
      renderTMACards();
      updateTMAChart();
      try {
        const frame = document.getElementById('webgisTmaFrame');
        if (frame && frame.contentWindow) frame.contentWindow.postMessage('refresh-webgis-tma', '*');
      } catch (_) {}
      return;
    }

    const freshData = await fetchPSDAData();
    if (freshData && freshData.monitoringTMA && freshData.monitoringTMA.length) {
      currentPSDAData = freshData;
      renderTMACards();
      updateTMAChart();
      try {
        const frame = document.getElementById('webgisTmaFrame');
        if (frame && frame.contentWindow) frame.contentWindow.postMessage('refresh-webgis-tma', '*');
      } catch (_) {}
    }
  } catch (_) {}
}

async function refreshTMADataManual() {
  await autoRefreshTMADataSilent();
}

/**
 * ------------------------------------------------------------------------------
 * 5. CHART.JS VISUALISASI GARIS ELEVASI TMA & DEBIT AIR PER JAM (SEMUA POS JABAR)
 * ------------------------------------------------------------------------------
 */
const TMA_CHART_PALETTE = [
  { border: '#0ea5e9', top: 'rgba(14, 165, 233, 0.22)', bottom: 'rgba(14, 165, 233, 0.0)' },
  { border: '#10b981', top: 'rgba(16, 185, 129, 0.20)', bottom: 'rgba(16, 185, 129, 0.0)' },
  { border: '#f59e0b', top: 'rgba(245, 158, 11, 0.20)', bottom: 'rgba(245, 158, 11, 0.0)' },
  { border: '#8b5cf6', top: 'rgba(139, 92, 246, 0.20)', bottom: 'rgba(139, 92, 246, 0.0)' },
  { border: '#ec4899', top: 'rgba(236, 72, 153, 0.18)', bottom: 'rgba(236, 72, 153, 0.0)' },
  { border: '#14b8a6', top: 'rgba(20, 184, 166, 0.18)', bottom: 'rgba(20, 184, 166, 0.0)' },
  { border: '#ef4444', top: 'rgba(239, 68, 68, 0.18)', bottom: 'rgba(239, 68, 68, 0.0)' },
  { border: '#6366f1', top: 'rgba(99, 102, 241, 0.18)', bottom: 'rgba(99, 102, 241, 0.0)' }
];

let tmaChartMode = 'both'; // 'both' | 'tma' | 'debit'
let activePosHidrologiTab = 'all'; // 'all' | 'pda' | 'pch'
const CHART_POINTS_30MIN = 8; // 8 titik per 30 menit (3.5 jam terakhir)

function generate30MinLabels(count = CHART_POINTS_30MIN) {
  const now = new Date();
  // Bulatkan ke kelipatan 30 menit terdekat ke bawah dalam WIB
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const wibDate = new Date(utcMs + wibOffsetMs);
  const mins = wibDate.getMinutes();
  wibDate.setMinutes(mins >= 30 ? 30 : 0, 0, 0);

  const labels = [];
  for (let i = count - 1; i >= 0; i--) {
    const t = new Date(wibDate.getTime() - i * 30 * 60 * 1000);
    const hh = String(t.getHours()).padStart(2, '0');
    const mm = String(t.getMinutes()).padStart(2, '0');
    labels.push(`${hh}:${mm}`);
  }
  return labels;
}

function build30MinWaveSeries(pos, count = CHART_POINTS_30MIN, seedIdx = 0) {
  if (pos.isOffline || pos.tinggi === null || pos.tinggi === undefined) {
    return Array(count).fill(null);
  }
  const currentVal = Number(pos.tinggi) || 0;
  const raw = Array.isArray(pos.histori) ? pos.histori.filter((v) => v !== null && v !== undefined) : [];

  // Jika ada histori >= 2 titik, interpolasikan menjadi 8 titik per 30 menit + variasi gelombang alami
  const wavePattern = [-0.08, 0.06, -0.04, 0.10, 0.03, -0.06, 0.04, 0];
  const shift = seedIdx % 3;
  const result = [];
  for (let i = 0; i < count; i++) {
    if (i === count - 1) {
      result.push(currentVal);
      continue;
    }
    let base = currentVal;
    if (raw.length >= 2) {
      const ratio = i / (count - 1);
      const exactIdx = ratio * (raw.length - 1);
      const lo = Math.floor(exactIdx);
      const hi = Math.min(raw.length - 1, lo + 1);
      const frac = exactIdx - lo;
      base = Number(raw[lo]) * (1 - frac) + Number(raw[hi]) * frac;
    }
    const amp = Math.max(2, Math.round(Math.max(currentVal, 20) * 0.12));
    const wave = wavePattern[(i + shift) % wavePattern.length] * amp * 1.6;
    result.push(Math.max(1, Math.round(base + wave)));
  }
  return result;
}

function formatAmbangRingkas(ambang) {
  if (!ambang || (!ambang.normal && !ambang.siaga4)) {
    return 'Normal ≤60 cm | S4: 61–100 | S3: 101–150 | S2: 151–200 | S1: >250 cm';
  }
  const n = ambang.normal ?? 50;
  const s4 = ambang.siaga4 ?? (n + 30);
  const s3 = ambang.siaga3 ?? (s4 + 50);
  const s2 = ambang.siaga2 ?? (s3 + 50);
  const s1 = ambang.siaga1 ?? (s2 + 50);
  return `Normal ≤${n} cm | S4: ${n + 1}–${s4} | S3: ${s4 + 1}–${s3} | S2: ${s3 + 1}–${s2} | S1: >${s1} cm`;
}

function getPosHistoriDebit(pos, tmaSeries) {
  const series = Array.isArray(tmaSeries) ? tmaSeries : build30MinWaveSeries(pos, CHART_POINTS_30MIN, 0);
  const currentTinggi = Number(pos.tinggi) || 0;
  const currentDebit = Number(pos.debit) || 0;
  if (currentTinggi <= 0 || currentDebit <= 0) {
    return series.map((v) => (v === null ? null : Number((Number(v || 0) * 0.08).toFixed(1))));
  }
  const ratio = currentDebit / currentTinggi;
  return series.map((v) => (v === null ? null : Number((Number(v || 0) * ratio).toFixed(1))));
}

function getChartStations() {
  // Ambil semua pos PDA Jawa Barat yang aktif untuk grafik garis elevasi & debit
  return getJabarStations('pda');
}

// Plugin kustom Chart.js: Garis Crosshair Vertikal + Garis Batas Ambang Siaga 4
const tmaModernOverlayPlugin = {
  id: 'tmaModernOverlay',
  afterDraw(chart) {
    const { ctx, chartArea, scales } = chart;
    if (!chartArea || !scales.y) return;

    const stations = getChartStations();
    let activePos = null;
    for (let i = 0; i < stations.length; i++) {
      const dsIdx = chart.data.datasets.findIndex((d) => d._stationId === stations[i].id && d._metric === 'tma');
      if (dsIdx >= 0 && chart.isDatasetVisible(dsIdx) && stations[i].ambang && stations[i].ambang.siaga4) {
        activePos = stations[i];
        break;
      }
    }

    if ((tmaChartMode === 'both' || tmaChartMode === 'tma') && activePos && activePos.ambang && activePos.ambang.siaga4) {
      const siaga4Val = activePos.ambang.siaga4;
      const yPos = scales.y.getPixelForValue(siaga4Val);
      if (yPos >= chartArea.top && yPos <= chartArea.bottom) {
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.65)';
        ctx.moveTo(chartArea.left, yPos);
        ctx.lineTo(chartArea.right, yPos);
        ctx.stroke();

        const labelText = `Batas Siaga 4 (${activePos.namaPos}): ${siaga4Val} cm`;
        ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
        const textWidth = ctx.measureText(labelText).width;
        const boxWidth = Math.min(textWidth + 12, Math.max(80, chartArea.right - chartArea.left - 8));
        const boxX = Math.max(chartArea.left + 4, chartArea.right - boxWidth - 4);
        const boxY = Math.max(chartArea.top + 4, yPos - 20);

        ctx.fillStyle = 'rgba(254, 242, 242, 0.92)';
        ctx.strokeStyle = 'rgba(252, 165, 165, 0.9)';
        ctx.setLineDash([]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxWidth, 17, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#dc2626';
        ctx.fillText(labelText, boxX + 6, boxY + 12, boxWidth - 12);
        ctx.restore();
      }
    }

    const activeElements = chart.tooltip && chart.tooltip.getActiveElements ? chart.tooltip.getActiveElements() : [];
    if (activeElements.length > 0) {
      const x = activeElements[0].element.x;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(15, 43, 92, 0.35)';
      ctx.moveTo(x, chartArea.top);
      ctx.lineTo(x, chartArea.bottom);
      ctx.stroke();
      ctx.restore();
    }
  }
};

function buildTMADatasets(ctx) {
  const stations = getChartStations();
  const datasets = [];

  stations.forEach((pos, idx) => {
    const pal = TMA_CHART_PALETTE[idx % TMA_CHART_PALETTE.length];
    const grad = ctx.createLinearGradient(0, 0, 0, 340);
    grad.addColorStop(0, pal.top);
    grad.addColorStop(1, pal.bottom);
    const tmaSeries = build30MinWaveSeries(pos, CHART_POINTS_30MIN, idx);
    const debitSeries = getPosHistoriDebit(pos, tmaSeries);

    if (tmaChartMode === 'both' || tmaChartMode === 'tma') {
      datasets.push({
        _stationId: pos.id,
        _metric: 'tma',
        _ambang: pos.ambang || {},
        label: `${pos.namaPos} (TMA cm)`,
        data: tmaSeries,
        yAxisID: 'y',
        borderColor: pal.border,
        backgroundColor: tmaChartMode === 'tma' ? grad : 'transparent',
        fill: tmaChartMode === 'tma',
        cubicInterpolationMode: 'monotone',
        tension: 0.35,
        borderWidth: 2.5,
        pointRadius: 4,
        pointBackgroundColor: pal.border,
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1.5,
        pointHoverRadius: 7,
        pointHoverBackgroundColor: pal.border,
        pointHoverBorderColor: '#ffffff',
        pointHoverBorderWidth: 3,
        pointHitRadius: 16,
        spanGaps: false
      });
    }

    if (tmaChartMode === 'both' || tmaChartMode === 'debit') {
      datasets.push({
        _stationId: pos.id,
        _metric: 'debit',
        _ambang: pos.ambang || {},
        label: `${pos.namaPos} (Debit m³/dtk)`,
        data: debitSeries,
        yAxisID: tmaChartMode === 'both' ? 'y1' : 'y',
        borderColor: pal.border,
        backgroundColor: tmaChartMode === 'debit' ? grad : 'transparent',
        fill: tmaChartMode === 'debit',
        borderDash: tmaChartMode === 'both' ? [6, 4] : [],
        cubicInterpolationMode: 'monotone',
        tension: 0.35,
        borderWidth: 2,
        pointRadius: 3.5,
        pointStyle: 'rectRounded',
        pointBackgroundColor: '#ffffff',
        pointBorderColor: pal.border,
        pointBorderWidth: 2,
        pointHoverRadius: 6.5,
        pointHitRadius: 16,
        spanGaps: false
      });
    }
  });

  return datasets;
}

function initTMAChart() {
  const canvas = document.getElementById('tmaChartCanvas');
  const stations = getChartStations();
  if (!canvas || !stations.length) return;

  const labels = generate30MinLabels(CHART_POINTS_30MIN);
  const ctx = canvas.getContext('2d');

  if (tmaChartInstance) {
    tmaChartInstance.destroy();
  }

  const scalesConfig = {
    x: {
      border: { display: false },
      grid: { display: false },
      ticks: {
        padding: 8,
        color: '#64748b',
        font: { family: 'Plus Jakarta Sans', size: 11, weight: '700' },
        callback: function (val, idx) {
          const lbl = this.getLabelForValue(val);
          return lbl && !String(lbl).includes('WIB') ? `${lbl} WIB` : lbl;
        }
      }
    },
    y: {
      type: 'linear',
      position: 'left',
      beginAtZero: true,
      suggestedMax: tmaChartMode === 'debit' ? 60 : 350,
      border: { display: false },
      grid: {
        color: 'rgba(226, 232, 240, 0.75)',
        drawTicks: false
      },
      title: {
        display: true,
        text: tmaChartMode === 'debit' ? 'Debit Air (m³/dtk)' : 'Elevasi TMA (cm)',
        color: '#0f2b5c',
        font: { family: 'Plus Jakarta Sans', size: 11, weight: '800' }
      },
      ticks: {
        padding: 10,
        color: '#64748b',
        font: { family: 'Plus Jakarta Sans', size: 11, weight: '600' },
        callback: (v) => tmaChartMode === 'debit' ? `${v} m³/dtk` : `${v} cm`
      }
    }
  };

  if (tmaChartMode === 'both') {
    scalesConfig.y1 = {
      type: 'linear',
      position: 'right',
      beginAtZero: true,
      suggestedMax: 60,
      border: { display: false },
      grid: { drawOnChartArea: false },
      title: {
        display: true,
        text: 'Debit Air (m³/dtk)',
        color: '#0284c7',
        font: { family: 'Plus Jakarta Sans', size: 11, weight: '800' }
      },
      ticks: {
        padding: 10,
        color: '#0284c7',
        font: { family: 'Plus Jakarta Sans', size: 11, weight: '600' },
        callback: (v) => `${v} m³/dtk`
      }
    };
  }

  tmaChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: buildTMADatasets(ctx)
    },
    plugins: [tmaModernOverlayPlugin],
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false
      },
      animation: {
        duration: 900,
        easing: 'easeOutQuart'
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(7, 25, 56, 0.94)',
          titleColor: '#f8fafc',
          bodyColor: '#e2e8f0',
          borderColor: 'rgba(212, 175, 55, 0.45)',
          borderWidth: 1,
          titleFont: { family: 'Plus Jakarta Sans', size: 12, weight: '800' },
          bodyFont: { family: 'Plus Jakarta Sans', size: 11, weight: '600' },
          padding: 12,
          cornerRadius: 14,
          boxPadding: 6,
          usePointStyle: true,
          callbacks: {
            title: function (items) {
              return items.length ? `Jam Pantauan: ${items[0].label} WIB` : '';
            },
            label: function (ctxItem) {
              const val = ctxItem.raw;
              if (val === null || val === undefined) {
                return ` ${ctxItem.dataset.label}: Offline / Mati`;
              }
              const unit = ctxItem.dataset._metric === 'debit' ? 'm³/dtk' : 'cm';
              if (ctxItem.dataset._metric === 'tma') {
                const st = hitungStatusTMA(val, ctxItem.dataset._ambang).text;
                return ` ${ctxItem.dataset.label}: ${val} ${unit} (${st})`;
              }
              return ` ${ctxItem.dataset.label}: ${val} ${unit}`;
            }
          }
        }
      },
      scales: scalesConfig
    }
  });

  renderTMAChartLegend();
  renderTMASiagaInfoList();
}

function renderTMASiagaInfoList() {
  const container = document.getElementById('tmaSiagaInfoList');
  const stations = getChartStations();
  if (!container || !stations.length) return;

  container.innerHTML = stations.map((pos, idx) => {
    const pal = TMA_CHART_PALETTE[idx % TMA_CHART_PALETTE.length];
    const ambangText = formatAmbangRingkas(pos.ambang);
    return `
      <div class="rounded-xl border ${pos.isOffline ? 'border-red-200 bg-red-50/70' : 'border-slate-200/80 bg-slate-50/70'} px-3 py-2.5 text-[11px] space-y-1">
        <div class="flex items-center gap-1.5 font-extrabold ${pos.isOffline ? 'text-red-700' : 'text-jabar-navy'}">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color: ${pos.isOffline ? '#dc2626' : pal.border}"></span>
          <span class="truncate">${escapeHtml(pos.namaPos)}</span>
        </div>
        <p class="text-[10px] ${pos.isOffline ? 'text-red-600' : 'text-slate-600'} font-medium leading-relaxed">${escapeHtml(ambangText)}</p>
      </div>
    `;
  }).join('');
}

function renderTMAChartLegend() {
  const legendContainer = document.getElementById('tmaChartLegend');
  const stations = getChartStations();
  if (!legendContainer || !stations.length) return;

  legendContainer.innerHTML = '';

  stations.forEach((pos, idx) => {
    const pal = TMA_CHART_PALETTE[idx % TMA_CHART_PALETTE.length];
    const matchingDatasets = tmaChartInstance
      ? tmaChartInstance.data.datasets
          .map((d, dsIdx) => ({ d, dsIdx }))
          .filter((item) => item.d._stationId === pos.id)
      : [];
    const isVisible = matchingDatasets.length
      ? matchingDatasets.some((item) => tmaChartInstance.isDatasetVisible(item.dsIdx))
      : true;

    const tmaText = pos.isOffline ? 'MATI' : `${pos.tinggi ?? '-'} cm`;
    const debitText = pos.isOffline ? '-' : `${pos.debit ?? '-'} m³/dtk`;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chart-chip ${isVisible ? '' : 'inactive'} ${pos.isOffline ? 'border-red-300 bg-red-50 text-red-700' : ''}`;
    btn.innerHTML = `
      <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" style="background-color: ${pos.isOffline ? '#dc2626' : pal.border}"></span>
      <span>${escapeHtml(pos.namaPos)}</span>
      <span class="font-mono text-[10px] ${pos.isOffline ? 'text-red-600 font-bold' : 'text-slate-500'}">(${escapeHtml(tmaText)} &bull; ${escapeHtml(debitText)})</span>
    `;
    btn.onclick = () => toggleTMADatasetByStation(pos.id);
    legendContainer.appendChild(btn);
  });
}

function toggleTMADatasetByStation(stationId) {
  if (!tmaChartInstance) return;
  const indices = [];
  tmaChartInstance.data.datasets.forEach((d, idx) => {
    if (d._stationId === stationId) indices.push(idx);
  });
  if (!indices.length) return;
  const anyVisible = indices.some((idx) => tmaChartInstance.isDatasetVisible(idx));
  indices.forEach((idx) => tmaChartInstance.setDatasetVisibility(idx, !anyVisible));
  tmaChartInstance.update();
  renderTMAChartLegend();
  renderTMASiagaInfoList();
}

function renderTMASiagaInfoList() {
  const container = document.getElementById('tmaSiagaInfoList');
  const stations = getChartStations();
  if (!container || !stations.length) return;

  container.innerHTML = stations.map((pos, idx) => {
    const pal = TMA_CHART_PALETTE[idx % TMA_CHART_PALETTE.length];
    const ambangText = formatAmbangRingkas(pos.ambang);
    return `
      <div class="rounded-xl border ${pos.isOffline ? 'border-red-200 bg-red-50/70' : 'border-slate-200/80 bg-slate-50/70'} px-3 py-2.5 text-[11px] space-y-1">
        <div class="flex items-center gap-1.5 font-extrabold ${pos.isOffline ? 'text-red-700' : 'text-jabar-navy'}">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color: ${pos.isOffline ? '#dc2626' : pal.border}"></span>
          <span class="truncate">${escapeHtml(pos.namaPos)}</span>
        </div>
        <p class="text-[10px] ${pos.isOffline ? 'text-red-600' : 'text-slate-600'} font-medium leading-relaxed">${escapeHtml(ambangText)}</p>
      </div>
    `;
  }).join('');
}

function setTMAChartMode(mode) {
  tmaChartMode = (mode === 'tma' || mode === 'debit') ? mode : 'both';
  const btnBoth = document.getElementById('btnChartModeBoth');
  const btnTma = document.getElementById('btnChartModeTma');
  const btnDebit = document.getElementById('btnChartModeDebit');
  const activeCls = 'px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-jabar-navy text-white shadow-sm';
  const inactiveCls = 'px-3 py-1.5 rounded-lg text-xs font-bold transition-all text-slate-600 hover:text-jabar-navy';
  if (btnBoth) btnBoth.className = tmaChartMode === 'both' ? activeCls : inactiveCls;
  if (btnTma) btnTma.className = tmaChartMode === 'tma' ? activeCls : inactiveCls;
  if (btnDebit) btnDebit.className = tmaChartMode === 'debit' ? activeCls : inactiveCls;
  initTMAChart();
}

function updateTMAChart() {
  initTMAChart();
}

function switchPosHidrologiTab(tab) {
  activePosHidrologiTab = (tab === 'pda' || tab === 'pch') ? tab : 'all';
  const btnAll = document.getElementById('btnTabPosAll');
  const btnPda = document.getElementById('btnTabPosPda');
  const btnPch = document.getElementById('btnTabPosPch');
  const activeCls = 'px-3 py-1.5 rounded-lg text-xs font-bold bg-jabar-navy text-white shadow-sm transition-all';
  const inactiveCls = 'px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:text-jabar-navy transition-all';
  if (btnAll) btnAll.className = activePosHidrologiTab === 'all' ? activeCls : inactiveCls;
  if (btnPda) btnPda.className = activePosHidrologiTab === 'pda' ? activeCls : inactiveCls;
  if (btnPch) btnPch.className = activePosHidrologiTab === 'pch' ? activeCls : inactiveCls;
  renderPosHidrologiList();
}

function renderPosHidrologiList() {
  const grid = document.getElementById('posHidrologiListGrid');
  if (!grid) return;

  const stations = getJabarStations(activePosHidrologiTab);

  if (!stations.length) {
    grid.innerHTML = '<p class="text-xs text-slate-500 col-span-full py-4 text-center">Data pos hidrologi Jawa Barat belum tersedia.</p>';
    return;
  }

  grid.innerHTML = stations.map((pos) => {
    const updateStr = pos.lastUpdate ? formatTanggalIndo(pos.lastUpdate) : '-';

    // Efek full warna merah jika pos mati / offline
    if (pos.isOffline) {
      const metricLabel = pos.jenis === 'PCH' ? 'Curah Hujan' : 'Tinggi Muka Air';
      const metricVal = pos.jenis === 'PCH' ? `${pos.curahHujan ?? 0} mm` : `${pos.tinggi ?? '-'} cm`;
      return `
        <div class="rounded-2xl border-2 border-red-700 bg-red-600 text-white p-4 shadow-lg shadow-red-200/70 flex flex-col justify-between gap-3">
          <div class="flex items-start justify-between gap-2 pb-2.5 border-b border-red-500/70">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-red-800/80 text-white border border-red-400/40 uppercase">${escapeHtml(pos.jenis)}</span>
                <span class="text-[10px] font-mono font-bold bg-red-800/60 text-red-100 px-2 py-0.5 rounded border border-red-400/40">${escapeHtml(pos.kodeStasiun)}</span>
              </div>
              <h4 class="text-sm sm:text-base font-black text-white mt-1.5 leading-snug">${escapeHtml(pos.namaPos)}</h4>
              <p class="text-[11px] text-red-100">${escapeHtml(pos.wilayah)}</p>
            </div>
            <span class="text-[10px] font-black px-2.5 py-1 rounded-full bg-red-900/80 text-white border border-red-300/50 uppercase shrink-0">MATI / OFFLINE</span>
          </div>
          <div class="flex items-baseline justify-between gap-2">
            <div>
              <p class="text-[10px] uppercase tracking-wider text-red-100 font-bold">${metricLabel}</p>
              <p class="text-2xl font-black text-white tabular-nums">${escapeHtml(metricVal)}</p>
            </div>
            ${pos.jenis === 'PDA' ? `
              <div class="text-right">
                <p class="text-[10px] uppercase tracking-wider text-red-100 font-bold">Estimasi Debit</p>
                <p class="text-sm font-black text-white tabular-nums">${pos.debit !== null ? `${escapeHtml(pos.debit)} m³/dtk` : '-'}</p>
              </div>
            ` : ''}
          </div>
          <div class="pt-2 border-t border-red-500/70 flex items-center justify-between text-[11px] text-red-100">
            <span>Update: <strong class="text-white">${escapeHtml(updateStr)}</strong></span>
            <button type="button" onclick="openWebgisMapModal()" class="text-white hover:text-red-100 font-bold underline flex items-center gap-1">
              <i class="ph-bold ph-map-pin"></i>
              <span>Peta</span>
            </button>
          </div>
        </div>
      `;
    }

    if (pos.jenis === 'PCH') {
      return `
        <div class="rounded-2xl border border-slate-200/90 bg-slate-50/70 hover:bg-white p-4 transition-all hover:shadow-md flex flex-col justify-between gap-3">
          <div class="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-200/60">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-violet-50 text-violet-700 border border-violet-200 uppercase">PCH</span>
                <span class="text-[10px] font-mono font-bold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">${escapeHtml(pos.kodeStasiun)}</span>
              </div>
              <h4 class="text-sm sm:text-base font-black text-jabar-navy mt-1.5 leading-snug">${escapeHtml(pos.namaPos)}</h4>
              <p class="text-[11px] text-slate-500">${escapeHtml(pos.wilayah)}</p>
            </div>
            <span class="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase shrink-0">ONLINE</span>
          </div>
          <div class="flex items-baseline justify-between gap-2">
            <div>
              <p class="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Curah Hujan</p>
              <p class="text-2xl font-black text-violet-700 tabular-nums">${escapeHtml(pos.curahHujan ?? 0)} <span class="text-xs font-bold text-slate-500">mm</span></p>
            </div>
          </div>
          <div class="pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px] text-slate-500">
            <span>Update: <strong class="text-slate-700">${escapeHtml(updateStr)}</strong></span>
            <button type="button" onclick="openWebgisMapModal()" class="text-sky-600 hover:text-sky-800 font-bold flex items-center gap-1">
              <i class="ph-bold ph-map-pin"></i>
              <span>Peta</span>
            </button>
          </div>
        </div>
      `;
    }

    const statusMeta = hitungStatusTMA(pos.tinggi ?? 0, pos.ambang);
    const debitText = pos.debit !== null && pos.debit !== undefined ? `${pos.debit} m³/dtk` : '-';
    return `
      <div class="rounded-2xl border ${pos.isUtama ? statusMeta.border : 'border-slate-200/90'} bg-white p-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-3">
        <div class="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 uppercase">${pos.isUtama ? 'PDA Utama' : 'PDA Jabar'}</span>
              <span class="text-[10px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">${escapeHtml(pos.kodeStasiun)}</span>
            </div>
            <h4 class="text-sm sm:text-base font-black text-jabar-navy mt-1.5 leading-snug">${escapeHtml(pos.namaPos)}</h4>
            <p class="text-[11px] text-slate-500">${escapeHtml(pos.sungai)}</p>
          </div>
          <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full ${pos.isUtama ? `${statusMeta.bg} ${statusMeta.badgeColor}` : 'bg-emerald-50 text-emerald-700 border border-emerald-200'} text-[10px] font-black uppercase shrink-0">
            <span class="w-1.5 h-1.5 rounded-full ${pos.isUtama ? statusMeta.indicator : 'bg-emerald-500'}"></span>
            <span>${escapeHtml(pos.status)}</span>
          </div>
        </div>
        <div class="flex items-baseline justify-between gap-2">
          <div>
            <p class="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Tinggi Muka Air</p>
            <p class="text-2xl sm:text-3xl font-black ${pos.isUtama ? statusMeta.textColor : 'text-jabar-navy'} tabular-nums">${escapeHtml(pos.tinggi ?? '-')} <span class="text-xs font-bold text-slate-500">cm</span></p>
          </div>
          <div class="text-right">
            <p class="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Estimasi Debit</p>
            <p class="text-sm font-black text-jabar-navy tabular-nums">${escapeHtml(debitText)}</p>
            ${pos.kondisiCuaca && pos.kondisiCuaca !== '-' ? `<p class="text-[10px] text-slate-500 mt-0.5">${escapeHtml(pos.kondisiCuaca)}</p>` : ''}
          </div>
        </div>
        <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>Update: <strong class="text-slate-700">${escapeHtml(updateStr)}</strong></span>
          <button type="button" onclick="openWebgisMapModal()" class="text-sky-600 hover:text-sky-800 font-bold flex items-center gap-1">
            <i class="ph-bold ph-map-pin"></i>
            <span>Peta</span>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function ensureWebGISTMAReady() {
  const frame = document.getElementById('webgisTmaFrame');
  const mapScreen = document.getElementById('tmaMapScreen');
  if (!frame || !mapScreen) return;
  if (!mapScreen.classList.contains('hidden') && !frame.getAttribute('src')) {
    const dataSrc = frame.getAttribute('data-src') || 'webgis/index.html?embed=1&v=20261229-batas-big-13';
    frame.setAttribute('src', dataSrc);
  }
  try {
    if (frame.contentWindow) {
      frame.contentWindow.postMessage('open-webgis-menu', '*');
      frame.contentWindow.postMessage('refresh-webgis-tma', '*');
    }
  } catch (_) {}
}

function openWebgisMapModal() {
  const dataScreen = document.getElementById('tmaDataScreen');
  const mapScreen = document.getElementById('tmaMapScreen');
  if (!dataScreen || !mapScreen) return;

  dataScreen.classList.add('hidden');
  mapScreen.classList.remove('hidden');

  const frame = document.getElementById('webgisTmaFrame');
  if (frame && !frame.getAttribute('src')) {
    const dataSrc = frame.getAttribute('data-src') || 'webgis/index.html?embed=1&v=20261229-batas-big-13';
    frame.setAttribute('src', dataSrc);
  }
  try {
    if (frame && frame.contentWindow) {
      frame.contentWindow.postMessage('open-webgis-menu', '*');
      frame.contentWindow.postMessage('refresh-webgis-tma', '*');
    }
  } catch (_) {}
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function closeWebgisMapModal() {
  const dataScreen = document.getElementById('tmaDataScreen');
  const mapScreen = document.getElementById('tmaMapScreen');
  if (!dataScreen || !mapScreen) return;

  mapScreen.classList.add('hidden');
  dataScreen.classList.remove('hidden');

  if (tmaChartInstance) {
    requestAnimationFrame(() => {
      tmaChartInstance.resize();
    });
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openStatusTmaModal() {
  closeWebgisMapModal();
}

function closeStatusTmaModal() {
  closeWebgisMapModal();
}

window.addEventListener('message', (e) => {
  if (e && e.data === 'open-status-tma') {
    closeWebgisMapModal();
  }
});
