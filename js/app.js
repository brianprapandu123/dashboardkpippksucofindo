// =========================================================
// KONFIGURASI KONEKSI KE GOOGLE APPS SCRIPT WEB APP
// Tempelkan URL Web App (/exec) dari Google Apps Script di bawah ini:
// =========================================================
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxV3OgB_rP54c9LL5Xu8funDvpkLigQYOzBfM-_cxbwhgMDI_dFE8kEyJYRcDSNUKra/exec";
const API_SECRET_TOKEN = "PPK-2026-SECURE-TOKEN"; // Harus sama persis dengan di Code.gs

let activeKpiList = [...kpiData];
let activeGroupSummary = [...groupSummary];
let barChartInstance = null;
let doughnutChartInstance = null;

// =========================================================
// 1. TOGGLE DARK MODE ('Deep Ocean') & LIGHT MODE ('Sky Blue & Navy')
// =========================================================
function updateThemeUI() {
  const isDark = document.documentElement.classList.contains('dark');
  document.getElementById('sunIcon').classList.toggle('hidden', !isDark);
  document.getElementById('moonIcon').classList.toggle('hidden', isDark);
  document.getElementById('themeLabel').textContent = isDark ? 'Sky Blue' : 'Deep Ocean';
}

function toggleTheme() {
  const htmlEl = document.documentElement;
  htmlEl.classList.toggle('dark');
  localStorage.setItem('ppk-theme', htmlEl.classList.contains('dark') ? 'dark' : 'light');
  updateThemeUI();
  renderCharts();
}

if (localStorage.getItem('ppk-theme') === 'dark') {
  document.documentElement.classList.add('dark');
}
updateThemeUI();

// =========================================================
// 2. RESPONSIVE HAMBURGER SIDEBAR & AUTO-COLLAPSE KLIK LUAR
// =========================================================
function syncHamburgerVisibility() {
  const sidebar = document.getElementById('sidebar');
  const hamburgerBtn = document.getElementById('hamburgerBtn');
  if (!sidebar || !hamburgerBtn) return;

  if (window.innerWidth >= 1024) {
    const isCollapsed = sidebar.dataset.collapsed === 'true';
    // Hilang saat sidebar diperkecil (collapsed), tetap ada saat diperbesar (expanded)
    hamburgerBtn.classList.toggle('hidden', isCollapsed);
  } else {
    const isMobileClosed = sidebar.classList.contains('-translate-x-full');
    hamburgerBtn.classList.toggle('hidden', isMobileClosed);
  }
}

function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  if (!sidebar) return;

  if (window.innerWidth >= 1024) {
    const isCollapsed = sidebar.dataset.collapsed === 'true';
    setSidebarCollapsed(!isCollapsed);
  } else {
    sidebar.classList.toggle('-translate-x-full');
    if (overlay) overlay.classList.toggle('hidden');
    syncHamburgerVisibility();
  }
}

function closeSidebarOnMobile() {
  if (window.innerWidth < 1024) {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    if (sidebar && !sidebar.classList.contains('-translate-x-full')) {
      sidebar.classList.add('-translate-x-full');
    }
    if (overlay) overlay.classList.add('hidden');
    syncHamburgerVisibility();
  }
}

function applySidebarCollapseUI(isCollapsed) {
  const sidebar = document.getElementById('sidebar');
  if (!sidebar) return;

  const icon = document.getElementById('collapseIcon');
  const labels = sidebar.querySelectorAll('.sidebar-label');

  sidebar.dataset.collapsed = isCollapsed ? 'true' : 'false';
  sidebar.style.width = window.innerWidth >= 1024 ? (isCollapsed ? '5rem' : '16rem') : '';
  labels.forEach(el => el.classList.toggle('lg:hidden', isCollapsed));

  if (icon) {
    icon.classList.toggle('rotate-180', isCollapsed);
  }

  syncHamburgerVisibility();

  setTimeout(() => {
    if (barChartInstance) barChartInstance.resize();
    if (doughnutChartInstance) doughnutChartInstance.resize();
  }, 320);
}

