const state = {
  theme: localStorage.getItem('sas_theme') || 'dark',
  tab: 'products',
  dataset: 'all',
  // Product Analytics state (Tab 1 - VietAdSpy style)
  paChannel: 'all', // all | RETAILER | BRAND
  paCategory: 'all',
  paOpp: 'all',
  paSort: 'ads',
  paData: null,
  paAffData: null,
  paDirectData: null,
  selectedProductName: null,
  // Radar state (Tab 2)
  spotTab: 'BRAND',
  selectedSpotId: null,
  // Explorer state (Tab 3)
  fSellerType: 'all',
  fLinkType: 'all',
  fCategory: 'all',
  fSubproduct: 'all',
  fMinDays: 0,
  uniquePage: true,
  fSort: 'days',
  q: '',
  page: 1,
  viewMode: 'cards',
  selectedAd: null,
  // Pages tab (Tab 4)
  pgSellerType: 'all',
  pgLinkType: 'all',
  pgMinAds: 1,
  pgSort: 'ads',
  pgPage: 1,
};

let RAW_META = null;
let ALL_ADS = [];
let ALL_PAGES = [];

document.documentElement.setAttribute('data-theme', state.theme);
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtNum = v => Number(v || 0).toLocaleString('vi-VN');
const isAff = a => String(a.lt || '').includes('s.shopee.vn') || String(a.lt || '').includes('Shortlink');
const isBrand = a => a.st === 'BRAND';
const sellerLabel = st => st === 'BRAND' ? '🏢 Thương hiệu' : '🛒 Nhà bán lẻ';
const sellerBadgeClass = st => st === 'BRAND' ? 'b-ws' : 'b-rt';

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 3000);
}

function updateThemeBtn() {
  $('themeToggle').textContent = state.theme === 'dark' ? '☀️' : '🌙';
}
updateThemeBtn();
$('themeToggle').onclick = () => {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('sas_theme', state.theme);
  document.documentElement.setAttribute('data-theme', state.theme);
  updateThemeBtn();
  if (state.paData) renderOppMatrix(state.paData);
};

function isMobileView() {
  return window.innerWidth <= 860;
}

function closeMobileDrawer() {
  $('appSidebar')?.classList.remove('open');
  if (!document.querySelector('.mobile-sheet-open')) {
    $('sidebarBackdrop')?.classList.remove('show');
  }
}

function closeMobileSheets() {
  document.querySelectorAll('.inspector-drawer.mobile-sheet-open').forEach(el => {
    el.classList.remove('mobile-sheet-open');
    el.querySelector('.sheet-close-bar')?.remove();
  });
  if (!$('appSidebar')?.classList.contains('open')) {
    $('sidebarBackdrop')?.classList.remove('show');
  }
}

function openMobileInspectorSheet(drawerEl, title) {
  if (!isMobileView() || !drawerEl) return;
  closeMobileSheets();
  drawerEl.classList.add('mobile-sheet-open');
  $('sidebarBackdrop')?.classList.add('show');
  if (!drawerEl.querySelector('.sheet-close-bar')) {
    const bar = document.createElement('div');
    bar.className = 'sheet-close-bar';
    bar.innerHTML = `<strong style="font-size:13.5px">${esc(title)}</strong><button type="button" class="btn btn-sm btn-ghost">✕ Đóng</button>`;
    bar.querySelector('button').onclick = closeMobileSheets;
    drawerEl.prepend(bar);
  }
  drawerEl.scrollTop = 0;
}

$('mobileMenuBtn')?.addEventListener('click', () => {
  closeMobileSheets();
  $('appSidebar')?.classList.add('open');
  $('sidebarBackdrop')?.classList.add('show');
});
$('sidebarCloseBtn')?.addEventListener('click', closeMobileDrawer);
$('sidebarBackdrop')?.addEventListener('click', () => {
  closeMobileSheets();
  closeMobileDrawer();
});

function updateExportBtnText(tab) {
  if (window.innerWidth <= 540) {
    $('exportExcelBtn').textContent = '📥 Xuất CSV';
  } else {
    $('exportExcelBtn').textContent = tab === 'products' ? '📥 Xuất Excel Phân Tích SP' : '📥 Xuất Excel Ads (.csv)';
  }
}
window.addEventListener('resize', () => {
  updateExportBtnText(state.tab);
  if (!isMobileView()) {
    closeMobileDrawer();
    closeMobileSheets();
  }
});

function switchTab(tab) {
  closeMobileSheets();
  closeMobileDrawer();
  state.tab = tab;
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.mnav-btn').forEach(b => b.classList.toggle('active', b.dataset.mtab === tab));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `tab-${tab}`));
  updateExportBtnText(tab);
  if (isMobileView()) window.scrollTo({ top: 0, behavior: 'instant' });
}
document.querySelectorAll('.nav-btn').forEach(b => {
  b.onclick = () => switchTab(b.dataset.tab);
});
document.querySelectorAll('.mnav-btn').forEach(b => {
  b.onclick = () => switchTab(b.dataset.mtab);
});

function libAdUrl(id) {
  return `https://www.facebook.com/ads/library/?id=${encodeURIComponent(id)}`;
}

function libPageUrl(pid, fallbackAdId) {
  if (/^\d+$/.test(String(pid))) {
    return `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=VN&view_all_page_id=${pid}&search_type=page`;
  }
  return libAdUrl(fallbackAdId);
}

function linkBadgeClass(lt) {
  if (String(lt).includes('s.shopee.vn')) return 'b-ws';
  if (String(lt).includes('Shortlink')) return 'b-short';
  return 'b-rt';
}

function oppBadgeClass(type) {
  if (type === 'hot_crowded') return 'b-opp-hot';
  if (type === 'blue_ocean') return 'b-opp-blue';
  if (type === 'emerging_new') return 'b-opp-new';
  return 'b-opp-steady';
}

function getScopeAds() {
  if (state.dataset === 'all') return ALL_ADS;
  return ALL_ADS.filter(a => a.lt === state.dataset);
}

function matchSearch(a, q) {
  if (!q) return true;
  const hay = `${a.pn} ${a.pid} ${a.cat} ${a.sub} ${a.sl} ${a.t} ${a.b} ${a.id}`.toLowerCase();
  return hay.includes(q);
}

/* ============================================================================
   TAB 1: PHÂN TÍCH CƠ HỘI SẢN PHẨM (CHUẨN VIETADSPY)
   ============================================================================ */
