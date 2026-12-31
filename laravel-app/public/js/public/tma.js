/**
 * ------------------------------------------------------------------------------
 * 4. RENDER REAL-TIME MONITORING TINGGI MUKA AIR (TMA)
 * ------------------------------------------------------------------------------
 */
function renderTMACards() {
  renderPosHidrologiList();
  renderBerandaTMAMini();
}


async function refreshTMADataManual() {
  showToast('Menghubungi server telemetri resmi BBWS Ciliwung Cisadane & DSDA...', 'info');
  const syncRes = await syncOfficialTMAApi(true);
  if (syncRes.ok && syncRes.data && syncRes.data.monitoringTMA) {
    currentPSDAData = syncRes.data;
    renderTMACards();
    updateTMAChart();
    try {
      const frame = document.getElementById('webgisTmaFrame');
      if (frame && frame.contentWindow) frame.contentWindow.postMessage('refresh-webgis-tma', '*');
    } catch (_) {}
    showToast(syncRes.message || 'Data TMA resmi berhasil disinkronkan!', 'success');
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
    showToast('Data TMA berhasil disegarkan dari server!', 'info');
  }
}

/**
 * ------------------------------------------------------------------------------
 * 5. CHART.JS VISUALISASI HISTORIS TMA MODERN & SMOOTH (4 POS, GRADIENT, CROSSHAIR)
 * ------------------------------------------------------------------------------
 */
const TMA_CHART_PALETTE = [
  { border: '#0ea5e9', top: 'rgba(14, 165, 233, 0.32)', bottom: 'rgba(14, 165, 233, 0.0)' },
  { border: '#10b981', top: 'rgba(16, 185, 129, 0.28)', bottom: 'rgba(16, 185, 129, 0.0)' },
  { border: '#f59e0b', top: 'rgba(245, 158, 11, 0.28)', bottom: 'rgba(245, 158, 11, 0.0)' },
  { border: '#8b5cf6', top: 'rgba(139, 92, 246, 0.28)', bottom: 'rgba(139, 92, 246, 0.0)' }
];

let tmaChartMode = 'tma'; // 'tma' | 'debit'
let activePosHidrologiTab = 'all'; // 'all' | 'pda' | 'pch'

function getPosHistoriDebit(pos) {
  if (Array.isArray(pos.historiDebit) && pos.historiDebit.length) {
    return pos.historiDebit;
  }
  const histori = Array.isArray(pos.histori) ? pos.histori : [];
  const currentTinggi = Number(pos.tinggi) || 0;
  const currentDebit = Number(pos.debit) || 0;
  if (currentTinggi <= 0 || currentDebit <= 0) {
    return histori.map((v) => Number((Number(v || 0) * 0.08).toFixed(1)));
  }
  const ratio = currentDebit / currentTinggi;
  return histori.map((v) => Number((Number(v || 0) * ratio).toFixed(1)));
}