function setSidebarCollapsed(isCollapsed) {
  const sidebar = document.getElementById('sidebar');
  if (!sidebar) return;
  const current = sidebar.dataset.collapsed === 'true';

  localStorage.setItem('ppk-sidebar-collapsed', isCollapsed ? '1' : '0');
  if (current !== isCollapsed) {
    applySidebarCollapseUI(isCollapsed);
  } else {
    syncHamburgerVisibility();
  }
}

function handleSidebarClick(event) {
  if (window.innerWidth < 1024) return;
  if (event.target.closest('button')) return;

  const sidebar = document.getElementById('sidebar');
  if (sidebar && sidebar.dataset.collapsed === 'true') {
    setSidebarCollapsed(false);
  }
}

// Otomatis mengecilkan sidebar saat klik di luar sidebar & tombol hamburger
document.addEventListener('click', function (event) {
  const sidebar = document.getElementById('sidebar');
  const hamburgerBtn = document.getElementById('hamburgerBtn');
  if (!sidebar) return;

  const clickedInsideSidebar = sidebar.contains(event.target);
  const clickedHamburger = hamburgerBtn && hamburgerBtn.contains(event.target);

  if (!clickedInsideSidebar && !clickedHamburger) {
    if (window.innerWidth >= 1024) {
      setSidebarCollapsed(true);
    } else {
      closeSidebarOnMobile();
    }
  }
});

window.addEventListener('resize', function () {
  const sidebar = document.getElementById('sidebar');
  if (!sidebar) return;
  const isCollapsed = sidebar.dataset.collapsed === 'true';
  sidebar.style.width = window.innerWidth >= 1024 ? (isCollapsed ? '5rem' : '16rem') : '';
  syncHamburgerVisibility();
});

document.addEventListener('DOMContentLoaded', function () {
  const sidebar = document.getElementById('sidebar');
  const isCollapsed = localStorage.getItem('ppk-sidebar-collapsed') === '1';
  if (sidebar) {
    applySidebarCollapseUI(isCollapsed);
  } else {
    syncHamburgerVisibility();
  }
});

// =========================================================
// 3. HELPER & UPDATE KARTU RINGKASAN EKSEKUTIF
// =========================================================
function parsePercent(val) {
  if (!val) return 0;
  const num = parseFloat(String(val).replace('%', '').replace(',', '.').trim());
  return isNaN(num) ? 0 : num;
}

const PREDIKAT_STANDARDS = [
  {
    kode: 'P1',
    judul: 'Sangat Memuaskan',
    uraian: 'Rata-rata pencapaian KPI sangat luar biasa, jauh melebihi target kinerja yang sudah ditetapkan.',
    pencapaian: 'Lebih besar dari 106% sampai dengan 110% (>106%–110%)',
    rentangSingkat: '> 106%'
  },
  {
    kode: 'P2',
    judul: 'Memuaskan',
    uraian: 'Rata-rata pencapaian KPI melebihi rata-rata target kinerja yang sudah ditetapkan.',
    pencapaian: 'Lebih besar dari 101% sampai dengan 106% (>101%–106%)',
    rentangSingkat: '> 101% – 106%'
  },
  {
    kode: 'P3',
    judul: 'Sesuai Target',
    uraian: 'Rata-rata pencapaian KPI memenuhi target kinerja yang sudah ditetapkan.',
    pencapaian: 'Lebih besar dari 95% sampai dengan 101% (>95%–101%)',
    rentangSingkat: '> 95% – 101%'
  },
  {
    kode: 'P4',
    judul: 'Dibawah Target',
    uraian: 'Rata-rata pencapaian KPI memenuhi target kinerja yang sudah ditetapkan.',
    pencapaian: 'Lebih besar dari 80% sampai dengan 95% (>80%–95%)',
    rentangSingkat: '> 80% – 95%'
  },
  {
    kode: 'P5',
    judul: 'Gagal',
    uraian: 'Rata-rata pencapaian KPI sangat jauh dari target kinerja yang sudah ditetapkan.',
    pencapaian: 'Lebih kecil atau sama dengan 80% (≤80%)',
    rentangSingkat: '≤ 80%'
  }
];

let currentActivePredikat = 'P5';