function median(arr) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function computeProductAnalytics(channel) {
  const scope = getScopeAds();
  const q = state.q.trim().toLowerCase();
  const pool = scope.filter(a => {
    if (channel === 'RETAILER' && isBrand(a)) return false;
    if (channel === 'BRAND' && !isBrand(a)) return false;
    if (q && !matchSearch(a, q)) return false;
    return true;
  });

  const catCounts = {};
  for (const a of pool) {
    catCounts[a.cat] = (catCounts[a.cat] || 0) + 1;
  }
  const categories = Object.entries(catCounts)
    .map(([name, adsCount]) => ({ name, adsCount }))
    .sort((a, b) => b.adsCount - a.adsCount);

  const byProd = new Map();
  const globalPageSet = new Set();
  for (const a of pool) {
    if (state.paCategory !== 'all' && a.cat !== state.paCategory) continue;
    const pname = a.sub || 'Sản Phẩm Tiện Ích Khác';
    const pid = a.pid || a.pn || a.id;
    globalPageSet.add(pid);

    let rec = byProd.get(pname);
    if (!rec) {
      rec = {
        name: pname,
        category: a.cat,
        ads: [],
        pagesMap: new Map(),
        newAds30d: 0,
        winCount: 0,
        sumDays: 0,
        sumVariants: 0,
        affCount: 0,
        directCount: 0,
        brandCount: 0,
        retCount: 0,
        catFreq: {},
      };
      byProd.set(pname, rec);
    }
    rec.ads.push(a);
    rec.sumDays += a.d;
    rec.sumVariants += a.v;
    if (a.d <= 30) rec.newAds30d++;
    if (a.d >= 60) rec.winCount++;
    if (isAff(a)) rec.affCount++; else rec.directCount++;
    if (isBrand(a)) rec.brandCount++; else rec.retCount++;
    rec.catFreq[a.cat] = (rec.catFreq[a.cat] || 0) + 1;

    let pg = rec.pagesMap.get(pid);
    if (!pg) {
      pg = { pid: a.pid, pn: a.pn || pid, st: a.st || 'RETAILER', sc: a.sc || 1, adsCount: 0, maxDays: 0, totalVars: 0, sampleAdId: a.id, sampleLink: a.sl };
      rec.pagesMap.set(pid, pg);
    }
    pg.adsCount++;
    pg.totalVars += a.v;
    if (a.d > pg.maxDays) pg.maxDays = a.d;
  }

  const rawProds = [];
  for (const r of byProd.values()) {
    const adsCount = r.ads.length;
    const pagesCount = r.pagesMap.size;
    const adsPerPage = Math.round((adsCount / Math.max(1, pagesCount)) * 10) / 10;
    const winRate = Math.round((r.winCount / Math.max(1, adsCount)) * 100);
    const newPct = Math.round((r.newAds30d / Math.max(1, adsCount)) * 100);
    const avgDays = Math.round(r.sumDays / Math.max(1, adsCount));
    const avgVariants = Math.round((r.sumVariants / Math.max(1, adsCount)) * 10) / 10;
    const mainCat = Object.entries(r.catFreq).sort((a, b) => b[1] - a[1])[0]?.[0] || r.category;
    const topPages = [...r.pagesMap.values()].sort((a, b) => b.adsCount - a.adsCount || b.maxDays - a.maxDays).slice(0, 8);
    const sampleAds = [...r.ads].sort((a, b) => b.ws - a.ws || b.d - a.d).slice(0, 5);
    rawProds.push({
      name: r.name,
      category: mainCat,
      adsCount,
      pagesCount,
      adsPerPage,
      newAds30d: r.newAds30d,
      newPct,
      winCount: r.winCount,
      winRate,
      avgDays,
      avgVariants,
      affCount: r.affCount,
      directCount: r.directCount,
      brandCount: r.brandCount,
      retCount: r.retCount,
      topPages,
      sampleAds,
    });
  }

  const nonCatch = rawProds.filter(p => !p.name.includes('Tiện Ích Khác') && !p.name.includes('Ẩn Tên SP'));
  const ref = nonCatch.length >= 4 ? nonCatch : rawProds;
  const medPages = Math.max(3, Math.round(median(ref.map(p => p.pagesCount))));
  const medAds = Math.max(5, Math.round(median(ref.map(p => p.adsCount))));

  let hotCount = 0, blueCount = 0, newCount = 0;
  for (const p of rawProds) {
    let opp = 'steady';
    let label = '⚖️ Ổn Định';
    if (p.pagesCount >= medPages && p.adsCount >= medAds) {
      opp = 'hot_crowded';
      label = '🔥 Bán Nhiều • Đông Đối Thủ';
      hotCount++;
    } else if ((p.pagesCount < medPages && (p.winRate >= 45 || p.adsPerPage >= 2.2)) || (p.winRate >= 65 && p.pagesCount <= medPages * 1.3)) {
      opp = 'blue_ocean';
      label = '💎 Bán Ít • Nhu Cầu Cao';
      blueCount++;
    } else if (p.newPct >= 22 || p.avgVariants >= 2.0) {
      opp = 'emerging_new';
      label = '🌱 Mới Nổi / Đang Test';
      newCount++;
    }
    p.opportunityType = opp;
    p.oppLabel = label;
  }

  const sortFn = (a, b) => {
    if (state.paSort === 'pages') return b.pagesCount - a.pagesCount || b.adsCount - a.adsCount;
    if (state.paSort === 'winRate') return b.winRate - a.winRate || b.adsCount - a.adsCount;
    if (state.paSort === 'newPct') return b.newPct - a.newPct || b.newAds30d - a.newAds30d;
    if (state.paSort === 'adsPerPage') return b.adsPerPage - a.adsPerPage || b.adsCount - a.adsCount;
    if (state.paSort === 'avgDays') return b.avgDays - a.avgDays || b.adsCount - a.adsCount;
    return b.adsCount - a.adsCount || b.pagesCount - a.pagesCount;
  };

  const allSorted = [...rawProds].sort(sortFn);
  const filtered = state.paOpp === 'all' ? allSorted : allSorted.filter(p => p.opportunityType === state.paOpp);

  return {
    summary: {
      totalProducts: rawProds.length,
      totalAds: filtered.reduce((s, p) => s + p.adsCount, 0),
      totalPages: globalPageSet.size,
      medPages,
      medAds,
      hotCount,
      blueCount,
      newCount,
    },
    categories,
    allForChart: allSorted,
    products: filtered,
  };
}

function fetchProductAnalytics() {
  state.paAffData = computeProductAnalytics('RETAILER');
  state.paDirectData = computeProductAnalytics('BRAND');
  state.paData = state.paChannel === 'RETAILER'
    ? state.paAffData
    : (state.paChannel === 'BRAND' ? state.paDirectData : computeProductAnalytics('all'));
  renderProductAnalytics(state.paData);
}

function renderPaCategoryDropdown(categories) {
  const sel = $('paCategory');
  if (!sel) return;
  const cur = state.paCategory;
  sel.innerHTML = '<option value="all">Ngành: Tất cả ngành hàng</option>' +
    (categories || []).map(c => `<option value="${esc(c.name)}">${esc(c.name)} (${fmtNum(c.adsCount)})</option>`).join('');
  if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
  else { state.paCategory = 'all'; sel.value = 'all'; }
}

function renderProductAnalytics(data) {
  const s = data.summary;
  const dsBtn = document.querySelector(`.ds-btn[data-ds="${state.dataset}"] span`);
  const chLabel = state.paChannel === 'RETAILER' ? 'Nhà Bán Lẻ / KOC' : (state.paChannel === 'BRAND' ? 'Thương Hiệu Riêng (Brand)' : 'Cả Bán Lẻ & Thương Hiệu');
  $('paScopeLabel').textContent = `Đang phân tích: ${dsBtn ? dsBtn.textContent : 'Tất Cả Link Shopee VN'} • ${chLabel}`;

  renderPaCategoryDropdown(data.categories);

  $('navProdBadge').textContent = fmtNum(s.totalProducts);
  $('paTotProds').textContent = fmtNum(s.totalProducts);
  $('paTotAds').textContent = fmtNum(s.totalAds);
  $('paTotPages').textContent = fmtNum(s.totalPages);
  $('paMedInfo').textContent = `Mức TB: ${s.medPages} Fanpage • ${s.medAds} ads / sản phẩm`;
  $('paHotCnt').textContent = fmtNum(s.hotCount);
  $('paBlueCnt').textContent = fmtNum(s.blueCount);
  $('paNewCnt').textContent = fmtNum(s.newCount);

  const list = data.products;
  if (!list.length) {
    $('paTbody').innerHTML = '<tr><td colspan="8" style="text-align:center;padding:30px;color:var(--text-dim)">Không tìm thấy sản phẩm phù hợp bộ lọc.</td></tr>';
    renderProductVisualCharts(data);
    renderOppMatrix(data);
    renderProductInspector(null);
    return;
  }

  let active = list.find(p => p.name === state.selectedProductName)
    || list.find(p => !p.name.includes('Tiện Ích Khác') && !p.name.includes('Ẩn Tên SP'))
    || list[0];
  state.selectedProductName = active.name;

  $('paTbody').innerHTML = list.map((p, idx) => `
    <tr class="${p.name === active.name ? 'selected' : ''}" data-pname="${esc(p.name)}">
      <td style="font-weight:700;color:var(--text-dim);padding:9px 8px">${idx + 1}</td>
      <td style="padding:9px 8px">
        <div style="font-weight:700;color:var(--text);max-width:195px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(p.name)}">${esc(p.name)}</div>
        <div style="font-size:10.5px;color:var(--text-dim);max-width:195px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.category)}</div>
      </td>
      <td style="padding:9px 8px"><span class="badge ${oppBadgeClass(p.opportunityType)}">${esc(p.oppLabel)}</span></td>
      <td style="font-weight:800;font-size:13px;padding:9px 8px">${fmtNum(p.adsCount)}</td>
      <td style="font-weight:700;padding:9px 8px">${fmtNum(p.pagesCount)}</td>
      <td style="padding:9px 8px">${p.adsPerPage}</td>
      <td style="padding:9px 8px;white-space:nowrap"><span style="font-weight:700;color:#38BDF8">${fmtNum(p.newAds30d)}</span> <span style="font-size:10.5px;color:var(--text-dim)">(${p.newPct}%)</span></td>
      <td style="padding:9px 8px;white-space:nowrap"><span style="font-weight:800;color:#10B981">${p.winRate}%</span> <span style="font-size:10.5px;color:var(--text-dim)">(${p.avgDays}d)</span></td>
    </tr>
  `).join('');

  $('paTbody').querySelectorAll('tr[data-pname]').forEach(tr => {
    tr.onclick = () => {
      state.selectedProductName = tr.dataset.pname;
      renderProductAnalytics(state.paData);
      openMobileInspectorSheet($('paInspector'), `🎯 ${tr.dataset.pname}`);
    };
  });

  renderProductVisualCharts(data);
  renderOppMatrix(data);
  renderProductInspector(active);
}

