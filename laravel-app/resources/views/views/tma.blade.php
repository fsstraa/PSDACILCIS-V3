    <!-- VIEW 2: DATA TMA, PCH, POS PDA, GRAFIK DEBIT & TMA + HALAMAN PETA WEBGIS -->
    <!-- ======================================================================= -->
    <section id="view-tma" class="view-panel bg-slate-50">

      <!-- LAYAR 1: DATA TMA, PCH, POS PDA & GRAFIK (MUNCUL DULUAN) -->
      <div id="tmaDataScreen" class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">

        <!-- Header & Kontrol Data TMA / PCH + Tombol Tampilkan Peta -->
        <div class="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 px-4 sm:px-6 py-4 sm:py-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div class="min-w-0">
            <span class="text-[10px] font-bold text-sky-600 uppercase tracking-widest bg-sky-50 px-2.5 py-1 rounded-full">Telemetri Hidrologi Real-Time</span>
            <h2 class="text-lg sm:text-2xl font-black text-jabar-navy mt-1.5 leading-snug">Data TMA, PCH &amp; Debit Air WS Ciliwung-Cisadane</h2>
            <p class="text-xs sm:text-sm text-slate-500 mt-0.5">Pemantauan Tinggi Muka Air (TMA), Pos Duga Air (PDA), Pos Curah Hujan (PCH), dan estimasi debit sungai.</p>
          </div>

          <div class="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
            <div class="bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 text-[11px] sm:text-xs flex items-center gap-1.5 min-h-[40px]">
              <i class="ph-bold ph-clock-countdown text-amber-500 shrink-0"></i>
              <span class="text-slate-500">Waktu:</span>
              <span id="tmaSyncTime" class="font-bold text-slate-800 tabular-nums">14:00:00 WIB</span>
            </div>
            <div class="bg-emerald-50 border border-emerald-200 text-emerald-700 px-3 py-2 rounded-xl text-[11px] font-bold flex items-center gap-1.5 min-h-[40px]">
              <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
              <span>Auto-Refresh</span>
            </div>
            <button type="button" onclick="refreshTMADataManual()" class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-jabar-navy border border-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all min-h-[40px]" title="Muat Ulang Data TMA Terkini">
              <i class="ph-bold ph-arrows-clockwise text-sm text-sky-600"></i>
              <span>Segarkan Data</span>
            </button>
            <button type="button" onclick="openWebgisMapModal()" class="px-4 py-2 rounded-xl bg-jabar-navy hover:bg-jabar-blue text-white border border-jabar-gold/50 text-xs font-bold shadow-md flex items-center gap-2 transition-all min-h-[40px]">
              <i class="ph-bold ph-map-trifold text-base text-jabar-gold"></i>
              <span>Tampilkan Peta</span>
            </button>
          </div>
        </div>

        <!-- 1. Daftar Terpadu Pos Duga Air (PDA) & Pos Curah Hujan (PCH) Wilayah Jawa Barat -->
        <div class="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-slate-200/80 shadow-sm space-y-4">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 class="text-base sm:text-lg font-black text-jabar-navy">Daftar Pos Duga Air (PDA) &amp; Pos Curah Hujan (PCH) — Wilayah Jawa Barat</h3>
              <p class="text-xs text-slate-500 mt-0.5">Menampilkan seluruh pos hidrologi di dalam batas administrasi Provinsi Jawa Barat (Kab/Kota Bogor, Kota Depok, Kab/Kota Bekasi), tersinkron dengan grafik di bawah. <span class="inline-flex items-center gap-1 font-bold text-red-600"><span class="w-2 h-2 rounded-full bg-red-600 inline-block"></span> Warna merah = Pos Mati / Offline</span></p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <div class="inline-flex flex-wrap rounded-xl bg-slate-100 p-1 border border-slate-200">
                <button type="button" id="btnTabPosAll" onclick="switchPosHidrologiTab('all')" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-jabar-navy text-white shadow-sm transition-all">
                  Semua Pos (PDA &amp; PCH)
                </button>
                <button type="button" id="btnTabPosPda" onclick="switchPosHidrologiTab('pda')" class="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:text-jabar-navy transition-all">
                  Pos Duga Air (PDA)
                </button>
                <button type="button" id="btnTabPosPch" onclick="switchPosHidrologiTab('pch')" class="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:text-jabar-navy transition-all">
                  Pos Curah Hujan (PCH)
                </button>
              </div>
            </div>
          </div>

          <div id="posHidrologiListGrid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"></div>
        </div>

        <!-- 2. Visualisasi Grafik Garis Elevasi TMA & Debit Air Per Jam Semua Pos (Chart.js) -->
        <div id="tmaGrafikSection" class="glass-panel rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-8 border border-slate-200/80 shadow-xl space-y-4 sm:space-y-5 relative overflow-hidden">
          <div class="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-sky-500 via-emerald-500 to-violet-500"></div>
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 id="tmaChartTitle" class="text-base sm:text-lg font-black text-jabar-navy">Grafik Garis Elevasi TMA &amp; Debit Air Per Jam (Semua Pos Jawa Barat)</h3>
              <p class="text-xs text-slate-500 mt-0.5">Garis solid = Elevasi TMA (cm) &bull; Garis putus-putus = Estimasi Debit Air (m³/dtk).</p>
            </div>
            <div class="inline-flex flex-wrap rounded-xl bg-slate-100 p-1 border border-slate-200 self-start lg:self-auto">
              <button type="button" id="btnChartModeBoth" onclick="setTMAChartMode('both')" class="px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-jabar-navy text-white shadow-sm">
                TMA &amp; Debit
              </button>
              <button type="button" id="btnChartModeTma" onclick="setTMAChartMode('tma')" class="px-3 py-1.5 rounded-lg text-xs font-bold transition-all text-slate-600 hover:text-jabar-navy">
                TMA (cm)
              </button>
              <button type="button" id="btnChartModeDebit" onclick="setTMAChartMode('debit')" class="px-3 py-1.5 rounded-lg text-xs font-bold transition-all text-slate-600 hover:text-jabar-navy">
                Debit (m³/dtk)
              </button>
            </div>
          </div>

          <div id="tmaChartLegend" class="flex flex-wrap items-center gap-2"></div>

          <div class="h-64 sm:h-80 lg:h-96 w-full relative">
            <canvas id="tmaChartCanvas"></canvas>
          </div>
        </div>

        <!-- 4. Legend Ambang Batas Siaga Banjir -->
        <div id="tmaSiagaSection" class="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-slate-200/80 shadow-sm space-y-3 sm:space-y-4">
          <h4 class="text-[11px] sm:text-xs font-bold text-slate-700 uppercase tracking-wider">Kriteria Status Siaga Banjir Bendung Katulampa (Batas Elevasi):</h4>
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 text-xs">
            <div class="p-3 rounded-xl sm:rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800">
              <span class="font-black text-sm block">Normal</span>
              <span class="text-[11px] text-emerald-600">&le; 50 cm (Aman)</span>
            </div>
            <div class="p-3 rounded-xl sm:rounded-2xl bg-sky-50 border border-sky-200 text-sky-800">
              <span class="font-black text-sm block">Siaga 4</span>
              <span class="text-[11px] text-sky-600">51 - 80 cm</span>
            </div>
            <div class="p-3 rounded-xl sm:rounded-2xl bg-amber-50 border border-amber-200 text-amber-800">
              <span class="font-black text-sm block">Siaga 3</span>
              <span class="text-[11px] text-amber-600">81 - 150 cm</span>
            </div>
            <div class="p-3 rounded-xl sm:rounded-2xl bg-rose-50 border border-rose-200 text-rose-800">
              <span class="font-black text-sm block">Siaga 2 / 1</span>
              <span class="text-[11px] text-rose-600">&gt; 150 cm (Bahaya)</span>
            </div>
          </div>
        </div>
      </div>

      <!-- LAYAR 2: HALAMAN PETA WEBGIS (UKURAN SAMA DENGAN LAYAR DATA TMA: max-w-7xl) -->
      <div id="tmaMapScreen" class="hidden max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-4 sm:space-y-5">
        <div class="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 px-4 sm:px-6 py-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="min-w-0">
            <span class="text-[10px] font-bold text-sky-600 uppercase tracking-widest bg-sky-50 px-2.5 py-1 rounded-full">Peta Hidrologi Interaktif</span>
            <h2 class="text-lg sm:text-2xl font-black text-jabar-navy mt-1 leading-snug">Peta WebGIS Sumber Daya Air WS Ciliwung-Cisadane</h2>
            <p class="text-xs text-slate-500 mt-0.5">Sebaran Pos Duga Air (PDA), Pos Curah Hujan (PCH), jaringan irigasi, situ, dan batas wilayah.</p>
          </div>
          <button type="button" onclick="closeWebgisMapModal()" class="px-4 py-2.5 rounded-xl bg-jabar-navy hover:bg-jabar-blue text-white border border-jabar-gold/50 text-xs font-bold shadow-md flex items-center gap-2 transition-all self-start sm:self-auto shrink-0">
            <i class="ph-bold ph-arrow-left text-sm text-jabar-gold"></i>
            <span>Kembali ke Data TMA</span>
          </button>
        </div>

        <div class="w-full h-[calc(100dvh-15rem)] min-h-[520px] sm:min-h-[600px] lg:min-h-[650px] bg-slate-100 rounded-2xl sm:rounded-3xl overflow-hidden border border-slate-200 shadow-md relative">
          <iframe
            id="webgisTmaFrame"
            data-src="webgis/index.html?embed=1&v=20261229-batas-big-13"
            class="w-full h-full border-0 block"
            title="WebGIS Sumber Daya Air UPTD PSDA WS Ciliwung-Cisadane"
            allowfullscreen>
          </iframe>
        </div>
      </div>

    </section>

    <!-- ======================================================================= -->