function updateSummaryCards() {
  const totalRealBobot = activeGroupSummary.reduce((acc, g) => acc + g.realisasi, 0);
  const optimalCount = activeKpiList.filter(k => k.status === 'OPTIMAL').length;
  const warningCount = activeKpiList.length - optimalCount;

  let predikat = 'P5';
  if (totalRealBobot > 106) predikat = 'P1';
  else if (totalRealBobot > 101) predikat = 'P2';
  else if (totalRealBobot > 95) predikat = 'P3';
  else if (totalRealBobot > 80) predikat = 'P4';

  currentActivePredikat = predikat;
  const infoPredikat = PREDIKAT_STANDARDS.find(p => p.kode === predikat) || PREDIKAT_STANDARDS[4];

  document.getElementById('cardTotalBobot').textContent = `${totalRealBobot.toFixed(1).replace('.', ',')}%`;
  document.getElementById('cardTotalBar').style.width = `${Math.min(100, totalRealBobot)}%`;
  document.getElementById('cardPredikat').textContent = predikat;
  document.getElementById('cardPredikatDesc').textContent = `${infoPredikat.judul} (${infoPredikat.rentangSingkat})`;
  document.getElementById('cardOptimalCount').textContent = optimalCount;
  document.getElementById('cardTotalKpiLabel').textContent = `dari ${activeKpiList.length} KPI`;
  document.getElementById('cardWarningCount').textContent = warningCount;
}

// =========================================================
// 4. RENDER GRAFIK CHART.JS (GROUPED BAR & DOUGHNUT)
// =========================================================
function renderCharts() {
  const isDark = document.documentElement.classList.contains('dark');
  const textColor = isDark ? '#CBD5E1' : '#334155';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(15, 23, 42, 0.08)';
  const accentColor = isDark ? '#38BDF8' : '#3B82F6';
  const targetColor = isDark ? '#475569' : '#CBD5E1';
  const urgentColor = isDark ? '#FB923C' : '#F97316';

  // --- A. Grouped Bar Chart (Bobot Target vs Realisasi Kelompok A-E) ---
  const barCtx = document.getElementById('groupBarChart').getContext('2d');
  if (barChartInstance) barChartInstance.destroy();

  barChartInstance = new Chart(barCtx, {
    type: 'bar',
    data: {
      labels: activeGroupSummary.map(g => g.name),
      datasets: [
        {
          label: 'Bobot Target (%)',
          data: activeGroupSummary.map(g => g.bobot),
          backgroundColor: targetColor,
          borderRadius: 6,
          barPercentage: 0.75
        },
        {
          label: 'Realisasi Bobot (%)',
          data: activeGroupSummary.map(g => g.realisasi),
          backgroundColor: accentColor,
          borderRadius: 6,
          barPercentage: 0.75
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: textColor, font: { family: 'Inter', size: 12 } } }
      },
      scales: {
        x: { ticks: { color: textColor, font: { family: 'Inter', size: 11 } }, grid: { display: false } },
        y: {
          beginAtZero: true,
          ticks: { color: textColor, callback: val => val + '%', font: { family: 'Inter', size: 11 } },
          grid: { color: gridColor }
        }
      }
    }
  });