function renderChannelDualBars(boxEl, metaEl, chData, chKey) {
  if (!boxEl || !metaEl || !chData) return;
  const s = chData.summary || {};
  const isBrandCh = chKey === 'BRAND';
  metaEl.textContent = `${s.totalProducts || 0} SP • ${fmtNum(s.totalAds || 0)} ads • ${fmtNum(s.totalPages || 0)} ${isBrandCh ? 'Thương Hiệu' : 'Nhà Bán Lẻ'}`;

  let chartProds = (chData.products || []).filter(p => !p.name.includes('Tiện Ích Khác') && !p.name.includes('Ẩn Tên SP'));
  if (!chartProds.length) chartProds = chData.products || [];
  const topDual = chartProds.slice(0, 12);

  if (!topDual.length) {
    boxEl.innerHTML = `<div style="padding:18px;text-align:center;color:var(--text-dim);font-size:12.5px">Không có sản phẩm phù hợp bộ lọc.</div>`;
    return;
  }

  const maxAds = Math.max(1, ...topDual.map(p => p.adsCount));
  const maxPages = Math.max(1, ...topDual.map(p => p.pagesCount));
  const adsFillCls = isBrandCh ? 'db-fill-ws-ads' : 'db-fill-ads';
  const pagesFillCls = isBrandCh ? 'db-fill-ws-pages' : 'db-fill-pages';
  const adsNumCol = isBrandCh ? '#FBBF24' : '#A5B4FC';
  const pagesNumCol = isBrandCh ? '#2DD4BF' : '#34D399';

  boxEl.innerHTML = topDual.map((p, idx) => {
    const adsW = Math.max(6, Math.round((p.adsCount / maxAds) * 100));
    const pagesW = Math.max(6, Math.round((p.pagesCount / maxPages) * 100));
    const isSel = p.name === state.selectedProductName && (state.paChannel === chKey || state.paChannel === 'all');
    const shortOpp = p.oppLabel.replace(' • Đông Đối Thủ', '').replace(' • Nhu Cầu Cao', '').replace(' / Đang Test', '');
    return `
      <div class="dual-bar-row ${isSel ? 'selected' : ''}" data-pname="${esc(p.name)}" data-ch="${chKey}">
        <div class="db-top-line">
          <div class="db-left">
            <span class="db-rank">#${idx + 1}</span>
            <span class="db-name" title="${esc(p.name)}">${esc(p.name)}</span>
          </div>
          <div class="db-right">
            <span class="db-metrics">Win <strong style="color:#10B981">${p.winRate}%</strong> • Mới <strong style="color:#38BDF8">${p.newPct}%</strong></span>
            <span class="badge ${oppBadgeClass(p.opportunityType)}">${esc(shortOpp)}</span>
          </div>
        </div>
        <div class="db-tracks">
          <div class="db-track-row">
            <div class="db-track"><div class="${adsFillCls}" style="width:${adsW}%"></div></div>
            <div class="db-num" style="color:${adsNumCol}">${fmtNum(p.adsCount)} ads</div>
          </div>
          <div class="db-track-row">
            <div class="db-track"><div class="${pagesFillCls}" style="width:${pagesW}%"></div></div>
            <div class="db-num" style="color:${pagesNumCol}">${fmtNum(p.pagesCount)} page</div>
          </div>
        </div>
      </div>`;
  }).join('');
}

function renderProductVisualCharts(data) {
  renderChannelDualBars($('paAffBars'), $('paAffChartMeta'), state.paAffData, 'RETAILER');
  renderChannelDualBars($('paDirectBars'), $('paDirectChartMeta'), state.paDirectData, 'BRAND');

  const colHot = $('paColHot'), colBlue = $('paColBlue'), colNew = $('paColNew');
  if (!colHot || !colBlue || !colNew) return;

  const pool = (data.allForChart || []).filter(p => !p.name.includes('Tiện Ích Khác') && !p.name.includes('Ẩn Tên SP') && p.adsCount >= 3);
  const renderMiniList = (el, items, metricFn, barPctFn, barGrad, subFn, emptyMsg) => {
    if (!items.length) {
      el.innerHTML = `<div style="padding:14px;text-align:center;color:var(--text-dim);font-size:12px">${emptyMsg}</div>`;
      return;
    }
    el.innerHTML = items.map(p => `
      <div class="opp-mini-item ${p.name === state.selectedProductName ? 'selected' : ''}" data-pname="${esc(p.name)}">
        <div class="opp-mini-top">
          <span class="opp-mini-name" title="${esc(p.name)}">${esc(p.name)}</span>
          <span class="opp-mini-val">${metricFn(p)}</span>
        </div>
        <div class="opp-mini-track">
          <div class="opp-mini-fill" style="width:${Math.max(8, Math.min(100, barPctFn(p)))}%;background:${barGrad}"></div>
        </div>
        <div class="opp-mini-sub">${subFn(p)}</div>
      </div>`).join('');
  };

  const hotItems = pool.filter(p => p.opportunityType === 'hot_crowded')
    .sort((a, b) => b.adsCount - a.adsCount || b.pagesCount - a.pagesCount).slice(0, 6);
  const maxHotAds = Math.max(1, ...hotItems.map(p => p.adsCount));
  renderMiniList(
    colHot, hotItems,
    p => `<span style="color:#FB923C">${fmtNum(p.adsCount)} ads</span>`,
    p => Math.round((p.adsCount / maxHotAds) * 100),
    'linear-gradient(90deg, #F97316, #FB923C)',
    p => `${fmtNum(p.pagesCount)} Fanpage • ${p.adsPerPage} ads/page • Win ${p.winRate}%`,
    'Chưa có sản phẩm thuộc nhóm này'
  );

  const blueItems = pool.filter(p => p.opportunityType === 'blue_ocean')
    .sort((a, b) => b.winRate - a.winRate || b.adsPerPage - a.adsPerPage).slice(0, 6);
  renderMiniList(
    colBlue, blueItems,
    p => `<span style="color:#10B981">${p.winRate}% Win</span>`,
    p => Math.round(p.winRate),
    'linear-gradient(90deg, #10B981, #34D399)',
    p => `Chỉ ${p.pagesCount} Fanpage • ${p.adsCount} ads • TB ${p.avgDays} ngày`,
    'Chưa có ngách ít người bán phù hợp'
  );

  const newItems = pool.filter(p => p.opportunityType === 'emerging_new')
    .sort((a, b) => b.newPct - a.newPct || b.newAds30d - a.newAds30d).slice(0, 6);
  const maxNewPct = Math.max(25, ...newItems.map(p => p.newPct));
  renderMiniList(
    colNew, newItems,
    p => `<span style="color:#38BDF8">${p.newPct}% Mới</span>`,
    p => Math.round((p.newPct / maxNewPct) * 100),
    'linear-gradient(90deg, #0EA5E9, #38BDF8)',
    p => `${p.newAds30d} ads mới ≤30d • ${p.pagesCount} Fanpage • ${p.avgVariants} biến thể`,
    'Chưa có sản phẩm mới nổi ở phạm vi này'
  );

  document.querySelectorAll('.dual-bar-row[data-pname], .opp-mini-item[data-pname]').forEach(el => {
    el.onclick = () => {
      state.selectedProductName = el.dataset.pname;
      const targetCh = el.dataset.ch;
      if (targetCh && state.paChannel !== 'all' && state.paChannel !== targetCh) {
        state.paChannel = targetCh;
        document.querySelectorAll('[data-pach]').forEach(x => x.classList.toggle('active', x.dataset.pach === targetCh));
        state.paData = targetCh === 'RETAILER' ? state.paAffData : state.paDirectData;
      }
      renderProductAnalytics(state.paData);
      openMobileInspectorSheet($('paInspector'), `🎯 ${el.dataset.pname}`);
    };
  });
}