// Plugin kustom Chart.js: Garis Crosshair Vertikal + Garis Batas Ambang Siaga 4
const tmaModernOverlayPlugin = {
  id: 'tmaModernOverlay',
  afterDraw(chart) {
    const { ctx, chartArea, scales } = chart;
    if (!chartArea || !scales.y) return;

    // 1. Garis putus-putus Ambang Siaga 4 (hanya pada mode TMA)
    const posList = (currentPSDAData && currentPSDAData.monitoringTMA) || [];
    let activePos = null;
    for (let i = 0; i < posList.length; i++) {
      if (chart.isDatasetVisible(i)) {
        activePos = posList[i];
        break;
      }
    }

    if (tmaChartMode === 'tma' && activePos && activePos.ambang && activePos.ambang.siaga4) {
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

        // Label Ambang Siaga 4 (terjepit aman di dalam area grafik agar tidak terpotong di HP)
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

    // 2. Garis Crosshair Vertikal saat kursor diarahkan (hover)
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
  const posList = (currentPSDAData && currentPSDAData.monitoringTMA) || [];
  return posList.map((pos, idx) => {
    const pal = TMA_CHART_PALETTE[idx % TMA_CHART_PALETTE.length];
    const grad = ctx.createLinearGradient(0, 0, 0, 340);
    grad.addColorStop(0, pal.top);
    grad.addColorStop(1, pal.bottom);

    return {
      label: pos.namaPos,
      data: tmaChartMode === 'debit' ? getPosHistoriDebit(pos) : (pos.histori || []),
      borderColor: pal.border,
      backgroundColor: grad,
      fill: true,
      cubicInterpolationMode: 'monotone',
      tension: 0.42,
      borderWidth: 3,
      pointRadius: 0,
      pointHoverRadius: 7,
      pointHoverBackgroundColor: pal.border,
      pointHoverBorderColor: '#ffffff',
      pointHoverBorderWidth: 3,
      pointHitRadius: 20
    };
  });
}

function initTMAChart() {
  const canvas = document.getElementById('tmaChartCanvas');
  if (!canvas || !currentPSDAData.monitoringTMA || !currentPSDAData.monitoringTMA.length) return;

  const firstPos = currentPSDAData.monitoringTMA[0];
  const labels = (firstPos && firstPos.historiWaktu) || ['12:00', '13:00', '14:00', '15:00', '16:00', 'Sekarang'];
  const ctx = canvas.getContext('2d');

  if (tmaChartInstance) {
    tmaChartInstance.destroy();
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
        duration: 1100,
        easing: 'easeOutQuart'
      },
      transitions: {
        active: {
          animation: { duration: 250 }
        }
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
              const pos = currentPSDAData.monitoringTMA[ctxItem.datasetIndex];
              const val = ctxItem.raw;
              if (tmaChartMode === 'debit') {
                const tmaVal = pos && pos.histori ? pos.histori[ctxItem.dataIndex] : '-';
                return ` ${ctxItem.dataset.label}: ${val} m³/dtk (TMA: ${tmaVal} cm)`;
              }
              const st = pos ? hitungStatusTMA(val, pos.ambang).text : 'Normal';
              return ` ${ctxItem.dataset.label}: ${val} cm (${st})`;
            }
          }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          suggestedMax: tmaChartMode === 'debit' ? 60 : 350,
          border: { display: false },
          grid: {
            color: 'rgba(226, 232, 240, 0.75)',
            drawTicks: false
          },
          ticks: {
            padding: 10,
            color: '#64748b',
            font: { family: 'Plus Jakarta Sans', size: 11, weight: '600' },
            callback: (v) => tmaChartMode === 'debit' ? (v + ' m³/dtk') : (v + ' cm')
          }
        },
        x: {
          border: { display: false },
          grid: { display: false },
          ticks: {
            padding: 8,
            color: '#64748b',
            font: { family: 'Plus Jakarta Sans', size: 11, weight: '700' }
          }
        }
      }
    }
  });

  renderTMAChartLegend();
}