// --- B. Doughnut Chart (Distribusi Capaian 20 KPI) ---
  let optimal = 0, nearTarget = 0, lowOrPending = 0;
  activeKpiList.forEach(item => {
    if (item.realKpi === '-') {
      lowOrPending++;
    } else {
      const val = parsePercent(item.realKpi);
      if (val >= 100) optimal++;
      else if (val >= 80) nearTarget++;
      else lowOrPending++;
    }
  });

  const doughnutValues = [optimal, nearTarget, lowOrPending];
  const doughnutColors = ['#10B981', accentColor, urgentColor];

  const doughnutCalloutPlugin = {
    id: 'doughnutCalloutLabels',
    afterDatasetsDraw(chart) {
      if (chart.animating) return;
      const dataset = chart.data.datasets[0];
      const meta = chart.getDatasetMeta(0);
      if (!dataset || !meta || !meta.data) return;

      // Hitung total hanya dari irisan yang sedang aktif/terlihat
      let visibleTotal = 0;
      for (let i = 0; i < dataset.data.length; i++) {
        if (chart.getDataVisibility(i)) {
          visibleTotal += Number(dataset.data[i] || 0);
        }
      }
      if (visibleTotal <= 0) return;

      const ctx = chart.ctx;
      const { chartArea } = chart;
      ctx.save();

      for (let i = 0; i < meta.data.length; i++) {
        // Lewati jika item sedang disembunyikan lewat klik legenda
        if (!chart.getDataVisibility(i)) continue;

        const arc = meta.data[i];
        const value = Number(dataset.data[i] || 0);
        if (value <= 0) continue;

        const pct = Math.round((value / visibleTotal) * 100);
        const angle = (arc.startAngle + arc.endAngle) / 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        const outerR = arc.outerRadius;
        const startX = arc.x + cos * (outerR + 3);
        const startY = arc.y + sin * (outerR + 3);
        const elbowX = arc.x + cos * (outerR + 13);
        const elbowY = arc.y + sin * (outerR + 13);

        const isRight = cos >= 0;
        const horizontalLen = 12;
        let endX = elbowX + (isRight ? horizontalLen : -horizontalLen);
        let endY = elbowY;

        const labelText = `${value} (${pct}%)`;
        ctx.font = '700 10.5px Inter, sans-serif';
        const textWidth = ctx.measureText(labelText).width;
        const padX = 6;
        const pillW = textWidth + padX * 2;
        const pillH = 19;

        // Batasi posisi horizontal agar tidak keluar tepi kiri/kanan
        if (isRight) {
          if (endX + pillW + 4 > chartArea.right) {
            endX = Math.max(elbowX + 4, chartArea.right - pillW - 4);
          }
        } else {
          if (endX - pillW - 4 < chartArea.left) {
            endX = Math.min(elbowX - 4, chartArea.left + pillW + 4);
          }
        }

        // Batasi posisi vertikal agar tidak terpotong di atas atau menabrak legenda di bawah
        const minY = pillH / 2 + 4;
        const maxY = chartArea.bottom - pillH / 2 - 4;
        endY = Math.max(minY, Math.min(maxY, endY));

        const sliceColor = doughnutColors[i] || textColor;
        const pillBg = isDark ? '#0F172A' : '#FFFFFF';

        // Garis panah
        ctx.strokeStyle = sliceColor;
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(elbowX, elbowY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        // Ujung panah kecil di tepi irisan donat
        const headLen = 4.5;
        const headAngle = Math.atan2(startY - elbowY, startX - elbowX);
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(
          startX - headLen * Math.cos(headAngle - Math.PI / 6),
          startY - headLen * Math.sin(headAngle - Math.PI / 6)
        );
        ctx.moveTo(startX, startY);
        ctx.lineTo(
          startX - headLen * Math.cos(headAngle + Math.PI / 6),
          startY - headLen * Math.sin(headAngle + Math.PI / 6)
        );
        ctx.stroke();

        // Kapsul badge label
        const boxX = isRight ? endX + 4 : endX - pillW - 4;
        const boxY = endY - pillH / 2;

        ctx.fillStyle = pillBg;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, pillW, pillH, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isDark ? '#F8FAFC' : '#0F172A';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelText, boxX + pillW / 2, boxY + pillH / 2 + 0.5);
      }

      ctx.restore();
    }
  };

  const doughnutCtx = document.getElementById('statusDoughnutChart').getContext('2d');
  if (doughnutChartInstance) doughnutChartInstance.destroy();

  doughnutChartInstance = new Chart(doughnutCtx, {
    type: 'doughnut',
    data: {
      labels: ['Optimal (>=100%)', 'Mendekati (80-99%)', 'Perlu Atensi (<80% / Pending)'],
      datasets: [{
        data: doughnutValues,
        backgroundColor: doughnutColors,
        borderWidth: 2,
        borderColor: isDark ? '#1E293B' : '#FFFFFF',
        hoverOffset: 4
      }]
    },
    plugins: [doughnutCalloutPlugin],
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 350 },
      cutout: '58%',
      layout: {
        padding: { top: 28, bottom: 18, left: 32, right: 32 }
      },
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: textColor, padding: 12, boxWidth: 14, font: { family: 'Inter', size: 11 } }
        }
      }
    }
  });
}