function renderOppMatrix(data) {
  const svg = $('oppMatrixSvg');
  const tooltip = $('matrixTooltip');
  const pts = (data.allForChart || []).filter(p => p.adsCount >= 3 && !p.name.includes('Tiện Ích Khác') && !p.name.includes('Ẩn Tên SP'));
  const W = 1000, H = 345, padL = 62, padR = 30, padT = 46, padB = 42;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const isLight = state.theme === 'light';
  const gridColor = isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.08)';
  const labelColor = isLight ? '#475569' : '#94A3B8';

  if (!pts.length) {
    svg.innerHTML = `<text x="500" y="160" text-anchor="middle" fill="${labelColor}" font-size="14">Chưa đủ dữ liệu để vẽ bản đồ cơ hội.</text>`;
    return;
  }

  const maxPages = Math.max(10, ...pts.map(p => p.pagesCount)) * 1.08;
  const medPages = data.summary.medPages || 10;
  const xOf = pages => padL + (Math.sqrt(Math.max(1, pages)) / Math.sqrt(maxPages)) * plotW;
  const yOf = winRate => padT + (1 - Math.min(100, Math.max(0, winRate)) / 100) * plotH;
  const medX = Math.min(padL + plotW - 60, Math.max(padL + 80, xOf(medPages)));
  const medY = yOf(50);

  const colorMap = {
    blue_ocean: '#10B981',
    hot_crowded: '#F97316',
    emerging_new: '#38BDF8',
    steady: '#818CF8',
  };

  let html = `
    <rect x="${padL}" y="${padT}" width="${medX - padL}" height="${medY - padT}" fill="rgba(16,185,129,0.07)" />
    <rect x="${medX}" y="${padT}" width="${padL + plotW - medX}" height="${medY - padT}" fill="rgba(249,115,22,0.07)" />
    <rect x="${padL}" y="${medY}" width="${medX - padL}" height="${padT + plotH - medY}" fill="rgba(56,189,248,0.06)" />
    <rect x="${medX}" y="${medY}" width="${padL + plotW - medX}" height="${padT + plotH - medY}" fill="rgba(148,163,184,0.04)" />
    <line x1="${medX}" y1="${padT}" x2="${medX}" y2="${padT + plotH}" stroke="${gridColor}" stroke-dasharray="5,5" stroke-width="1.5" />
    <line x1="${padL}" y1="${midOrY(medY)}" x2="${padL + plotW}" y2="${midOrY(medY)}" stroke="${gridColor}" stroke-dasharray="5,5" stroke-width="1.5" />
    <text x="${padL + 8}" y="17" fill="#10B981" font-size="11.5" font-weight="800">💎 BÁN ÍT • NHU CẦU CAO (NGÁCH VÀNG)</text>
    <text x="${padL + plotW - 8}" y="17" text-anchor="end" fill="#F97316" font-size="11.5" font-weight="800">🔥 BÁN NHIỀU • ĐÔNG ĐỐI THỦ</text>
    <text x="${padL + 10}" y="${padT + plotH - 10}" fill="#38BDF8" font-size="11.5" font-weight="800">🌱 MỚI NỔI / ĐANG TEST</text>
    <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="${labelColor}" stroke-opacity="0.4" />
    <line x1="${padL}" y1="${padT + plotH}" x2="${padL + plotW}" y2="${padT + plotH}" stroke="${labelColor}" stroke-opacity="0.4" />
    <text x="${padL - 8}" y="${padT + 8}" text-anchor="end" fill="${labelColor}" font-size="10.5">100% Win</text>
    <text x="${padL - 8}" y="${medY + 4}" text-anchor="end" fill="${labelColor}" font-size="10.5">50% Win</text>
    <text x="${padL - 8}" y="${padT + plotH}" text-anchor="end" fill="${labelColor}" font-size="10.5">0%</text>
    <text x="${padL + plotW / 2}" y="${H - 10}" text-anchor="middle" fill="${labelColor}" font-size="11.5" font-weight="600">Số lượng Fanpage đang chạy sản phẩm (TB: ${medPages} page) →</text>
  `;

  function midOrY(v) { return v; }

  const placedLabels = [];
  const labelCands = [];
  for (const p of pts) {
    const cx = xOf(p.pagesCount);
    const cy = yOf(p.winRate);
    const r = Math.max(7, Math.min(26, 6 + Math.sqrt(p.adsCount) * 0.95));
    const col = colorMap[p.opportunityType] || '#818CF8';
    const isSel = p.name === state.selectedProductName;
    html += `<circle class="matrix-bubble" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}"
      fill="${col}" fill-opacity="${isSel ? '0.96' : '0.72'}"
      stroke="${isSel ? '#FFFFFF' : col}" stroke-width="${isSel ? '2.5' : '1.2'}"
      data-bname="${esc(p.name)}"></circle>`;
    labelCands.push({ p, cx, cy, r, isSel, prio: isSel ? 9e9 : (p.adsCount + p.pagesCount * 2) });
  }

  labelCands.sort((a, b) => b.prio - a.prio);
  for (const item of labelCands) {
    const lbl = item.p.name.slice(0, 18);
    const lx = item.cx;
    const ly = Math.max(30, item.cy - item.r - 5);
    const hw = lbl.length * 3.1 + 10;
    const overlap = placedLabels.some(b => Math.abs(lx - b.x) < (hw + b.w) && Math.abs(ly - b.y) < 15);
    if (!overlap && placedLabels.length < 13) {
      placedLabels.push({ x: lx, y: ly, w: hw });
      html += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" fill="${isLight ? '#0F172A' : '#E2E8F0'}" font-size="10.5" font-weight="${item.isSel ? '800' : '600'}" style="pointer-events:none">${esc(lbl)}</text>`;
    }
  }
  svg.innerHTML = html;

  svg.querySelectorAll('.matrix-bubble').forEach(el => {
    const pname = el.dataset.bname;
    const prod = pts.find(x => x.name === pname);
    el.onmouseenter = () => {
      if (!prod) return;
      tooltip.style.display = 'block';
      tooltip.innerHTML = `<strong>${esc(prod.name)}</strong><br/>
        <span>${esc(prod.oppLabel)}</span><br/>
        • <b>${fmtNum(prod.adsCount)}</b> Ads | <b>${fmtNum(prod.pagesCount)}</b> Fanpage (${prod.adsPerPage} ads/page)<br/>
        • Win &ge;60d: <b>${prod.winRate}%</b> (TB ${prod.avgDays} ngày) | Mới &le;30d: <b>${prod.newPct}%</b>`;
    };
    el.onmousemove = e => {
      const rect = svg.parentElement.getBoundingClientRect();
      tooltip.style.left = Math.min(rect.width - 280, Math.max(8, e.clientX - rect.left + 12)) + 'px';
      tooltip.style.top = Math.max(8, e.clientY - rect.top - 78) + 'px';
    };
    el.onmouseleave = () => { tooltip.style.display = 'none'; };
    el.onclick = () => {
      state.selectedProductName = pname;
      renderProductAnalytics(state.paData);
      openMobileInspectorSheet($('paInspector'), `🎯 ${pname}`);
    };
  });
}