function renderTMAChartLegend() {
  const legendContainer = document.getElementById('tmaChartLegend');
  if (!legendContainer || !currentPSDAData.monitoringTMA) return;

  legendContainer.innerHTML = '';

  currentPSDAData.monitoringTMA.forEach((pos, idx) => {
    const pal = TMA_CHART_PALETTE[idx % TMA_CHART_PALETTE.length];
    const isVisible = tmaChartInstance ? tmaChartInstance.isDatasetVisible(idx) : true;

    const metricText = tmaChartMode === 'debit'
      ? `${pos.debit ?? '-'} m³/dtk`
      : `${pos.tinggi} cm`;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chart-chip ${isVisible ? '' : 'inactive'}`;
    btn.innerHTML = `
      <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" style="background-color: ${pal.border}"></span>
      <span>${escapeHtml(pos.namaPos)}</span>
      <span class="font-mono text-[10px] text-slate-400">(${escapeHtml(metricText)})</span>
    `;
    btn.onclick = () => toggleTMADataset(idx);
    legendContainer.appendChild(btn);
  });
}

function toggleTMADataset(idx) {
  if (!tmaChartInstance) return;
  const isVisible = tmaChartInstance.isDatasetVisible(idx);
  tmaChartInstance.setDatasetVisibility(idx, !isVisible);
  tmaChartInstance.update();
  renderTMAChartLegend();
}

function setTMAChartMode(mode) {
  tmaChartMode = mode === 'debit' ? 'debit' : 'tma';
  const btnTma = document.getElementById('btnChartModeTma');
  const btnDebit = document.getElementById('btnChartModeDebit');
  if (btnTma && btnDebit) {
    const activeCls = 'px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all bg-jabar-navy text-white shadow-sm';
    const inactiveCls = 'px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all text-slate-600 hover:text-jabar-navy';
    btnTma.className = tmaChartMode === 'tma' ? activeCls : inactiveCls;
    btnDebit.className = tmaChartMode === 'debit' ? activeCls : inactiveCls;
  }
  initTMAChart();
}

function updateTMAChart() {
  const canvas = document.getElementById('tmaChartCanvas');
  if (!tmaChartInstance || !canvas) {
    initTMAChart();
    return;
  }

  const posList = currentPSDAData.monitoringTMA || [];
  if (posList.length !== tmaChartInstance.data.datasets.length) {
    initTMAChart();
    return;
  }

  if (posList[0] && posList[0].historiWaktu) {
    tmaChartInstance.data.labels = posList[0].historiWaktu;
  }

  posList.forEach((pos, idx) => {
    if (tmaChartInstance.data.datasets[idx]) {
      tmaChartInstance.data.datasets[idx].data = tmaChartMode === 'debit' ? getPosHistoriDebit(pos) : (pos.histori || []);
      tmaChartInstance.data.datasets[idx].label = pos.namaPos;
    }
  });

  tmaChartInstance.update();
  renderTMAChartLegend();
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

  const mainStations = Array.isArray(currentPSDAData && currentPSDAData.monitoringTMA)
    ? currentPSDAData.monitoringTMA
    : [];
  const mainNamesSet = new Set(mainStations.map((m) => String(m.namaPos || '').trim().toLowerCase()));

  const dataSource = window.DATA || {};
  const rawPda = ((dataSource.posPDA && dataSource.posPDA.features) || []).filter((f) => {
    const nm = String((f.properties && f.properties.NAMOBJ) || '').trim().toLowerCase();
    return nm && !mainNamesSet.has(nm);
  });
  const rawPch = (dataSource.posPCH && dataSource.posPCH.features) || [];

  const cardsHtml = [];

  // A. Pos Duga Air Utama (Katulampa, Empang, Depok, Kali Bekasi) + Pos PDA lainnya
  if (activePosHidrologiTab === 'all' || activePosHidrologiTab === 'pda') {
    mainStations.forEach((pos) => {
      const statusMeta = hitungStatusTMA(pos.tinggi, pos.ambang);
      const kodeStasiun = pos.kodeStasiun || `AWLR-${(pos.id || 'POS').toUpperCase()}`;
      const debitAir = typeof pos.debit !== 'undefined' ? `${pos.debit} m³/dtk` : '-';
      const isOffline = String(pos.status || '').toLowerCase() === 'offline' || String(pos.statusAlat || '').toLowerCase() === 'offline';

      if (isOffline) {
        cardsHtml.push(`
          <div class="rounded-2xl border-2 border-red-700 bg-red-600 text-white p-4 shadow-lg shadow-red-200/70 flex flex-col justify-between gap-3">
            <div class="flex items-start justify-between gap-2 pb-2.5 border-b border-red-500/70">
              <div class="min-w-0">
                <span class="text-[10px] font-mono font-bold bg-red-800/70 text-red-100 px-2 py-0.5 rounded border border-red-400/40">${escapeHtml(kodeStasiun)}</span>
                <h4 class="text-sm sm:text-base font-black text-white mt-1.5 leading-snug">${escapeHtml(pos.namaPos)}</h4>
                <p class="text-[11px] text-red-100">${escapeHtml(pos.sungai || 'Pos Duga Air (PDA)')}</p>
              </div>
              <span class="text-[10px] font-black px-2.5 py-1 rounded-full bg-red-900/80 text-white border border-red-300/50 uppercase shrink-0">MATI / OFFLINE</span>
            </div>
            <div class="flex items-baseline justify-between gap-2">
              <div>
                <p class="text-[10px] uppercase tracking-wider text-red-100 font-bold">Tinggi Muka Air</p>
                <p class="text-2xl font-black text-white tabular-nums">${escapeHtml(pos.tinggi ?? '-')} <span class="text-xs font-bold">cm</span></p>
              </div>
              <div class="text-right">
                <p class="text-[10px] uppercase tracking-wider text-red-100 font-bold">Estimasi Debit</p>
                <p class="text-sm font-black text-white tabular-nums">${escapeHtml(debitAir)}</p>
              </div>
            </div>
            <div class="pt-2 border-t border-red-500/70 flex items-center justify-between text-[11px] text-red-100">
              <span>Update: <strong class="text-white">${formatTanggalIndo(pos.lastUpdate)}</strong></span>
              <button type="button" onclick="openWebgisMapModal()" class="text-white hover:text-red-100 font-bold underline flex items-center gap-1">
                <i class="ph-bold ph-map-pin"></i>
                <span>Peta</span>
              </button>
            </div>
          </div>
        `);
        return;
      }

      cardsHtml.push(`
        <div class="rounded-2xl border ${statusMeta.border} bg-white p-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-3">
          <div class="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 uppercase">PDA Utama</span>
                <span class="text-[10px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">${escapeHtml(kodeStasiun)}</span>
              </div>
              <h4 class="text-sm sm:text-base font-black text-jabar-navy mt-1.5 leading-snug">${escapeHtml(pos.namaPos)}</h4>
              <p class="text-[11px] text-slate-500">${escapeHtml(pos.sungai || '-')}</p>
            </div>
            <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full ${statusMeta.bg} ${statusMeta.badgeColor} text-[10px] font-black uppercase shrink-0">
              <span class="w-1.5 h-1.5 rounded-full ${statusMeta.indicator}"></span>
              <span>${escapeHtml(pos.status)}</span>
            </div>
          </div>
          <div class="flex items-baseline justify-between gap-2">
            <div>
              <p class="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Tinggi Muka Air</p>
              <p class="text-2xl sm:text-3xl font-black ${statusMeta.textColor} tabular-nums">${escapeHtml(pos.tinggi)} <span class="text-xs font-bold text-slate-500">cm</span></p>
            </div>
            <div class="text-right">
              <p class="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Estimasi Debit</p>
              <p class="text-sm font-black text-jabar-navy tabular-nums">${escapeHtml(debitAir)}</p>
              <p class="text-[10px] text-slate-500 mt-0.5">${escapeHtml(pos.kondisiCuaca || 'Berawan')}</p>
            </div>
          </div>
          <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>Update: <strong class="text-slate-700">${formatTanggalIndo(pos.lastUpdate)}</strong></span>
            <button type="button" onclick="openWebgisMapModal()" class="text-sky-600 hover:text-sky-800 font-bold flex items-center gap-1">
              <i class="ph-bold ph-map-pin"></i>
              <span>Peta</span>
            </button>
          </div>
        </div>
      `);
    });

    rawPda.forEach((f) => {
      cardsHtml.push(buildPosFeatureCardHtml(f, 'PDA'));
    });
  }

  // B. Pos Curah Hujan (PCH)
  if (activePosHidrologiTab === 'all' || activePosHidrologiTab === 'pch') {
    rawPch.forEach((f) => {
      cardsHtml.push(buildPosFeatureCardHtml(f, 'PCH'));
    });
  }

  if (!cardsHtml.length) {
    grid.innerHTML = '<p class="text-xs text-slate-500 col-span-full py-4 text-center">Data pos hidrologi belum tersedia.</p>';
    return;
  }

  grid.innerHTML = cardsHtml.join('');
}

function buildPosFeatureCardHtml(f, jenis) {
  const p = f.properties || {};
  const nama = p.NAMOBJ || 'Pos Hidrologi';
  const sumber = p.Sumber || 'BBWS Ciliwung-Cisadane';
  const kode = p.Kode_Alat || '-';
  const statusAlat = String(p.Status_Alat || p.Status || 'online').toLowerCase();
  const isOffline = statusAlat === 'offline' || statusAlat === 'mati';
  const updateRaw = p.Update_Terakhir && p.Update_Terakhir !== '-' ? formatTanggalIndo(p.Update_Terakhir) : '-';

  let nilaiLabel = 'Status';
  let nilaiText = p.Status || 'Aktif';
  if (jenis === 'PDA') {
    nilaiLabel = 'TMA Terkini';
    if (p.TMA_cm !== undefined && p.TMA_cm !== '-') nilaiText = `${p.TMA_cm} cm`;
    else if (p.TMA_m !== undefined && p.TMA_m !== '-') nilaiText = `${p.TMA_m} m`;
    else nilaiText = '-';
  } else {
    nilaiLabel = 'Curah Hujan';
    nilaiText = p.Curah_Hujan_mm !== undefined ? `${p.Curah_Hujan_mm} mm` : '0 mm';
  }

  if (isOffline) {
    return `
      <div class="rounded-2xl border-2 border-red-700 bg-red-600 text-white p-4 shadow-lg shadow-red-200/70 flex flex-col justify-between gap-2.5">
        <div class="flex items-start justify-between gap-2 pb-2 border-b border-red-500/70">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-red-800/80 text-white border border-red-400/40 uppercase">${escapeHtml(jenis)}</span>
              <span class="text-[10px] font-mono font-bold bg-red-800/60 text-red-100 px-2 py-0.5 rounded border border-red-400/40">${escapeHtml(kode)}</span>
            </div>
            <h4 class="text-xs sm:text-sm font-black text-white mt-1.5 leading-snug">${escapeHtml(nama)}</h4>
          </div>
          <span class="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-red-900/80 text-white border border-red-300/50 uppercase shrink-0">MATI / OFFLINE</span>
        </div>
        <div class="flex items-center justify-between text-xs py-1">
          <span class="text-red-100">${nilaiLabel}: <strong class="text-white text-sm font-black">${escapeHtml(nilaiText)}</strong></span>
          <button type="button" onclick="openWebgisMapModal()" class="text-white hover:text-red-100 font-bold underline flex items-center gap-1 text-[11px]">
            <i class="ph-bold ph-map-pin"></i>
            <span>Peta</span>
          </button>
        </div>
        <div class="pt-2 border-t border-red-500/70 flex items-center justify-between gap-2 text-[10px] text-red-100">
          <span class="truncate" title="${escapeHtml(sumber)}">${escapeHtml(sumber)}</span>
          <span class="shrink-0">Update: <strong class="text-white">${escapeHtml(updateRaw)}</strong></span>
        </div>
      </div>
    `;
  }

  const jenisBadgeCls = jenis === 'PCH'
    ? 'bg-violet-50 text-violet-700 border-violet-200'
    : 'bg-sky-50 text-sky-700 border-sky-200';

  return `
    <div class="rounded-2xl border border-slate-200/90 bg-slate-50/70 hover:bg-white p-4 transition-all hover:shadow-md flex flex-col justify-between gap-2.5">
      <div class="flex items-start justify-between gap-2 pb-2 border-b border-slate-200/60">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-[10px] font-bold px-2 py-0.5 rounded border ${jenisBadgeCls} uppercase">${escapeHtml(jenis)}</span>
            <span class="text-[10px] font-mono font-bold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">${escapeHtml(kode)}</span>
          </div>
          <h4 class="text-xs sm:text-sm font-extrabold text-jabar-navy mt-1.5 leading-snug">${escapeHtml(nama)}</h4>
        </div>
        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200 uppercase shrink-0">${escapeHtml(statusAlat)}</span>
      </div>
      <div class="flex items-center justify-between text-xs py-1">
        <span class="text-slate-500">${nilaiLabel}: <strong class="text-jabar-navy text-sm font-black">${escapeHtml(nilaiText)}</strong></span>
        <button type="button" onclick="openWebgisMapModal()" class="text-sky-600 hover:text-sky-800 font-bold flex items-center gap-1 text-[11px]">
          <i class="ph-bold ph-map-pin"></i>
          <span>Peta</span>
        </button>
      </div>
      <div class="pt-2 border-t border-slate-200/60 flex items-center justify-between gap-2 text-[10px] text-slate-400">
        <span class="truncate" title="${escapeHtml(sumber)}">${escapeHtml(sumber)}</span>
        <span class="shrink-0">Update: <strong class="text-slate-600">${escapeHtml(updateRaw)}</strong></span>
      </div>
    </div>
  `;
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