// =========================================================
// 5. RENDER TABEL & FILTER INTERAKTIF
// =========================================================
function getScoreBadgeClass(realKpi) {
  if (realKpi === '-') return 'bg-orange-100 text-lightUrgent dark:bg-orange-950/70 dark:text-darkUrgent';
  const val = parsePercent(realKpi);
  if (val >= 100) return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300';
  if (val >= 80) return 'bg-sky-100 text-blue-700 dark:bg-sky-950/70 dark:text-sky-300';
  return 'bg-orange-100 text-lightUrgent dark:bg-orange-950/70 dark:text-darkUrgent';
}

function getCapaianInfo(realKpi) {
  const isTarget = realKpi && realKpi !== '-' && parsePercent(realKpi) >= 100;
  return {
    label: isTarget ? 'Target' : 'Tidak Target',
    badgeClass: isTarget
      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
      : 'bg-orange-100 text-lightUrgent dark:bg-orange-950/70 dark:text-darkUrgent'
  };
}

function renderTable(rows) {
  const tbody = document.getElementById('kpiTableBody');
  document.getElementById('resultCount').textContent = `Menampilkan ${rows.length} dari ${activeKpiList.length} KPI`;

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="py-10 text-center text-slate-500">Tidak ada indikator KPI yang cocok.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map(item => {
    const capaian = getCapaianInfo(item.realKpi);
    return `
    <tr onclick="openModal(${item.no})" class="hover:bg-blue-50/50 dark:hover:bg-slate-800/60 transition cursor-pointer">
      <td class="py-3.5 px-4 font-bold text-slate-500 dark:text-slate-400">${item.no}</td>
      <td class="py-3.5 px-4">
        <span class="inline-block text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 mb-1">
          Kelompok ${item.group}
        </span>
        <p class="font-semibold text-slate-900 dark:text-white leading-snug">${item.kpi}</p>
      </td>
      <td class="py-3.5 px-4 text-slate-600 dark:text-slate-300">${item.uic}</td>
      <td class="py-3.5 px-4 text-slate-600 dark:text-slate-300">${item.target}</td>
      <td class="py-3.5 px-4 whitespace-nowrap">
        <span class="inline-block whitespace-nowrap px-2.5 py-0.5 rounded-md text-[11px] font-semibold ${capaian.badgeClass}">
          ${capaian.label}
        </span>
      </td>
      <td class="py-3.5 px-4 text-right font-semibold text-slate-700 dark:text-slate-200">${item.bobot}</td>
      <td class="py-3.5 px-4 text-right">
        <span class="px-2.5 py-1 rounded-full text-[11px] font-bold ${getScoreBadgeClass(item.realKpi)}">${item.realKpi}</span>
      </td>
      <td class="py-3.5 px-4 text-right font-bold text-slate-900 dark:text-white">${item.realBobot}</td>
      <td class="py-3.5 px-4 text-center">
        <button onclick="event.stopPropagation(); openModal(${item.no})" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-lightAccent dark:text-darkAccent hover:bg-blue-50 dark:hover:bg-slate-800 transition cursor-pointer">
          Detail
        </button>
      </td>
    </tr>
  `;
  }).join('');
}

function applyFilters() {
  const keyword = document.getElementById('searchInput').value.toLowerCase().trim();
  const section = document.getElementById('sectionFilter').value;
  const status = document.getElementById('statusFilter').value;

  const filtered = activeKpiList.filter(item => {
    const matchKeyword = item.kpi.toLowerCase().includes(keyword) || item.uic.toLowerCase().includes(keyword);
    const matchSection = section === 'ALL' || item.group === section;
    const matchStatus = status === 'ALL' || item.status === status;
    return matchKeyword && matchSection && matchStatus;
  });

  renderTable(filtered);
}

function filterUrgentOnly() {
  document.getElementById('statusFilter').value = 'WARNING';
  document.getElementById('sectionFilter').value = 'ALL';
  document.getElementById('searchInput').value = '';
  applyFilters();
  document.getElementById('tabel-kpi').scrollIntoView({ behavior: 'smooth' });
}

function resetFilters() {
  document.getElementById('searchInput').value = '';
  document.getElementById('sectionFilter').value = 'ALL';
  document.getElementById('statusFilter').value = 'ALL';
  renderTable(activeKpiList);
}