function renderProductInspector(p) {
  const box = $('paInspector');
  if (!p) {
    box.innerHTML = '<div class="inspector-empty">Chọn một sản phẩm để xem số Fanpage chạy, đối thủ dẫn đầu &amp; mẫu quảng cáo.</div>';
    return;
  }
  const brandPct = Math.round(((p.brandCount || 0) / Math.max(1, p.adsCount)) * 100);
  box.innerHTML = `
    <div style="border-bottom:1px solid var(--border);padding-bottom:10px">
      <span class="badge ${oppBadgeClass(p.opportunityType)}">${esc(p.oppLabel)}</span>
      <div style="font-size:17px;font-weight:800;margin-top:6px">${esc(p.name)}</div>
      <div style="font-size:12px;color:var(--text-dim);margin-top:2px">${esc(p.category)} • 🛒 Bán lẻ ${100 - brandPct}% / 🏢 Brand ${brandPct}%</div>
    </div>

    <div class="ins-stats" style="grid-template-columns:repeat(2,1fr)">
      <div class="ins-stat"><b>${fmtNum(p.adsCount)}</b><span>Tổng Ads đang chạy</span></div>
      <div class="ins-stat"><b>${fmtNum(p.pagesCount)}</b><span>Fanpage tham gia</span></div>
      <div class="ins-stat"><b class="text-green">${p.winRate}%</b><span>Win &ge;60d (TB ${p.avgDays}d)</span></div>
      <div class="ins-stat"><b style="color:#38BDF8">${p.newPct}%</b><span>Ads mới &le;30d (${p.newAds30d})</span></div>
    </div>

    <div class="ins-box">
      <div class="ins-lbl">Top Fanpage Chạy Sản Phẩm Này (${p.adsPerPage} ads/page)</div>
      <div class="ins-text" style="font-size:12px">
        ${p.topPages.map((pg, i) => `
          <div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid var(--border)">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><strong>${i + 1}. ${esc(pg.pn)}</strong> <span class="badge ${sellerBadgeClass(pg.st)}" style="font-size:9.5px;padding:1px 5px">${pg.st === 'BRAND' ? 'Brand' : 'Bán lẻ'}</span></span>
            <span style="flex-shrink:0;color:var(--amber);font-weight:700">${pg.adsCount} ads (${pg.maxDays}d)</span>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="ins-box">
      <div class="ins-lbl">Mẫu Quảng Cáo &amp; Link Shopee</div>
      <div class="ins-text" style="font-size:12px">
        ${p.sampleAds.slice(0, 3).map(sa => `
          <div style="padding:6px 0;border-bottom:1px solid var(--border)">
            <div style="font-weight:700">${esc(sa.pn)} <span class="badge ${sellerBadgeClass(sa.st)}" style="font-size:9.5px;padding:1px 5px">${sa.st === 'BRAND' ? 'Brand' : 'Bán lẻ'}</span> <span style="color:var(--text-dim);font-weight:400">• ${sa.d}d • ${sa.v} var</span></div>
            <div style="color:var(--text-muted);margin:2px 0">${esc(sa.hk.slice(0, 95))}</div>
            <div style="display:flex;gap:10px;font-size:11.5px">
              <a href="${esc(libAdUrl(sa.id))}" target="_blank" rel="noopener" style="color:#A5B4FC">↗ Xem Ad FB</a>
              ${sa.sl ? `<a href="${esc(sa.sl)}" target="_blank" rel="noopener" style="color:#38BDF8">🛒 Link Shopee</a>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="ins-actions">
      <button class="btn btn-primary btn-sm" id="paOpenAllAdsBtn" style="width:100%">📦 Mở Toàn Bộ ${fmtNum(p.adsCount)} Ads Của SP Này</button>
    </div>
  `;

  $('paOpenAllAdsBtn').onclick = () => {
    state.fSellerType = (state.paChannel === 'BRAND' || state.paChannel === 'RETAILER') ? state.paChannel : 'all';
    state.fSubproduct = p.name;
    state.fCategory = 'all';
    state.uniquePage = false;
    $('fSellerType').value = state.fSellerType;
    $('fSubproduct').value = p.name;
    $('fCategory').value = 'all';
    $('fUniquePage').checked = false;
    state.page = 1;
    switchTab('explorer');
    renderExplorer();
  };
}

/* ============================================================================
   TAB 2: RADAR NGÀNH & LINK
   ============================================================================ */
function renderRadar() {
  const scope = getScopeAds();
  const brandAds = scope.filter(isBrand);
  const retAds = scope.filter(a => !isBrand(a));
  const win60 = scope.filter(a => a.d >= 60).length;
  const superWin = scope.filter(a => a.d >= 180).length;
  const maxDays = scope.reduce((m, a) => Math.max(m, a.d), 0);

  const dsBtn = document.querySelector(`.ds-btn[data-ds="${state.dataset}"] span`);
  $('radarScopeLabel').textContent = `Đang phân tích: ${dsBtn ? dsBtn.textContent : state.dataset}`;
  $('kpiTotal').textContent = fmtNum(scope.length);
  $('kpiWinRate').textContent = `${scope.length ? Math.round((win60 / scope.length) * 100) : 0}%`;
  $('kpiMaxDays').textContent = `${fmtNum(maxDays)} ngày`;
  $('kpiSuperBadge').textContent = `${fmtNum(superWin)} Siêu Win ≥180d`;

  const brandPct = scope.length ? Math.round((brandAds.length / scope.length) * 100) : 0;
  const retPct = 100 - brandPct;
  $('ratioAffBar').style.width = `${brandPct}%`;
  $('ratioDirBar').style.width = `${retPct}%`;
  $('kpiAff').textContent = fmtNum(brandAds.length);
  $('kpiAffSub').textContent = `${brandPct}% tổng chiến dịch`;
  $('kpiDir').textContent = fmtNum(retAds.length);
  $('kpiDirSub').textContent = `${retPct}% tổng chiến dịch`;

  const indMap = {};
  for (const a of scope) indMap[a.cat] = (indMap[a.cat] || 0) + 1;
  const inds = Object.entries(indMap).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const maxInd = Math.max(1, ...inds.map(x => x[1]));
  $('industryBars').innerHTML = inds.map(([name, cnt]) => `
    <div class="ind-row" data-radcat="${esc(name)}">
      <div class="ind-name" title="${esc(name)}">${esc(name)}</div>
      <div class="ind-track"><div class="ind-fill" style="width:${Math.max(4, Math.round((cnt / maxInd) * 100))}%"></div></div>
      <div class="ind-val">${fmtNum(cnt)}</div>
    </div>
  `).join('');
  $('industryBars').querySelectorAll('[data-radcat]').forEach(el => {
    el.onclick = () => {
      state.fCategory = el.dataset.radcat;
      $('fCategory').value = state.fCategory;
      state.page = 1;
      switchTab('explorer');
      renderExplorer();
    };
  });

  const spotPool = (state.spotTab === 'BRAND' ? brandAds : retAds).slice().sort((a, b) => b.ws - a.ws || b.d - a.d).slice(0, 15);
  const activeSpot = spotPool.find(a => a.id === state.selectedSpotId) || spotPool[0];
  state.selectedSpotId = activeSpot?.id || null;

  $('spotlightList').innerHTML = spotPool.map(a => `
    <div class="spot-item ${a.id === state.selectedSpotId ? 'active' : ''}" data-spotid="${esc(a.id)}">
      <div class="spot-top">
        <span class="spot-page">${esc(a.pn)}</span>
        <span class="badge ${linkBadgeClass(a.lt)}">${a.d} ngày • ${a.v} var</span>
      </div>
      <div class="spot-hook">${esc(a.hk)}</div>
    </div>
  `).join('');

  $('spotlightList').querySelectorAll('[data-spotid]').forEach(el => {
    el.onclick = () => {
      state.selectedSpotId = el.dataset.spotid;
      renderRadar();
      if (isMobileView()) $('spotDetailBox')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
  });

  renderSpotDetail(activeSpot);
}

function renderSpotDetail(a) {
  const box = $('spotDetailBox');
  if (!a) {
    box.innerHTML = '<div class="inspector-empty">Chọn một chiến dịch bên trái để xem chi tiết.</div>';
    return;
  }
  box.innerHTML = `
    <div class="panel-head">
      <div>
        <h3>🎯 Chi Tiết Chiến Dịch Thắng</h3>
        <p>${esc(a.pn)} • ${esc(a.cat)} • ${esc(a.sub)}</p>
      </div>
      <span class="badge ${linkBadgeClass(a.lt)}">${esc(a.lt)}</span>
    </div>
    <div class="ins-box" style="margin-bottom:10px">
      <div class="ins-lbl">Hook Mở Đầu &amp; Link Shopee</div>
      <div class="ins-text" style="font-size:12.5px"><strong>${esc(a.hk)}</strong>
<div style="margin-top:6px"><a href="${esc(a.sl)}" target="_blank" rel="noopener" style="color:#38BDF8;word-break:break-all">${esc(a.sl)}</a></div></div>
    </div>
    <div class="ins-box" style="margin-bottom:12px">
      <div class="ins-lbl">Nội Dung Quảng Cáo (${a.d} ngày • ${a.v} biến thể • ${a.fmt} • ${a.cta})</div>
      <div class="ins-text" style="font-size:12px;max-height:210px;overflow-y:auto;white-space:pre-wrap">${esc(a.b || a.t)}</div>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <a class="btn btn-primary btn-sm" href="${esc(libAdUrl(a.id))}" target="_blank" rel="noopener" style="text-decoration:none">↗ Mở Ad trên FB Library</a>
      <button class="btn btn-ghost btn-sm" id="spotFilterPageBtn">👤 Xem Toàn Bộ Ads Của Page</button>
    </div>
  `;
  $('spotFilterPageBtn').onclick = () => filterExplorerByPage(a.pn);
}

/* ============================================================================
   TAB 3: KHO ADS CHI TIẾT (CARD + TABLE + INSPECTOR)
   ============================================================================ */
function getExplorerAds() {
  const scope = getScopeAds();
  const q = state.q.trim().toLowerCase();
  let list = scope.filter(a => {
    if (state.fSellerType !== 'all' && a.st !== state.fSellerType) return false;
    if (state.fLinkType === 'aff' && !isAff(a)) return false;
    else if (state.fLinkType !== 'all' && state.fLinkType !== 'aff' && a.lt !== state.fLinkType) return false;
    if (state.fCategory !== 'all' && a.cat !== state.fCategory) return false;
    if (state.fSubproduct !== 'all' && a.sub !== state.fSubproduct) return false;
    if (state.fMinDays > 0 && a.d < state.fMinDays) return false;
    if (q && !matchSearch(a, q)) return false;
    return true;
  });

  list.sort((a, b) => {
    if (state.fSort === 'score') return b.ws - a.ws || b.d - a.d;
    if (state.fSort === 'variants') return b.v - a.v || b.d - a.d;
    if (state.fSort === 'new') return String(b.sd).localeCompare(String(a.sd)) || b.v - a.v;
    return b.d - a.d || b.v - a.v;
  });

  if (state.uniquePage) {
    const seen = new Set();
    const dedup = [];
    for (const a of list) {
      const k = a.pid || a.pn || a.id;
      if (!seen.has(k)) {
        seen.add(k);
        dedup.push(a);
      }
    }
    list = dedup;
  }
  return list;
}

function renderExplorer() {
  const sorted = getExplorerAds();
  $('navTotalBadge').textContent = fmtNum(getScopeAds().length);
  const limit = state.viewMode === 'cards' ? 24 : 40;
  const totalPages = Math.max(1, Math.ceil(sorted.length / limit));
  if (state.page > totalPages) state.page = 1;
  const items = sorted.slice((state.page - 1) * limit, state.page * limit);

  $('explorerCountText').textContent = `Hiển thị ${items.length} / ${fmtNum(sorted.length)} quảng cáo (Trang ${state.page}/${totalPages})`;
  renderPager($('pagerBar'), state.page, totalPages, p => { state.page = p; renderExplorer(); });

  const box = $('explorerContent');
  if (!items.length) {
    box.innerHTML = '<div style="padding:36px;text-align:center;color:var(--text-dim);background:var(--surface);border:1px solid var(--border);border-radius:14px">Không có quảng cáo khớp bộ lọc.</div>';
    renderAdInspector(null);
    return;
  }

  const active = items.find(x => x.id === state.selectedAd?.id) || items[0];
  state.selectedAd = active;

  if (state.viewMode === 'cards') {
    box.innerHTML = `<div class="cards-grid">${items.map(a => `
      <div class="ad-card ${a.id === active.id ? 'selected' : ''}" data-adid="${esc(a.id)}">
        <div class="ad-card-head">
          <div class="ad-page" title="${esc(a.pn)}">${esc(a.pn)}</div>
          <span class="badge ${sellerBadgeClass(a.st)}">${sellerLabel(a.st)}</span>
        </div>
        <div class="ad-badges">
          <span class="badge b-days">${a.d} ngày</span>
          <span class="badge b-var">${a.v} biến thể</span>
          <span class="badge b-cat">${esc(a.sub.slice(0, 22))}</span>
          <span class="badge ${linkBadgeClass(a.lt)}">${esc(a.lt.split(' ')[0])}</span>
        </div>
        <div class="ad-body">${esc(a.hk || a.b)}</div>
        <div class="ad-foot">
          <span>${esc(a.fmt)} • ${esc(a.cta)}</span>
          <a href="${esc(a.sl)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" style="color:#38BDF8;text-decoration:none">🛒 Link Shopee</a>
        </div>
      </div>
    `).join('')}</div>`;
  } else {
    box.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>#</th><th>Fanpage &amp; Hook</th><th>Mô Hình</th><th>Sản Phẩm</th><th>Loại Link</th><th>Ngày Chạy</th><th>Biến Thể</th><th>Format / CTA</th>
            </tr>
          </thead>
          <tbody>
            ${items.map((a, idx) => `
              <tr class="${a.id === active.id ? 'selected' : ''}" data-adid="${esc(a.id)}">
                <td style="font-weight:700;color:var(--text-dim)">${(state.page - 1) * limit + idx + 1}</td>
                <td>
                  <div style="font-weight:700;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(a.pn)}</div>
                  <div style="font-size:11px;color:var(--text-dim);max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(a.hk)}</div>
                </td>
                <td><span class="badge ${sellerBadgeClass(a.st)}">${sellerLabel(a.st)}</span></td>
                <td style="font-size:11.5px;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(a.sub)}</td>
                <td><span class="badge ${linkBadgeClass(a.lt)}">${esc(a.lt)}</span></td>
                <td style="font-weight:800;color:#FBBF24">${a.d}d</td>
                <td style="font-weight:800;color:#38BDF8">${a.v}</td>
                <td style="font-size:11.5px">${esc(a.fmt)} | ${esc(a.cta)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>`;
  }

  box.querySelectorAll('[data-adid]').forEach(el => {
    el.onclick = () => {
      state.selectedAd = items.find(x => x.id === el.dataset.adid) || null;
      renderExplorer();
      openMobileInspectorSheet($('inspectorDrawer'), state.selectedAd ? `📦 ${state.selectedAd.pn}` : 'Chi Tiết Quảng Cáo');
    };
  });

  renderAdInspector(active);
}

function renderAdInspector(a) {
  const box = $('inspectorDrawer');
  if (!a) {
    box.innerHTML = '<div class="inspector-empty">Chọn một quảng cáo để xem nội dung, link Shopee &amp; Meta Ads Library.</div>';
    return;
  }
  box.innerHTML = `
    <div style="border-bottom:1px solid var(--border);padding-bottom:10px">
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <span class="badge ${sellerBadgeClass(a.st)}">${sellerLabel(a.st)}${a.sc > 1 ? ` (${a.sc} shop)` : ''}</span>
        <span class="badge ${linkBadgeClass(a.lt)}">${esc(a.lt)}</span>
      </div>
      <div style="font-size:16px;font-weight:800;margin-top:6px">${esc(a.pn)}</div>
      <div style="font-size:12px;color:var(--text-dim);margin-top:2px">${esc(a.cat)} • ${esc(a.sub)}</div>
    </div>
    <div class="ins-stats" style="grid-template-columns:repeat(2,1fr)">
      <div class="ins-stat"><b class="text-amber">${a.d} ngày</b><span>Bắt đầu ${esc(a.sd)}</span></div>
      <div class="ins-stat"><b style="color:#38BDF8">${a.v}</b><span>Biến thể / Win ${a.ws}</span></div>
      <div class="ins-stat"><b>${esc(a.fmt)}</b><span>Định dạng</span></div>
      <div class="ins-stat"><b class="text-green">${esc(a.cta)}</b><span>CTA</span></div>
    </div>
    <div class="ins-box">
      <div class="ins-lbl">Link Sản Phẩm Shopee (Đã Xác Minh)</div>
      <div class="ins-text" style="font-size:12px;word-break:break-all">
        ${a.ru ? `<div><strong>Link SP chuẩn:</strong> <a href="${esc(a.ru)}" target="_blank" rel="noopener" style="color:#34D399">${esc(a.ru)}</a></div>` : ''}
        ${a.sl ? `<div style="margin-top:4px">Link trong Ad: <a href="${esc(a.sl)}" target="_blank" rel="noopener" style="color:#38BDF8">${esc(a.sl)}</a></div>` : ''}
        ${a.lu ? `<div style="margin-top:4px;color:var(--text-dim)">Link đích: <a href="${esc(a.lu)}" target="_blank" rel="noopener" style="color:#A5B4FC">${esc(a.lu)}</a></div>` : ''}
      </div>
    </div>
    <div class="ins-box">
      <div class="ins-lbl">Tiêu Đề &amp; Nội Dung Quảng Cáo</div>
      <div class="ins-text" style="font-size:12px;max-height:210px;overflow-y:auto;white-space:pre-wrap">${a.t ? `<strong>${esc(a.t)}</strong>\n\n` : ''}${esc(a.b || '(Không có nội dung text)')}</div>
    </div>
    <div class="ins-actions" style="flex-wrap:wrap">
      <a class="btn btn-primary btn-sm" href="${esc(libAdUrl(a.id))}" target="_blank" rel="noopener" style="text-decoration:none">↗ Xem Ad trên FB</a>
      <button class="btn btn-ghost btn-sm" id="insCopyShopee">📋 Copy Link Shopee</button>
      <button class="btn btn-ghost btn-sm" id="insFilterPage" style="width:100%">👤 Lọc Toàn Bộ Ads Của Page Này</button>
    </div>
  `;
  $('insCopyShopee').onclick = async () => {
    try { await navigator.clipboard.writeText(a.sl || a.lu || ''); toast('Đã copy link Shopee!'); } catch { toast(a.sl || ''); }
  };
  $('insFilterPage').onclick = () => filterExplorerByPage(a.pn);
}

function filterExplorerByPage(pageName) {
  state.q = pageName;
  state.uniquePage = false;
  $('globalSearch').value = pageName;
  $('fUniquePage').checked = false;
  state.page = 1;
  switchTab('explorer');
  renderExplorer();
}

/* ============================================================================
   TAB 4: XẾP HẠNG FANPAGE
   ============================================================================ */
function buildPageAggregates(ads) {
  const map = new Map();
  for (const a of ads) {
    const key = a.pid || a.pn || a.id;
    let rec = map.get(key);
    if (!rec) {
      rec = { pid: a.pid, pn: a.pn || key, st: a.st || 'RETAILER', sc: a.sc || 1, adCount: 0, totalVariants: 0, maxDays: 0, bestScore: 0, bestAd: a, typeCounts: {}, fmtCounts: {}, ctaCounts: {} };
      map.set(key, rec);
    }
    rec.adCount++;
    rec.totalVariants += a.v;
    if (a.d > rec.maxDays) rec.maxDays = a.d;
    if (a.ws > rec.bestScore) { rec.bestScore = a.ws; rec.bestAd = a; }
    rec.typeCounts[a.lt] = (rec.typeCounts[a.lt] || 0) + 1;
    rec.fmtCounts[a.fmt] = (rec.fmtCounts[a.fmt] || 0) + 1;
    rec.ctaCounts[a.cta] = (rec.ctaCounts[a.cta] || 0) + 1;
  }
  const topKey = obj => Object.entries(obj).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
  return [...map.values()].map(r => ({
    pid: r.pid, pn: r.pn, st: r.st, sc: r.sc, adCount: r.adCount, totalVariants: r.totalVariants, maxDays: r.maxDays,
    bestScore: r.bestScore, topType: topKey(r.typeCounts), topFmt: topKey(r.fmtCounts), topCta: topKey(r.ctaCounts),
    sampleLink: r.bestAd.sl, sampleAdId: r.bestAd.id, sampleHook: r.bestAd.hk,
  }));
}

function renderPagesTab() {
  const q = state.q.trim().toLowerCase();
  const filtered = ALL_PAGES.filter(p => {
    if (state.pgSellerType !== 'all' && p.st !== state.pgSellerType) return false;
    if (state.pgLinkType !== 'all' && p.topType !== state.pgLinkType) return false;
    if (p.adCount < state.pgMinAds) return false;
    if (q && !`${p.pn} ${p.pid} ${p.sampleLink} ${p.sampleHook}`.toLowerCase().includes(q)) return false;
    return true;
  });

  filtered.sort((a, b) => {
    if (state.pgSort === 'variants') return b.totalVariants - a.totalVariants || b.adCount - a.adCount;
    if (state.pgSort === 'days') return b.maxDays - a.maxDays || b.adCount - a.adCount;
    if (state.pgSort === 'score') return b.bestScore - a.bestScore || b.adCount - a.adCount;
    return b.adCount - a.adCount || b.totalVariants - a.totalVariants;
  });

  $('navPagesBadge').textContent = fmtNum(ALL_PAGES.length);
  $('pgTotCount').textContent = fmtNum(filtered.length);
  $('pgBigCount').textContent = fmtNum(filtered.filter(p => p.adCount >= 5).length);
  $('pgAffCount').textContent = fmtNum(filtered.filter(p => p.topType.includes('s.shopee.vn')).length);

  const limit = 40;
  const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
  if (state.pgPage > totalPages) state.pgPage = 1;
  const items = filtered.slice((state.pgPage - 1) * limit, state.pgPage * limit);

  $('pgCountText').textContent = `Hiển thị ${items.length} / ${fmtNum(filtered.length)} Fanpage (Trang ${state.pgPage}/${totalPages})`;
  renderPager($('pgPager'), state.pgPage, totalPages, p => { state.pgPage = p; renderPagesTab(); });

  $('pgTbody').innerHTML = items.map((p, idx) => `
    <tr>
      <td style="font-weight:700;color:var(--text-dim)">${(state.pgPage - 1) * limit + idx + 1}</td>
      <td>
        <div style="font-weight:700;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.pn)}</div>
        <div style="font-size:11px;color:var(--text-dim)">ID: ${esc(p.pid || '-')}</div>
      </td>
      <td><span class="badge ${sellerBadgeClass(p.st)}">${sellerLabel(p.st)}</span></td>
      <td style="font-weight:800;color:#FBBF24">${fmtNum(p.adCount)}</td>
      <td style="font-weight:700;color:#38BDF8">${fmtNum(p.totalVariants)}</td>
      <td style="font-weight:700;color:#34D399">${p.maxDays} ngày</td>
      <td><span class="badge ${linkBadgeClass(p.topType)}">${esc(p.topType)}</span></td>
      <td style="font-size:11.5px">${esc(p.topFmt)}<br/><span style="color:var(--text-dim)">${esc(p.topCta)}</span></td>
      <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
        ${p.sampleLink ? `<a href="${esc(p.sampleLink)}" target="_blank" rel="noopener" style="color:#38BDF8;text-decoration:none">${esc(p.sampleLink)}</a>` : '-'}
      </td>
      <td style="white-space:nowrap">
        <button class="btn btn-primary btn-sm" data-filterpg="${esc(p.pn)}">📦 Xem Ads</button>
        <a class="btn btn-ghost btn-sm" href="${esc(libPageUrl(p.pid, p.sampleAdId))}" target="_blank" rel="noopener" style="text-decoration:none">↗ FB</a>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="10" style="text-align:center;padding:28px;color:var(--text-dim)">Không có Fanpage phù hợp.</td></tr>';

  $('pgTbody').querySelectorAll('[data-filterpg]').forEach(btn => {
    btn.onclick = () => filterExplorerByPage(btn.dataset.filterpg);
  });
}

function renderPager(el, page, totalPages, onGo) {
  el.innerHTML = `
    <button class="btn btn-sm" ${page <= 1 ? 'disabled' : ''} data-pg="prev">← Trước</button>
    <span style="font-size:12px">Trang <strong>${page}</strong> / ${totalPages}</span>
    <button class="btn btn-sm" ${page >= totalPages ? 'disabled' : ''} data-pg="next">Sau →</button>
  `;
  const prev = el.querySelector('[data-pg="prev"]');
  const next = el.querySelector('[data-pg="next"]');
  if (prev) prev.onclick = () => { if (page > 1) onGo(page - 1); };
  if (next) next.onclick = () => { if (page < totalPages) onGo(page + 1); };
}

/* ============================================================================
   EVENTS & CSV EXPORT
   ============================================================================ */
function fetchAll() {
  fetchProductAnalytics();
  renderRadar();
  renderExplorer();
  renderPagesTab();
}

let searchTimer = null;
$('globalSearch').oninput = e => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.q = e.target.value.trim();
    state.page = 1;
    state.pgPage = 1;
    fetchAll();
  }, 200);
};

document.querySelectorAll('#datasetList .ds-btn').forEach(btn => {
  btn.onclick = () => {
    state.dataset = btn.dataset.ds;
    document.querySelectorAll('#datasetList .ds-btn').forEach(x => x.classList.toggle('active', x === btn));
    state.page = 1;
    state.paCategory = 'all';
    state.fCategory = 'all';
    state.fSubproduct = 'all';
    $('paCategory').value = 'all';
    $('fCategory').value = 'all';
    $('fSubproduct').value = 'all';
    closeMobileDrawer();
    fetchAll();
  };
});

document.querySelectorAll('[data-pach]').forEach(btn => {
  btn.onclick = () => {
    state.paChannel = btn.dataset.pach;
    document.querySelectorAll('[data-pach]').forEach(x => x.classList.toggle('active', x === btn));
    fetchProductAnalytics();
  };
});

document.querySelectorAll('#tab-products .opp-card[data-opp]').forEach(c => {
  c.onclick = () => {
    state.paOpp = c.dataset.opp;
    document.querySelectorAll('#tab-products .opp-card[data-opp]').forEach(x => x.classList.toggle('active', x === c));
    fetchProductAnalytics();
  };
});

$('paCategory').onchange = e => { state.paCategory = e.target.value; fetchProductAnalytics(); };
$('paSort').onchange = e => { state.paSort = e.target.value; fetchProductAnalytics(); };