// =========================================================
// 6. MODAL DETAIL KPI & EVIDENCE
// =========================================================
function openModal(no) {
  const item = activeKpiList.find(k => k.no === no);
  if (!item) return;

  document.getElementById('modalSection').textContent = item.section;
  document.getElementById('modalTitle').textContent = `#${item.no} — ${item.kpi}`;
  document.getElementById('modalUic').textContent = item.uic;
  document.getElementById('modalTarget').textContent = `${item.target} (${item.polaritas})`;
  document.getElementById('modalRealTarget').textContent = item.realTarget;
  document.getElementById('modalScore').textContent = `${item.realKpi} (Bobot: ${item.realBobot} dari ${item.bobot})`;
  document.getElementById('modalNote').textContent = item.note;

  const modal = document.getElementById('detailModal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeModal() {
  const modal = document.getElementById('detailModal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function openPredikatModal() {
  const tbody = document.getElementById('predikatTableBody');
  const modal = document.getElementById('predikatModal');
  if (!tbody || !modal) return;

  tbody.innerHTML = PREDIKAT_STANDARDS.map(item => {
    const isActive = item.kode === currentActivePredikat;
    return `
      <tr class="${isActive ? 'bg-blue-50/90 dark:bg-sky-950/50' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'} transition">
        <td class="py-3.5 px-4 text-center align-top">
          <span class="inline-flex items-center justify-center px-2.5 py-1 rounded-lg text-xs font-extrabold ${
            isActive
              ? 'bg-blue-600 text-white dark:bg-sky-500 dark:text-slate-950'
              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
          }">
            ${item.kode}
          </span>
          ${isActive ? '<span class="block mt-1 text-[10px] font-bold text-blue-600 dark:text-sky-400">Saat Ini</span>' : ''}
        </td>
        <td class="py-3.5 px-4 align-top">
          <p class="font-bold text-slate-900 dark:text-white">${item.judul}</p>
          <p class="mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">${item.uraian}</p>
        </td>
        <td class="py-3.5 px-4 text-center align-top text-xs font-medium text-slate-700 dark:text-slate-200">
          ${item.pencapaian}
        </td>
      </tr>
    `;
  }).join('');

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closePredikatModal() {
  const modal = document.getElementById('predikatModal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

// =========================================================
// 7. INISIALISASI & SINKRONISASI REAL-TIME VIA APPS SCRIPT
// =========================================================
async function initDashboard(isManualSync = false) {
  const badge = document.getElementById('dataSourceBadge');

  if (!APPS_SCRIPT_URL || APPS_SCRIPT_URL.includes("TEMPEL_WEB_APP_URL")) {
    activeKpiList = [...kpiData];
    activeGroupSummary = [...groupSummary];
    badge.textContent = 'Mode Lokal (js/data.js) • Tempel URL Apps Script di js/app.js';
    updateSummaryCards();
    renderCharts();
    renderTable(activeKpiList);
    return;
  }

  badge.textContent = 'Menarik data real-time dari Spreadsheet...';

  try {
    const endpoint = `${APPS_SCRIPT_URL}?token=${encodeURIComponent(API_SECRET_TOKEN)}`;
    const response = await fetch(endpoint, { method: 'GET' });
    const result = await response.json();

    if (result.status === 'success' && Array.isArray(result.kpis) && result.kpis.length > 0) {
      activeKpiList = result.kpis;
      activeGroupSummary = result.groups;

      const waktuSync = new Date(result.updatedAt).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit'
      });
      badge.textContent = `Live Apps Script • ${activeKpiList.length} KPI (Sync ${waktuSync})`;

      updateSummaryCards();
      renderCharts();
      applyFilters();

      if (isManualSync) {
        alert(`Data berhasil disinkronkan! (${activeKpiList.length} KPI termuat)`);
      }
    } else {
      throw new Error(result.message || 'Format respons API tidak sesuai');
    }
  } catch (error) {
    console.error('Apps Script Sync Error:', error);
    badge.textContent = 'Gagal terhubung ke API, menampilkan data lokal';
    updateSummaryCards();
    renderCharts();
    renderTable(activeKpiList);
    if (isManualSync) {
      alert('Gagal sinkronisasi: ' + error.message);
    }
  }
}

initDashboard();