$('jumpAffBtn').onclick = () => {
  state.fSellerType = 'BRAND';
  state.fLinkType = 'all';
  $('fSellerType').value = 'BRAND';
  $('fLinkType').value = 'all';
  state.page = 1;
  switchTab('explorer');
  renderExplorer();
};
$('jumpDirBtn').onclick = () => {
  state.fSellerType = 'RETAILER';
  state.fLinkType = 'all';
  $('fSellerType').value = 'RETAILER';
  $('fLinkType').value = 'all';
  state.page = 1;
  switchTab('explorer');
  renderExplorer();
};

document.querySelectorAll('[data-spot]').forEach(b => {
  b.onclick = () => {
    state.spotTab = b.dataset.spot;
    document.querySelectorAll('[data-spot]').forEach(x => x.classList.toggle('active', x === b));
    state.selectedSpotId = null;
    renderRadar();
  };
});

$('fSellerType').onchange = e => { state.fSellerType = e.target.value; state.page = 1; renderExplorer(); };
$('fLinkType').onchange = e => { state.fLinkType = e.target.value; state.page = 1; renderExplorer(); };
$('fCategory').onchange = e => { state.fCategory = e.target.value; state.page = 1; renderExplorer(); };
$('fSubproduct').onchange = e => { state.fSubproduct = e.target.value; state.page = 1; renderExplorer(); };
$('fMinDays').onchange = e => { state.fMinDays = Number(e.target.value || 0); state.page = 1; renderExplorer(); };
$('fSort').onchange = e => { state.fSort = e.target.value; state.page = 1; renderExplorer(); };
$('fUniquePage').onchange = e => { state.uniquePage = e.target.checked; state.page = 1; renderExplorer(); };

document.querySelectorAll('.vs-btn').forEach(b => {
  b.onclick = () => {
    state.viewMode = b.dataset.view;
    document.querySelectorAll('.vs-btn').forEach(x => x.classList.toggle('active', x === b));
    state.page = 1;
    renderExplorer();
  };
});

$('pgSellerType').onchange = e => { state.pgSellerType = e.target.value; state.pgPage = 1; renderPagesTab(); };
$('pgLinkType').onchange = e => { state.pgLinkType = e.target.value; state.pgPage = 1; renderPagesTab(); };
$('pgMinAds').onchange = e => { state.pgMinAds = Number(e.target.value || 1); state.pgPage = 1; renderPagesTab(); };
$('pgSort').onchange = e => { state.pgSort = e.target.value; state.pgPage = 1; renderPagesTab(); };

$('exportExcelBtn').onclick = () => {
  const csvEsc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  if (state.tab === 'products' && state.paData) {
    const prods = state.paData.products;
    const header = ['STT', 'Sản_Phẩm', 'Ngành_Hàng', 'Cơ_Hội', 'Số_Ads', 'Số_Fanpage', 'Ads_Brand', 'Ads_Bán_Lẻ', 'Ads_Trên_Page', 'Ads_Mới_30d', 'Mới_Pct', 'Win_60d_Pct', 'Chạy_TB_Ngày', 'Top_Fanpage'];
    const lines = [header.map(csvEsc).join(',')];
    prods.forEach((p, i) => {
      lines.push([
        i + 1, p.name, p.category, p.oppLabel, p.adsCount, p.pagesCount, p.brandCount || 0, p.retCount || 0, p.adsPerPage,
        p.newAds30d, p.newPct, p.winRate, p.avgDays, p.topPages.slice(0, 3).map(x => `${x.pn} (${x.adsCount})`).join(' | ')
      ].map(csvEsc).join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const aTag = document.createElement('a');
    aTag.href = url;
    aTag.download = `shopee-fb-phan-tich-san-pham-${prods.length}sp.csv`;
    aTag.click();
    URL.revokeObjectURL(url);
    toast(`Đã xuất phân tích ${prods.length} dòng sản phẩm!`);
    return;
  }

  const rows = getExplorerAds();
  const header = ['STT', 'Fanpage', 'Page_ID', 'Mô_Hình', 'Số_Shop_Shopee', 'Loại_Link_Shopee', 'Link_SP_Chuẩn', 'Link_Trong_Ad', 'Link_FB_Ads_Library', 'Ngành_Hàng', 'Sản_Phẩm', 'Số_Ngày_Chạy', 'Biến_Thể', 'Điểm_Win', 'Ngày_Bắt_Đầu', 'Format', 'CTA', 'Tiêu_Đề', 'Nội_Dung', 'Ad_ID'];
  const lines = [header.map(csvEsc).join(',')];
  rows.forEach((a, i) => {
    lines.push([
      i + 1, a.pn, a.pid, a.st === 'BRAND' ? 'Thương hiệu riêng' : 'Nhà bán lẻ / KOC', a.sc || 1, a.lt, a.ru || a.sl, a.sl, libAdUrl(a.id), a.cat, a.sub, a.d, a.v, a.ws, a.sd, a.fmt, a.cta, a.t, a.b.replace(/\r?\n/g, ' '), a.id
    ].map(csvEsc).join(','));
  });
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const aTag = document.createElement('a');
  aTag.href = url;
  aTag.download = `shopee-fb-ads-VN-${rows.length}ads.csv`;
  aTag.click();
  URL.revokeObjectURL(url);
  toast(`Đã xuất ${fmtNum(rows.length)} quảng cáo!`);
};

/* ============================================================================
   INIT
   ============================================================================ */
(async () => {
  const res = await fetch('./data/shopee-ads.json?v=20261215e');
  const payload = await res.json();
  RAW_META = payload.meta || {};
  ALL_ADS = payload.ads || [];
  ALL_PAGES = buildPageAggregates(ALL_ADS);

  $('dsAllBadge').textContent = fmtNum(ALL_ADS.length);
  $('dsAffBadge').textContent = fmtNum(ALL_ADS.filter(a => a.lt.includes('s.shopee.vn')).length);
  $('dsDirBadge').textContent = fmtNum(ALL_ADS.filter(a => a.lt === 'Shopee trực tiếp (shopee.vn)').length);
  $('dsShortBadge').textContent = fmtNum(ALL_ADS.filter(a => a.lt.includes('Shortlink')).length);

  const catCounts = {}, subCounts = {};
  for (const a of ALL_ADS) {
    catCounts[a.cat] = (catCounts[a.cat] || 0) + 1;
    subCounts[a.sub] = (subCounts[a.sub] || 0) + 1;
  }
  $('fCategory').innerHTML = '<option value="all">Ngành: Tất cả ngành hàng</option>' +
    Object.entries(catCounts).sort((a, b) => b[1] - a[1]).map(([n, c]) => `<option value="${esc(n)}">${esc(n)} (${fmtNum(c)})</option>`).join('');
  $('fSubproduct').innerHTML = '<option value="all">Sản phẩm: Tất cả mặt hàng</option>' +
    Object.entries(subCounts).sort((a, b) => b[1] - a[1]).map(([n, c]) => `<option value="${esc(n)}">${esc(n)} (${fmtNum(c)})</option>`).join('');

  fetchAll();
  switchTab('products');
})();
