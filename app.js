const state = {
  theme: localStorage.getItem('sas_theme') || 'dark',
  tab: 'overview',
  q: '',
  // Global/Overview filters
  ovType: 'all',
  ovQuick: 'all',
  // Pages tab
  pgLinkType: 'all',
  pgMinAds: 1,
  pgSort: 'ads',
  pgPage: 1,
  // Explorer tab
  eLinkType: 'all',
  eCategory: 'all',
  eProduct: 'all',
  eFormat: 'all',
  eMinDays: 0,
  eSort: 'win',
  ePage: 1,
  selectedAdId: null,
  // Products tab
  prClarity: 'named', // named | all
  prQuick: 'all',
  prCategory: 'all',
  prMinPages: 1,
  prMinAds: 1,
  prSort: 'pages',
  prPage: 1,
  selectedProdName: null,
};

let RAW_META = null;
let ALL_ADS = [];
let ALL_PAGES = [];
let ALL_PRODUCTS = [];

document.documentElement.setAttribute('data-theme', state.theme);
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtNum = v => Number(v || 0).toLocaleString('vi-VN');

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 2800);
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
  renderOverview();
  renderProductsTab();
};

function switchTab(tab) {
  state.tab = tab;
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `tab-${tab}`));
}
document.querySelectorAll('.nav-btn').forEach(b => {
  b.onclick = () => switchTab(b.dataset.tab);
});

function badgeClassForType(lt) {
  if (String(lt).includes('s.shopee.vn')) return 'b-aff';
  if (String(lt).includes('Shortlink')) return 'b-short';
  return 'b-direct';
}

function libAdUrl(id) {
  return `https://www.facebook.com/ads/library/?id=${encodeURIComponent(id)}`;
}

function libPageUrl(pid, fallbackAdId) {
  if (/^\d+$/.test(String(pid))) {
    return `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=VN&view_all_page_id=${pid}&search_type=page`;
  }
  return libAdUrl(fallbackAdId);
}

function buildPageAggregates(ads) {
  const map = new Map();
  for (const a of ads) {
    const key = a.pid || a.pn || a.id;
    let rec = map.get(key);
    if (!rec) {
      rec = {
        pid: a.pid,
        pn: a.pn || key,
        ads: [],
        adCount: 0,
        totalVariants: 0,
        maxDays: 0,
        bestScore: 0,
        bestAd: a,
        typeCounts: {},
        fmtCounts: {},
        ctaCounts: {},
      };
      map.set(key, rec);
    }
    rec.ads.push(a);
    rec.adCount++;
    rec.totalVariants += a.v;
    if (a.d > rec.maxDays) rec.maxDays = a.d;
    if (a.ws > rec.bestScore) {
      rec.bestScore = a.ws;
      rec.bestAd = a;
    }
    rec.typeCounts[a.lt] = (rec.typeCounts[a.lt] || 0) + 1;
    rec.fmtCounts[a.fmt] = (rec.fmtCounts[a.fmt] || 0) + 1;
    rec.ctaCounts[a.cta] = (rec.ctaCounts[a.cta] || 0) + 1;
  }
  const topKey = obj => Object.entries(obj).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
  return [...map.values()].map(r => ({
    pid: r.pid,
    pn: r.pn,
    adCount: r.adCount,
    totalVariants: r.totalVariants,
    maxDays: r.maxDays,
    bestScore: r.bestScore,
    topType: topKey(r.typeCounts),
    topFmt: topKey(r.fmtCounts),
    topCta: topKey(r.ctaCounts),
    sampleLink: r.bestAd.sl,
    sampleAdId: r.bestAd.id,
    sampleHook: r.bestAd.hk,
  }));
}

function matchSearch(a, q) {
  if (!q) return true;
  const hay = `${a.pn} ${a.pid} ${a.cat} ${a.sub} ${a.sl} ${a.t} ${a.b} ${a.id}`.toLowerCase();
  return hay.includes(q);
}

/* ============================================================================
   TAB 1: OVERVIEW & CHARTS
   ============================================================================ */
function getOverviewAds() {
  const q = state.q.toLowerCase();
  return ALL_ADS.filter(a => {
    if (state.ovType !== 'all' && a.lt !== state.ovType) return false;
    if (state.ovQuick === 'win' && a.d < 7 && a.v < 3) return false;
    if (state.ovQuick === 'aff' && !a.lt.includes('s.shopee.vn') && !a.lt.includes('Shortlink')) return false;
    if (state.ovQuick === 'video' && a.fmt !== 'VIDEO') return false;
    if (!matchSearch(a, q)) return false;
    return true;
  });
}

function renderOverview() {
  if (!ALL_ADS.length) return;
  const list = getOverviewAds();
  const pageSet = new Set(list.map(a => a.pid || a.pn));
  const winCount = list.filter(a => a.d >= 7 || a.v >= 3).length;
  const affCount = list.filter(a => a.lt.includes('s.shopee.vn') || a.lt.includes('Shortlink')).length;
  const videoCount = list.filter(a => a.fmt === 'VIDEO').length;
  const avgDays = list.length ? (list.reduce((s, a) => s + a.d, 0) / list.length).toFixed(1) : 0;
  const avgVar = list.length ? (list.reduce((s, a) => s + a.v, 0) / list.length).toFixed(1) : 0;

  $('navOverviewBadge').textContent = fmtNum(list.length);
  $('ovScopeLabel').textContent = `Khu vực Việt Nam • ${RAW_META?.date || ''} • ${state.ovType === 'all' ? 'Tất cả link Shopee' : state.ovType}`;
  $('ovTotalAds').textContent = fmtNum(list.length);
  $('ovTotalPages').textContent = fmtNum(pageSet.size);
  $('ovAvgSub').textContent = `TB ${avgDays} ngày chạy • ${avgVar} biến thể/ad`;
  $('ovWinAds').textContent = fmtNum(winCount);
  $('ovAffAds').textContent = fmtNum(affCount);
  $('ovVideoAds').textContent = fmtNum(videoCount);
  $('ovVideoPct').textContent = `${list.length ? ((videoCount / list.length) * 100).toFixed(1) : 0}% tổng ads`;

  const sorted = [...list].sort((a, b) => b.ws - a.ws || b.d - a.d || b.v - a.v);
  renderAdsMatrix(sorted.slice(0, 160));
  renderOverviewBars(list);
}

function renderAdsMatrix(pts) {
  const svg = $('adsMatrixSvg');
  const tooltip = $('adsMatrixTooltip');
  const W = 1000, H = 340, padL = 62, padR = 28, padT = 44, padB = 40;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const isLight = state.theme === 'light';
  const gridColor = isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.08)';
  const labelColor = isLight ? '#475569' : '#94A3B8';

  if (!pts.length) {
    svg.innerHTML = `<text x="500" y="165" text-anchor="middle" fill="${labelColor}" font-size="14">Không có quảng cáo phù hợp để vẽ biểu đồ.</text>`;
    return;
  }

  const maxDays = Math.max(30, ...pts.map(p => p.d));
  const maxVar = Math.max(5, ...pts.map(p => p.v));
  const xOf = d => padL + (Math.sqrt(Math.max(0, d)) / Math.sqrt(maxDays)) * plotW;
  const yOf = v => padT + (1 - Math.sqrt(Math.max(1, v)) / Math.sqrt(maxVar)) * plotH;
  const midX = xOf(Math.min(30, maxDays * 0.45));
  const midY = yOf(Math.min(3, maxVar * 0.5));

  let html = `
    <rect x="${midX}" y="${padT}" width="${Math.max(0, padL + plotW - midX)}" height="${Math.max(0, midY - padT)}" fill="rgba(16,185,129,0.07)" />
    <line x1="${midX}" y1="${padT}" x2="${midX}" y2="${padT + plotH}" stroke="${gridColor}" stroke-dasharray="5,5" stroke-width="1.5" />
    <line x1="${padL}" y1="${midY}" x2="${padL + plotW}" y2="${midY}" stroke="${gridColor}" stroke-dasharray="5,5" stroke-width="1.5" />
    <text x="${padL + plotW - 8}" y="18" text-anchor="end" fill="#10B981" font-size="11.5" font-weight="800">🏆 AD THẮNG: CHẠY LÂU (&ge;30 NGÀY) • NHIỀU BIẾN THỂ</text>
    <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="${labelColor}" stroke-opacity="0.4" />
    <line x1="${padL}" y1="${padT + plotH}" x2="${padL + plotW}" y2="${padT + plotH}" stroke="${labelColor}" stroke-opacity="0.4" />
    <text x="${padL - 8}" y="${padT + 10}" text-anchor="end" fill="${labelColor}" font-size="10.5">${maxVar} biến thể</text>
    <text x="${padL - 8}" y="${padT + plotH}" text-anchor="end" fill="${labelColor}" font-size="10.5">1</text>
    <text x="${padL + plotW / 2}" y="${H - 10}" text-anchor="middle" fill="${labelColor}" font-size="11.5" font-weight="600">Số Ngày Chạy (1 → ${fmtNum(maxDays)} ngày) • Bấm vào bong bóng để mở chi tiết →</text>
  `;

  const placedLabels = [];
  const labelCands = [];
  for (const p of pts) {
    const cx = xOf(p.d);
    const cy = yOf(p.v);
    const r = Math.max(5.5, Math.min(18, 5 + Math.sqrt(p.ws) * 0.45));
    const col = p.lt.includes('s.shopee.vn') ? '#F97316' : (p.lt.includes('Shortlink') ? '#38BDF8' : '#10B981');
    const isSel = p.id === state.selectedAdId;
    html += `<circle class="matrix-bubble" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}"
      fill="${col}" fill-opacity="${isSel ? '0.96' : '0.72'}"
      stroke="${isSel ? '#FFFFFF' : col}" stroke-width="${isSel ? '2.5' : '1.1'}"
      data-aid="${esc(p.id)}"></circle>`;
    labelCands.push({ p, cx, cy, r, isSel, prio: isSel ? 9e12 : p.ws });
  }

  labelCands.sort((a, b) => b.prio - a.prio);
  for (const item of labelCands) {
    const lbl = item.p.pn.slice(0, 18);
    const lx = item.cx;
    const ly = Math.max(30, item.cy - item.r - 5);
    const hw = lbl.length * 3.1 + 10;
    const overlap = placedLabels.some(b => Math.abs(lx - b.x) < (hw + b.w) && Math.abs(ly - b.y) < 15);
    if (!overlap && placedLabels.length < 14) {
      placedLabels.push({ x: lx, y: ly, w: hw });
      html += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" fill="${isLight ? '#0F172A' : '#E2E8F0'}" font-size="10.5" font-weight="${item.isSel ? '800' : '600'}" style="pointer-events:none">${esc(lbl)}</text>`;
    }
  }
  svg.innerHTML = html;

  svg.querySelectorAll('.matrix-bubble').forEach(el => {
    const aid = el.dataset.aid;
    const ad = pts.find(x => x.id === aid);
    el.onmouseenter = () => {
      if (!ad) return;
      tooltip.style.display = 'block';
      tooltip.innerHTML = `<strong>${esc(ad.pn)}</strong> (${esc(ad.lt)})<br/>
        • Ngành: <strong>${esc(ad.cat)}</strong><br/>
        • Chạy: <strong style="color:#FBBF24">${ad.d} ngày</strong> | Biến thể: <strong style="color:#38BDF8">${ad.v}</strong> | Win: <strong>${ad.ws}</strong><br/>
        • ${esc(ad.hk.slice(0, 80))}`;
    };
    el.onmousemove = e => {
      const rect = svg.parentElement.getBoundingClientRect();
      tooltip.style.left = Math.min(rect.width - 315, Math.max(8, e.clientX - rect.left + 12)) + 'px';
      tooltip.style.top = Math.max(8, e.clientY - rect.top - 78) + 'px';
    };
    el.onmouseleave = () => { tooltip.style.display = 'none'; };
    el.onclick = () => {
      state.selectedAdId = aid;
      state.eLinkType = 'all';
      state.eCategory = 'all';
      state.eFormat = 'all';
      state.eMinDays = 0;
      state.q = ad.pn;
      $('globalSearch').value = ad.pn;
      $('eLinkType').value = 'all';
      $('eCategory').value = 'all';
      $('eFormat').value = 'all';
      $('eMinDays').value = '0';
      state.ePage = 1;
      switchTab('explorer');
      renderExplorer();
    };
  });
}

function renderOverviewBars(list) {
  const pgs = buildPageAggregates(list).sort((a, b) => b.adCount - a.adCount || b.totalVariants - a.totalVariants).slice(0, 12);
  $('ovTopPagesMeta').textContent = `${fmtNum(new Set(list.map(a => a.pid || a.pn)).size)} Fanpage`;
  const maxPg = Math.max(1, ...pgs.map(p => p.adCount));
  $('ovTopPagesBars').innerHTML = pgs.map((p, idx) => {
    const w = Math.max(6, Math.round((p.adCount / maxPg) * 100));
    return `
      <div class="dual-bar-row" data-ovpage="${esc(p.pn)}">
        <div class="db-top-line">
          <div class="db-left"><span class="db-rank">#${idx + 1}</span><span class="db-name" title="${esc(p.pn)}">${esc(p.pn)}</span></div>
          <div class="db-right"><span class="db-metrics"><strong>${p.adCount}</strong> ads • max ${p.maxDays}d</span><span class="badge ${badgeClassForType(p.topType)}">${esc(p.topType.split(' ')[0])}</span></div>
        </div>
        <div class="db-tracks"><div class="db-track-row"><div class="db-track"><div class="db-fill-ads" style="width:${w}%"></div></div><div class="db-num">${p.totalVariants} var</div></div></div>
      </div>
    `;
  }).join('') || '<div style="padding:16px;color:var(--text-dim)">Không có dữ liệu</div>';

  $('ovTopPagesBars').querySelectorAll('[data-ovpage]').forEach(el => {
    el.onclick = () => filterExplorerByPage(el.dataset.ovpage);
  });

  const catMap = {};
  const fmtMap = {};
  const ctaMap = {};
  for (const a of list) {
    catMap[a.cat] = (catMap[a.cat] || 0) + 1;
    fmtMap[a.fmt] = (fmtMap[a.fmt] || 0) + 1;
    ctaMap[a.cta] = (ctaMap[a.cta] || 0) + 1;
  }
  const cats = Object.entries(catMap).sort((a, b) => b[1] - a[1]).slice(0, 12);
  $('ovCatMeta').textContent = `${Object.keys(catMap).length} ngành`;
  const maxCat = Math.max(1, ...cats.map(c => c[1]));
  $('ovCatBars').innerHTML = cats.map(([name, cnt], idx) => {
    const w = Math.max(6, Math.round((cnt / maxCat) * 100));
    return `
      <div class="dual-bar-row" data-ovcat="${esc(name)}">
        <div class="db-top-line">
          <div class="db-left"><span class="db-rank">#${idx + 1}</span><span class="db-name" title="${esc(name)}">${esc(name)}</span></div>
          <div class="db-right"><span class="db-metrics"><strong>${fmtNum(cnt)}</strong> ads (${((cnt / Math.max(1, list.length)) * 100).toFixed(1)}%)</span></div>
        </div>
        <div class="db-tracks"><div class="db-track-row"><div class="db-track"><div class="db-fill-pages" style="width:${w}%"></div></div></div></div>
      </div>
    `;
  }).join('');
  $('ovCatBars').querySelectorAll('[data-ovcat]').forEach(el => {
    el.onclick = () => {
      state.eCategory = el.dataset.ovcat;
      $('eCategory').value = state.eCategory;
      state.ePage = 1;
      switchTab('explorer');
      renderExplorer();
    };
  });

  const fmts = Object.entries(fmtMap).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const maxFmt = Math.max(1, ...fmts.map(x => x[1]));
  $('ovFormatBars').innerHTML = fmts.map(([name, cnt], idx) => {
    const w = Math.max(6, Math.round((cnt / maxFmt) * 100));
    return `
      <div class="dual-bar-row" data-ovfmt="${esc(name)}">
        <div class="db-top-line">
          <div class="db-left"><span class="db-rank">#${idx + 1}</span><span class="db-name">${esc(name)}</span></div>
          <div class="db-right"><span class="db-metrics"><strong>${fmtNum(cnt)}</strong> ads (${((cnt / Math.max(1, list.length)) * 100).toFixed(1)}%)</span></div>
        </div>
        <div class="db-tracks"><div class="db-track-row"><div class="db-track"><div class="db-fill-ads" style="width:${w}%;background:linear-gradient(90deg,#F59E0B,#EA580C)"></div></div></div></div>
      </div>
    `;
  }).join('');
  $('ovFormatBars').querySelectorAll('[data-ovfmt]').forEach(el => {
    el.onclick = () => {
      state.eFormat = el.dataset.ovfmt;
      $('eFormat').value = state.eFormat;
      state.ePage = 1;
      switchTab('explorer');
      renderExplorer();
    };
  });

  const ctas = Object.entries(ctaMap).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const maxCta = Math.max(1, ...ctas.map(x => x[1]));
  $('ovCtaBars').innerHTML = ctas.map(([name, cnt], idx) => {
    const w = Math.max(6, Math.round((cnt / maxCta) * 100));
    return `
      <div class="dual-bar-row">
        <div class="db-top-line">
          <div class="db-left"><span class="db-rank">#${idx + 1}</span><span class="db-name">${esc(name)}</span></div>
          <div class="db-right"><span class="db-metrics"><strong>${fmtNum(cnt)}</strong> ads (${((cnt / Math.max(1, list.length)) * 100).toFixed(1)}%)</span></div>
        </div>
        <div class="db-tracks"><div class="db-track-row"><div class="db-track"><div class="db-fill-pages" style="width:${w}%;background:linear-gradient(90deg,#38BDF8,#6366F1)"></div></div></div></div>
      </div>
    `;
  }).join('');
}

function filterExplorerByPage(pageName) {
  state.q = pageName;
  $('globalSearch').value = pageName;
  state.ePage = 1;
  switchTab('explorer');
  renderExplorer();
}

/* ============================================================================
   TAB 2: FANPAGE RANKING
   ============================================================================ */
function renderPagesTab() {
  const q = state.q.toLowerCase();
  const filtered = ALL_PAGES.filter(p => {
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

  $('pgTbody').innerHTML = items.map((p, idx) => {
    const rank = (state.pgPage - 1) * limit + idx + 1;
    return `
      <tr>
        <td style="font-weight:700;color:var(--text-dim)">${rank}</td>
        <td>
          <div style="font-weight:700;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(p.pn)}">${esc(p.pn)}</div>
          <div style="font-size:11px;color:var(--text-dim)">ID: ${esc(p.pid || '-')}</div>
        </td>
        <td style="font-weight:800;color:#FBBF24">${fmtNum(p.adCount)}</td>
        <td style="font-weight:700;color:#38BDF8">${fmtNum(p.totalVariants)}</td>
        <td style="font-weight:700;color:#34D399">${p.maxDays} ngày</td>
        <td><span class="badge ${badgeClassForType(p.topType)}">${esc(p.topType)}</span></td>
        <td style="font-size:11.5px">${esc(p.topFmt)}<br/><span style="color:var(--text-dim)">${esc(p.topCta)}</span></td>
        <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
          ${p.sampleLink ? `<a href="${esc(p.sampleLink)}" target="_blank" rel="noopener" style="color:#38BDF8;text-decoration:none">${esc(p.sampleLink)}</a>` : '-'}
        </td>
        <td style="white-space:nowrap">
          <button class="btn btn-primary btn-sm" data-filterpg="${esc(p.pn)}">📦 Xem Ads</button>
          <a class="btn btn-ghost btn-sm" href="${esc(libPageUrl(p.pid, p.sampleAdId))}" target="_blank" rel="noopener" style="text-decoration:none">↗ FB</a>
        </td>
      </tr>
    `;
  }).join('') || '<tr><td colspan="9" style="text-align:center;padding:28px;color:var(--text-dim)">Không có Fanpage phù hợp.</td></tr>';

  $('pgTbody').querySelectorAll('[data-filterpg]').forEach(btn => {
    btn.onclick = () => filterExplorerByPage(btn.dataset.filterpg);
  });
}

/* ============================================================================
   TAB 3: EXPLORER
   ============================================================================ */
function getExplorerAds() {
  const q = state.q.toLowerCase();
  const filtered = ALL_ADS.filter(a => {
    if (state.eLinkType !== 'all' && a.lt !== state.eLinkType) return false;
    if (state.eCategory !== 'all' && a.cat !== state.eCategory) return false;
    if (state.eProduct !== 'all' && a.sub !== state.eProduct) return false;
    if (state.eFormat !== 'all' && a.fmt !== state.eFormat) return false;
    if (state.eMinDays > 0 && a.d < state.eMinDays) return false;
    if (!matchSearch(a, q)) return false;
    return true;
  });
  filtered.sort((a, b) => {
    if (state.eSort === 'days') return b.d - a.d || b.v - a.v;
    if (state.eSort === 'variants') return b.v - a.v || b.d - a.d;
    if (state.eSort === 'newest') return String(b.sd).localeCompare(String(a.sd)) || b.v - a.v;
    return b.ws - a.ws || b.d - a.d;
  });
  return filtered;
}

function renderExplorer() {
  const sorted = getExplorerAds();
  $('navExpBadge').textContent = fmtNum(ALL_ADS.length);
  const limit = 48;
  const totalPages = Math.max(1, Math.ceil(sorted.length / limit));
  if (state.ePage > totalPages) state.ePage = 1;
  const items = sorted.slice((state.ePage - 1) * limit, state.ePage * limit);

  $('expCountText').textContent = `Hiển thị ${items.length} / ${fmtNum(sorted.length)} quảng cáo (Trang ${state.ePage}/${totalPages})`;
  renderPager($('expPager'), state.ePage, totalPages, p => { state.ePage = p; renderExplorer(); });

  if (!items.length) {
    $('expTbody').innerHTML = '<tr><td colspan="7" style="text-align:center;padding:28px;color:var(--text-dim)">Không có quảng cáo khớp bộ lọc.</td></tr>';
    renderAdInspector(null);
    return;
  }

  const active = items.find(x => x.id === state.selectedAdId) || items[0];
  state.selectedAdId = active.id;

  $('expTbody').innerHTML = items.map((a, idx) => {
    const rank = (state.ePage - 1) * limit + idx + 1;
    return `
      <tr class="${a.id === active.id ? 'selected' : ''}" data-adid="${esc(a.id)}">
        <td style="font-weight:700;color:var(--text-dim)">${rank}</td>
        <td>
          <div style="font-weight:700;max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(a.pn)}">${esc(a.pn)}</div>
          <div style="font-size:11px;color:var(--text-dim);max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(a.hk)}</div>
        </td>
        <td style="font-size:11.5px;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(a.cat)}">${esc(a.cat)}</td>
        <td><span class="badge ${badgeClassForType(a.lt)}">${esc(a.lt)}</span></td>
        <td style="font-weight:800;color:#FBBF24">${a.d} ngày<br/><span style="font-size:10.5px;color:var(--text-dim);font-weight:400">${esc(a.sd)}</span></td>
        <td style="font-weight:800;color:#38BDF8">${a.v}</td>
        <td style="font-size:11.5px">${esc(a.fmt)}<br/><span style="color:var(--text-dim)">${esc(a.cta)}</span></td>
      </tr>
    `;
  }).join('');

  $('expTbody').querySelectorAll('tr[data-adid]').forEach(tr => {
    tr.onclick = () => {
      state.selectedAdId = tr.dataset.adid;
      renderExplorer();
    };
  });

  renderAdInspector(active);
}

function renderAdInspector(a) {
  const box = $('expInspector');
  if (!a) {
    box.innerHTML = '<div class="inspector-empty">Chọn một quảng cáo để xem đầy đủ nội dung &amp; link Shopee.</div>';
    return;
  }
  box.innerHTML = `
    <div style="border-bottom:1px solid var(--border);padding-bottom:10px">
      <span class="badge ${badgeClassForType(a.lt)}">${esc(a.lt)}</span>
      <div style="font-size:16px;font-weight:800;margin-top:6px">${esc(a.pn)}</div>
      <div style="font-size:12px;color:var(--text-dim);margin-top:2px">${esc(a.cat)} • ${esc(a.sub)}</div>
    </div>

    <div class="ins-stats" style="grid-template-columns:repeat(2,1fr)">
      <div class="ins-stat"><b class="text-amber">${a.d} ngày</b><span>Thời gian chạy (${esc(a.sd)})</span></div>
      <div class="ins-stat"><b style="color:#38BDF8">${a.v}</b><span>Biến thể / Win ${a.ws}</span></div>
      <div class="ins-stat"><b>${esc(a.fmt)}</b><span>Định dạng</span></div>
      <div class="ins-stat"><b class="text-green">${esc(a.cta)}</b><span>CTA</span></div>
    </div>

    <div class="ins-box">
      <div class="ins-lbl">Link Shopee Trong Ad</div>
      <div class="ins-text" style="font-size:12px;word-break:break-all">
        ${a.sl ? `<a href="${esc(a.sl)}" target="_blank" rel="noopener" style="color:#38BDF8">${esc(a.sl)}</a>` : 'Không có URL trực tiếp'}
        ${a.lu ? `<div style="margin-top:4px;color:var(--text-dim)">Link đích: <a href="${esc(a.lu)}" target="_blank" rel="noopener" style="color:#A5B4FC">${esc(a.lu)}</a></div>` : ''}
      </div>
    </div>

    <div class="ins-box">
      <div class="ins-lbl">Tiêu Đề &amp; Nội Dung Quảng Cáo</div>
      <div class="ins-text" style="font-size:12px;max-height:220px;overflow-y:auto;white-space:pre-wrap">${a.t ? `<strong>${esc(a.t)}</strong>\n\n` : ''}${esc(a.b || '(Không có nội dung text)')}</div>
    </div>

    <div class="ins-actions" style="flex-wrap:wrap">
      <a class="btn btn-primary btn-sm" href="${esc(libAdUrl(a.id))}" target="_blank" rel="noopener" style="text-decoration:none">↗ Xem Ad trên FB</a>
      <button class="btn btn-ghost btn-sm" id="insCopyShopee">📋 Copy Link Shopee</button>
      <button class="btn btn-ghost btn-sm" id="insFilterPage" style="width:100%">👤 Lọc Toàn Bộ Ads Của Page Này</button>
    </div>
  `;

  $('insCopyShopee').onclick = async () => {
    try {
      await navigator.clipboard.writeText(a.sl || a.lu || '');
      toast('Đã copy link Shopee!');
    } catch {
      toast(a.sl || 'Không có link');
    }
  };
  $('insFilterPage').onclick = () => filterExplorerByPage(a.pn);
}

/* ============================================================================
   TAB 4: LỌC SẢN PHẨM (SỐ FANPAGE & SỐ ADS CHẠY)
   ============================================================================ */
const UNNAMED_PRODUCTS = new Set([
  'Sản Phẩm Tiện Ích Khác',
  'Chỉ Gắn Link Shopee (Ẩn Tên SP)',
]);

function buildProductAggregates(ads) {
  const map = new Map();
  for (const a of ads) {
    const key = a.sub || 'Sản Phẩm Tiện Ích Khác';
    let rec = map.get(key);
    if (!rec) {
      rec = {
        name: key,
        cat: a.cat,
        isNamed: !UNNAMED_PRODUCTS.has(key),
        ads: [],
        pagesMap: new Map(),
        adCount: 0,
        totalVariants: 0,
        maxDays: 0,
        affCount: 0,
        directCount: 0,
        catCounts: {},
      };
      map.set(key, rec);
    }
    rec.ads.push(a);
    rec.adCount++;
    rec.totalVariants += a.v;
    if (a.d > rec.maxDays) rec.maxDays = a.d;
    if (a.lt.includes('s.shopee.vn') || a.lt.includes('Shortlink')) rec.affCount++;
    else rec.directCount++;
    rec.catCounts[a.cat] = (rec.catCounts[a.cat] || 0) + 1;

    const pkey = a.pid || a.pn || a.id;
    let pg = rec.pagesMap.get(pkey);
    if (!pg) {
      pg = { pid: a.pid, pn: a.pn || pkey, adCount: 0, variants: 0, maxDays: 0, sampleAdId: a.id, sampleLink: a.sl };
      rec.pagesMap.set(pkey, pg);
    }
    pg.adCount++;
    pg.variants += a.v;
    if (a.d > pg.maxDays) pg.maxDays = a.d;
  }

  return [...map.values()].map(r => {
    const mainCat = Object.entries(r.catCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || r.cat;
    const pages = [...r.pagesMap.values()].sort((a, b) => b.adCount - a.adCount || b.variants - a.variants);
    const topAds = [...r.ads].sort((a, b) => b.ws - a.ws || b.d - a.d).slice(0, 6);
    const affPct = Math.round((r.affCount / Math.max(1, r.adCount)) * 100);
    const directPct = 100 - affPct;
    return {
      name: r.name,
      cat: mainCat,
      isNamed: r.isNamed,
      pageCount: pages.length,
      adCount: r.adCount,
      totalVariants: r.totalVariants,
      maxDays: r.maxDays,
      affCount: r.affCount,
      directCount: r.directCount,
      affPct,
      directPct,
      topPages: pages.slice(0, 8),
      topAds,
      sampleLink: topAds[0]?.sl || '',
    };
  });
}

function getFilteredProducts() {
  const q = state.q.toLowerCase();
  const filtered = ALL_PRODUCTS.filter(pr => {
    if (state.prClarity === 'named' && !pr.isNamed) return false;
    if (state.prCategory !== 'all' && pr.cat !== state.prCategory) return false;
    if (pr.pageCount < state.prMinPages) return false;
    if (pr.adCount < state.prMinAds) return false;
    if (state.ovType !== 'all') {
      // Respect sidebar quick link filter if active
      if (state.ovType.includes('s.shopee.vn') || state.ovType.includes('Shortlink')) {
        if (pr.affCount === 0) return false;
      } else if (pr.directCount === 0) {
        return false;
      }
    }
    if (state.prQuick === 'hot_pages' && pr.pageCount < 10) return false;
    if (state.prQuick === 'aff_heavy' && pr.affPct < 60) return false;
    if (state.prQuick === 'direct_heavy' && pr.directPct < 60) return false;
    if (q) {
      const hay = `${pr.name} ${pr.cat} ${pr.topPages.map(p => p.pn).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    if (state.prSort === 'ads') return b.adCount - a.adCount || b.pageCount - a.pageCount;
    if (state.prSort === 'variants') return b.totalVariants - a.totalVariants || b.pageCount - a.pageCount;
    if (state.prSort === 'aff') return b.affPct - a.affPct || b.pageCount - a.pageCount;
    if (state.prSort === 'days') return b.maxDays - a.maxDays || b.pageCount - a.pageCount;
    return b.pageCount - a.pageCount || b.adCount - a.adCount;
  });
  return filtered;
}

function renderProductsTab() {
  if (!ALL_PRODUCTS.length) return;
  const namedCount = ALL_PRODUCTS.filter(p => p.isNamed).length;
  $('navProdBadge').textContent = fmtNum(namedCount);

  const list = getFilteredProducts();
  const totAds = list.reduce((s, p) => s + p.adCount, 0);
  const uniqPages = new Set();
  list.forEach(pr => pr.topPages.forEach(pg => uniqPages.add(pg.pid || pg.pn)));
  const avgAds = list.length ? Math.round(totAds / list.length) : 0;

  $('prTotProds').textContent = fmtNum(list.length);
  $('prTotAds').textContent = fmtNum(totAds);
  $('prTotSub').textContent = `TB ${fmtNum(avgAds)} Ads/dòng SP`;
  $('prHotPages').textContent = fmtNum(list.filter(p => p.pageCount >= 10).length);
  $('prAffHeavy').textContent = fmtNum(list.filter(p => p.affPct >= 60).length);
  $('prDirHeavy').textContent = fmtNum(list.filter(p => p.directPct >= 60).length);

  renderProdMatrix(list.slice(0, 80));
  renderProdDualCharts(list);

  const limit = 30;
  const totalPages = Math.max(1, Math.ceil(list.length / limit));
  if (state.prPage > totalPages) state.prPage = 1;
  const items = list.slice((state.prPage - 1) * limit, state.prPage * limit);

  $('prCountText').textContent = `Hiển thị ${items.length} / ${fmtNum(list.length)} dòng sản phẩm (Trang ${state.prPage}/${totalPages})`;
  renderPager($('prPager'), state.prPage, totalPages, p => { state.prPage = p; renderProductsTab(); });

  if (!items.length) {
    $('prTbody').innerHTML = '<tr><td colspan="7" style="text-align:center;padding:28px;color:var(--text-dim)">Không có sản phẩm khớp bộ lọc.</td></tr>';
    renderProductInspector(null);
    return;
  }

  const active = list.find(x => x.name === state.selectedProdName) || items[0];
  state.selectedProdName = active.name;

  $('prTbody').innerHTML = items.map((pr, idx) => {
    const rank = (state.prPage - 1) * limit + idx + 1;
    return `
      <tr class="${pr.name === active.name ? 'selected' : ''}" data-prname="${esc(pr.name)}">
        <td style="font-weight:700;color:var(--text-dim)">${rank}</td>
        <td>
          <div style="font-weight:700;max-width:250px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(pr.name)}">${esc(pr.name)}</div>
          <div style="font-size:11px;color:var(--text-dim)">${esc(pr.cat)}</div>
        </td>
        <td style="font-weight:800;color:#34D399">${fmtNum(pr.pageCount)} Page</td>
        <td style="font-weight:800;color:#FBBF24">${fmtNum(pr.adCount)} Ads</td>
        <td style="font-weight:700;color:#38BDF8">${fmtNum(pr.totalVariants)}</td>
        <td>${pr.maxDays} ngày</td>
        <td>
          <span class="badge ${pr.affPct >= 60 ? 'b-aff' : (pr.directPct >= 60 ? 'b-direct' : 'b-short')}">
            Aff ${pr.affPct}% / Shop ${pr.directPct}%
          </span>
        </td>
      </tr>
    `;
  }).join('');

  $('prTbody').querySelectorAll('tr[data-prname]').forEach(tr => {
    tr.onclick = () => {
      state.selectedProdName = tr.dataset.prname;
      renderProductsTab();
    };
  });

  renderProductInspector(active);
}

function renderProdMatrix(pts) {
  const svg = $('prodMatrixSvg');
  const tooltip = $('prodMatrixTooltip');
  if (!svg || !tooltip) return;
  const W = 1000, H = 345, padL = 62, padR = 28, padT = 44, padB = 40;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const isLight = state.theme === 'light';
  const gridColor = isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.08)';
  const labelColor = isLight ? '#475569' : '#94A3B8';

  if (!pts.length) {
    svg.innerHTML = `<text x="500" y="165" text-anchor="middle" fill="${labelColor}" font-size="14">Không có sản phẩm nào phù hợp để vẽ biểu đồ.</text>`;
    return;
  }

  const maxPages = Math.max(10, ...pts.map(p => p.pageCount));
  const maxAds = Math.max(10, ...pts.map(p => p.adCount));
  const xOf = pc => padL + (Math.sqrt(Math.max(0, pc)) / Math.sqrt(maxPages)) * plotW;
  const yOf = ac => padT + (1 - Math.sqrt(Math.max(0, ac)) / Math.sqrt(maxAds)) * plotH;
  const midX = xOf(Math.min(20, maxPages * 0.45));
  const midY = yOf(Math.min(40, maxAds * 0.45));

  let html = `
    <rect x="${midX}" y="${padT}" width="${Math.max(0, padL + plotW - midX)}" height="${Math.max(0, midY - padT)}" fill="rgba(16,185,129,0.07)" />
    <line x1="${midX}" y1="${padT}" x2="${midX}" y2="${padT + plotH}" stroke="${gridColor}" stroke-dasharray="5,5" stroke-width="1.5" />
    <line x1="${padL}" y1="${midY}" x2="${padL + plotW}" y2="${midY}" stroke="${gridColor}" stroke-dasharray="5,5" stroke-width="1.5" />
    <text x="${padL + plotW - 8}" y="18" text-anchor="end" fill="#10B981" font-size="11.5" font-weight="800">🔥 SẢN PHẨM HOT: NHIỀU FANPAGE &amp; NHIỀU ADS</text>
    <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="${labelColor}" stroke-opacity="0.4" />
    <line x1="${padL}" y1="${padT + plotH}" x2="${padL + plotW}" y2="${padT + plotH}" stroke="${labelColor}" stroke-opacity="0.4" />
    <text x="${padL - 8}" y="${padT + 10}" text-anchor="end" fill="${labelColor}" font-size="10.5">${fmtNum(maxAds)} ads</text>
    <text x="${padL - 8}" y="${padT + plotH}" text-anchor="end" fill="${labelColor}" font-size="10.5">1</text>
    <text x="${padL + plotW / 2}" y="${H - 10}" text-anchor="middle" fill="${labelColor}" font-size="11.5" font-weight="600">Số Fanpage Cùng Chạy (1 → ${fmtNum(maxPages)} Fanpage) • Độ to bong bóng = Tổng biến thể →</text>
  `;

  const placedLabels = [];
  const labelCands = [];
  for (const p of pts) {
    const cx = xOf(p.pageCount);
    const cy = yOf(p.adCount);
    const r = Math.max(7, Math.min(24, 6 + Math.sqrt(p.totalVariants) * 0.5));
    const col = p.affPct >= 60 ? '#F97316' : (p.directPct >= 60 ? '#10B981' : '#38BDF8');
    const isSel = p.name === state.selectedProdName;
    html += `<circle class="matrix-bubble" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}"
      fill="${col}" fill-opacity="${isSel ? '0.96' : '0.74'}"
      stroke="${isSel ? '#FFFFFF' : col}" stroke-width="${isSel ? '2.5' : '1.2'}"
      data-prbid="${esc(p.name)}"></circle>`;
    labelCands.push({ p, cx, cy, r, isSel, prio: isSel ? 9e12 : (p.pageCount * 10 + p.adCount) });
  }

  labelCands.sort((a, b) => b.prio - a.prio);
  for (const item of labelCands) {
    const lbl = item.p.name.slice(0, 20);
    const lx = item.cx;
    const ly = Math.max(30, item.cy - item.r - 5);
    const hw = lbl.length * 3.1 + 10;
    const overlap = placedLabels.some(b => Math.abs(lx - b.x) < (hw + b.w) && Math.abs(ly - b.y) < 15);
    if (!overlap && placedLabels.length < 14) {
      placedLabels.push({ x: lx, y: ly, w: hw });
      html += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" fill="${isLight ? '#0F172A' : '#E2E8F0'}" font-size="10.5" font-weight="${item.isSel ? '800' : '600'}" style="pointer-events:none">${esc(lbl)}</text>`;
    }
  }
  svg.innerHTML = html;

  svg.querySelectorAll('.matrix-bubble').forEach(el => {
    const name = el.dataset.prbid;
    const pr = pts.find(x => x.name === name);
    el.onmouseenter = () => {
      if (!pr) return;
      tooltip.style.display = 'block';
      tooltip.innerHTML = `<strong>${esc(pr.name)}</strong><br/>
        • Ngành: <strong>${esc(pr.cat)}</strong><br/>
        • Số Fanpage chạy: <strong style="color:#34D399">${fmtNum(pr.pageCount)} Page</strong><br/>
        • Số Ads đang chạy: <strong style="color:#FBBF24">${fmtNum(pr.adCount)} Ads</strong> (${fmtNum(pr.totalVariants)} biến thể)<br/>
        • Affiliate: <strong>${pr.affPct}%</strong> | Shop trực tiếp: <strong>${pr.directPct}%</strong>`;
    };
    el.onmousemove = e => {
      const rect = svg.parentElement.getBoundingClientRect();
      tooltip.style.left = Math.min(rect.width - 310, Math.max(8, e.clientX - rect.left + 12)) + 'px';
      tooltip.style.top = Math.max(8, e.clientY - rect.top - 78) + 'px';
    };
    el.onmouseleave = () => { tooltip.style.display = 'none'; };
    el.onclick = () => {
      state.selectedProdName = name;
      renderProductsTab();
    };
  });
}

function renderProdDualCharts(list) {
  const tops = list.slice(0, 15);
  $('prTopBarsMeta').textContent = `Top ${tops.length} / ${list.length}`;
  const maxAds = Math.max(1, ...tops.map(x => x.adCount));
  const maxPgs = Math.max(1, ...tops.map(x => x.pageCount));

  $('prodTopDualBars').innerHTML = tops.map((pr, idx) => {
    const aW = Math.max(5, Math.round((pr.adCount / maxAds) * 100));
    const pW = Math.max(5, Math.round((pr.pageCount / maxPgs) * 100));
    const isSel = pr.name === state.selectedProdName;
    return `
      <div class="dual-bar-row ${isSel ? 'selected' : ''}" data-prtop="${esc(pr.name)}">
        <div class="db-top-line">
          <div class="db-left"><span class="db-rank">#${idx + 1}</span><span class="db-name" title="${esc(pr.name)}">${esc(pr.name)}</span></div>
          <div class="db-right"><span class="db-metrics">${esc(pr.cat.split('&')[0].trim())}</span><span class="badge ${pr.affPct >= 60 ? 'b-aff' : 'b-direct'}">Aff ${pr.affPct}%</span></div>
        </div>
        <div class="db-tracks">
          <div class="db-track-row">
            <div class="db-track"><div class="db-fill-ads" style="width:${aW}%"></div></div>
            <div class="db-num" style="color:#A5B4FC">${fmtNum(pr.adCount)} ads</div>
          </div>
          <div class="db-track-row">
            <div class="db-track"><div class="db-fill-pages" style="width:${pW}%"></div></div>
            <div class="db-num" style="color:#34D399">${fmtNum(pr.pageCount)} Page</div>
          </div>
        </div>
      </div>
    `;
  }).join('') || '<div style="padding:20px;text-align:center;color:var(--text-dim)">Chưa có sản phẩm phù hợp</div>';

  $('prodTopDualBars').querySelectorAll('[data-prtop]').forEach(el => {
    el.onclick = () => {
      state.selectedProdName = el.dataset.prtop;
      renderProductsTab();
    };
  });

  // Category Dual Bars (Ads + Fanpages)
  const catMap = new Map();
  for (const pr of list) {
    let c = catMap.get(pr.cat);
    if (!c) {
      c = { name: pr.cat, ads: 0, pageSet: new Set(), prodCount: 0 };
      catMap.set(pr.cat, c);
    }
    c.ads += pr.adCount;
    c.prodCount++;
    pr.topPages.forEach(pg => c.pageSet.add(pg.pid || pg.pn));
  }
  const cats = [...catMap.values()].map(c => ({ name: c.name, ads: c.ads, pages: c.pageSet.size, prodCount: c.prodCount }))
    .sort((a, b) => b.ads - a.ads);
  $('prCatBarsMeta').textContent = `${cats.length} ngành`;
  const maxCAds = Math.max(1, ...cats.map(c => c.ads));
  const maxCPgs = Math.max(1, ...cats.map(c => c.pages));

  $('prodCatDualBars').innerHTML = cats.map((c, idx) => {
    const aW = Math.max(5, Math.round((c.ads / maxCAds) * 100));
    const pW = Math.max(5, Math.round((c.pages / maxCPgs) * 100));
    const active = state.prCategory === c.name;
    return `
      <div class="dual-bar-row ${active ? 'selected' : ''}" data-prcat="${esc(c.name)}">
        <div class="db-top-line">
          <div class="db-left"><span class="db-rank">#${idx + 1}</span><span class="db-name" title="${esc(c.name)}">${esc(c.name)}</span></div>
          <div class="db-right"><span class="db-metrics">${c.prodCount} dòng SP</span></div>
        </div>
        <div class="db-tracks">
          <div class="db-track-row">
            <div class="db-track"><div class="db-fill-ads" style="width:${aW}%;background:linear-gradient(90deg,#F59E0B,#EA580C)"></div></div>
            <div class="db-num" style="color:#FBBF24">${fmtNum(c.ads)} ads</div>
          </div>
          <div class="db-track-row">
            <div class="db-track"><div class="db-fill-pages" style="width:${pW}%"></div></div>
            <div class="db-num" style="color:#34D399">${fmtNum(c.pages)} Page</div>
          </div>
        </div>
      </div>
    `;
  }).join('') || '<div style="padding:20px;text-align:center;color:var(--text-dim)">Chưa có dữ liệu ngành</div>';

  $('prodCatDualBars').querySelectorAll('[data-prcat]').forEach(el => {
    el.onclick = () => {
      const cat = el.dataset.prcat;
      state.prCategory = state.prCategory === cat ? 'all' : cat;
      $('prCategory').value = state.prCategory;
      state.prPage = 1;
      renderProductsTab();
    };
  });
}

function renderProductInspector(pr) {
  const box = $('prInspector');
  if (!box) return;
  if (!pr) {
    box.innerHTML = '<div class="inspector-empty">Chọn một sản phẩm để xem các Fanpage &amp; Ads đang chạy.</div>';
    return;
  }
  box.innerHTML = `
    <div style="border-bottom:1px solid var(--border);padding-bottom:10px">
      <span class="badge ${pr.affPct >= 60 ? 'b-aff' : 'b-direct'}">${esc(pr.cat)}</span>
      <div style="font-size:15.5px;font-weight:800;margin-top:6px;line-height:1.35">${esc(pr.name)}</div>
    </div>

    <div class="ins-stats" style="grid-template-columns:repeat(2,1fr)">
      <div class="ins-stat"><b class="text-green">${fmtNum(pr.pageCount)}</b><span>Fanpage cùng chạy</span></div>
      <div class="ins-stat"><b class="text-amber">${fmtNum(pr.adCount)}</b><span>Ads đang chạy</span></div>
      <div class="ins-stat"><b style="color:#38BDF8">${fmtNum(pr.totalVariants)}</b><span>Tổng biến thể</span></div>
      <div class="ins-stat"><b>${pr.maxDays} ngày</b><span>Lâu nhất</span></div>
    </div>

    <div class="ins-box">
      <div class="ins-lbl">Top Fanpage Đang Chạy Sản Phẩm Này</div>
      <div class="ins-text" style="font-size:12px;max-height:165px;overflow-y:auto">
        ${pr.topPages.map((pg, i) => `
          <div style="display:flex;justify-content:space-between;gap:6px;padding:4px 0;border-bottom:1px solid var(--border)">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><strong>${i + 1}. ${esc(pg.pn)}</strong></span>
            <span style="flex-shrink:0;color:#FBBF24;font-weight:700">${pg.adCount} ads • ${pg.maxDays}d</span>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="ins-box">
      <div class="ins-lbl">Mẫu Quảng Cáo &amp; Link Shopee</div>
      <div class="ins-text" style="font-size:12px;max-height:150px;overflow-y:auto">
        ${pr.topAds.slice(0, 3).map(a => `
          <div style="margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid var(--border)">
            <div style="font-weight:700">${esc(a.pn)} <span style="color:var(--text-dim);font-weight:400">(${a.d}d • ${a.v} var)</span></div>
            <div style="color:var(--text-muted);margin:2px 0">${esc(a.hk.slice(0, 95))}</div>
            <div style="display:flex;gap:10px;font-size:11.5px">
              <a href="${esc(libAdUrl(a.id))}" target="_blank" rel="noopener" style="color:#A5B4FC">↗ Xem Ad FB</a>
              ${a.sl ? `<a href="${esc(a.sl)}" target="_blank" rel="noopener" style="color:#38BDF8">🛒 Link Shopee</a>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="ins-actions">
      <button class="btn btn-primary btn-sm" id="insPrOpenAds" style="width:100%">📦 Mở Toàn Bộ ${fmtNum(pr.adCount)} Ads Của SP Này</button>
    </div>
  `;

  $('insPrOpenAds').onclick = () => {
    state.eProduct = pr.name;
    state.eCategory = 'all';
    state.q = '';
    $('globalSearch').value = '';
    $('eCategory').value = 'all';
    if ($('eProduct')) $('eProduct').value = pr.name;
    state.ePage = 1;
    switchTab('explorer');
    renderExplorer();
  };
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
let searchTimer = null;
$('globalSearch').oninput = e => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.q = e.target.value.trim();
    state.pgPage = 1;
    state.ePage = 1;
    state.prPage = 1;
    renderOverview();
    renderProductsTab();
    renderPagesTab();
    renderExplorer();
  }, 200);
};

document.querySelectorAll('#quickTypeList .ds-btn').forEach(btn => {
  btn.onclick = () => {
    const t = btn.dataset.qtype;
    document.querySelectorAll('#quickTypeList .ds-btn').forEach(x => x.classList.toggle('active', x === btn));
    state.ovType = t;
    state.pgLinkType = t;
    state.eLinkType = t;
    $('pgLinkType').value = t;
    $('eLinkType').value = t;
    document.querySelectorAll('#ovTypeTabs .seg-btn').forEach(x => x.classList.toggle('active', x.dataset.ovtype === t));
    state.pgPage = 1;
    state.ePage = 1;
    state.prPage = 1;
    renderOverview();
    renderProductsTab();
    renderPagesTab();
    renderExplorer();
  };
});

document.querySelectorAll('#prClarityTabs .seg-btn').forEach(btn => {
  btn.onclick = () => {
    state.prClarity = btn.dataset.prclarity;
    document.querySelectorAll('#prClarityTabs .seg-btn').forEach(x => x.classList.toggle('active', x === btn));
    state.prPage = 1;
    renderProductsTab();
  };
});

document.querySelectorAll('#tab-products .opp-card[data-prquick]').forEach(c => {
  c.onclick = () => {
    state.prQuick = c.dataset.prquick;
    document.querySelectorAll('#tab-products .opp-card[data-prquick]').forEach(x => x.classList.toggle('active', x === c));
    state.prPage = 1;
    renderProductsTab();
  };
});

$('prCategory').onchange = e => { state.prCategory = e.target.value; state.prPage = 1; renderProductsTab(); };
$('prMinPages').onchange = e => { state.prMinPages = Number(e.target.value || 1); state.prPage = 1; renderProductsTab(); };
$('prMinAds').onchange = e => { state.prMinAds = Number(e.target.value || 1); state.prPage = 1; renderProductsTab(); };
$('prSort').onchange = e => { state.prSort = e.target.value; state.prPage = 1; renderProductsTab(); };

document.querySelectorAll('#ovTypeTabs .seg-btn').forEach(btn => {
  btn.onclick = () => {
    state.ovType = btn.dataset.ovtype;
    document.querySelectorAll('#ovTypeTabs .seg-btn').forEach(x => x.classList.toggle('active', x === btn));
    renderOverview();
  };
});

document.querySelectorAll('#tab-overview .opp-card[data-ovquick]').forEach(c => {
  c.onclick = () => {
    state.ovQuick = c.dataset.ovquick;
    document.querySelectorAll('#tab-overview .opp-card[data-ovquick]').forEach(x => x.classList.toggle('active', x === c));
    renderOverview();
  };
});

$('pgLinkType').onchange = e => { state.pgLinkType = e.target.value; state.pgPage = 1; renderPagesTab(); };
$('pgMinAds').onchange = e => { state.pgMinAds = Number(e.target.value || 1); state.pgPage = 1; renderPagesTab(); };
$('pgSort').onchange = e => { state.pgSort = e.target.value; state.pgPage = 1; renderPagesTab(); };

$('eLinkType').onchange = e => { state.eLinkType = e.target.value; state.ePage = 1; renderExplorer(); };
$('eCategory').onchange = e => { state.eCategory = e.target.value; state.ePage = 1; renderExplorer(); };
$('eProduct').onchange = e => { state.eProduct = e.target.value; state.ePage = 1; renderExplorer(); };
$('eFormat').onchange = e => { state.eFormat = e.target.value; state.ePage = 1; renderExplorer(); };
$('eMinDays').onchange = e => { state.eMinDays = Number(e.target.value || 0); state.ePage = 1; renderExplorer(); };
$('eSort').onchange = e => { state.eSort = e.target.value; state.ePage = 1; renderExplorer(); };

$('exportCsvBtn').onclick = () => {
  const csvEsc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  if (state.tab === 'products') {
    const list = getFilteredProducts();
    const header = ['STT', 'Sản_Phẩm', 'Ngành_Hàng', 'Số_Fanpage_Chạy', 'Số_Ads_Chạy', 'Tổng_Biến_Thể', 'Chạy_Lâu_Nhất_Ngày', 'Affiliate_Pct', 'Shop_Trực_Tiếp_Pct', 'Top_Fanpage_Mẫu', 'Link_Shopee_Mẫu'];
    const lines = [header.map(csvEsc).join(',')];
    list.forEach((pr, i) => {
      lines.push([
        i + 1, pr.name, pr.cat, pr.pageCount, pr.adCount, pr.totalVariants, pr.maxDays, pr.affPct, pr.directPct,
        pr.topPages.slice(0, 3).map(p => `${p.pn} (${p.adCount})`).join(' | '), pr.sampleLink
      ].map(csvEsc).join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const aTag = document.createElement('a');
    aTag.href = url;
    aTag.download = `shopee-fb-san-pham-VN-${list.length}sp.csv`;
    aTag.click();
    URL.revokeObjectURL(url);
    toast(`Đã xuất ${fmtNum(list.length)} dòng sản phẩm ra Excel (.csv)!`);
    return;
  }
  const rows = getExplorerAds();
  const header = ['STT', 'Fanpage', 'Page_ID', 'Loại_Link_Shopee', 'Link_Shopee', 'Link_FB_Ads_Library', 'Ngành_Hàng', 'Số_Ngày_Chạy', 'Biến_Thể', 'Điểm_Win', 'Ngày_Bắt_Đầu', 'Format', 'CTA', 'Tiêu_Đề', 'Nội_Dung', 'Ad_ID'];
  const lines = [header.map(csvEsc).join(',')];
  rows.forEach((a, i) => {
    lines.push([
      i + 1, a.pn, a.pid, a.lt, a.sl, libAdUrl(a.id), a.cat, a.d, a.v, a.ws, a.sd, a.fmt, a.cta, a.t, a.b.replace(/\r?\n/g, ' '), a.id
    ].map(csvEsc).join(','));
  });
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const aTag = document.createElement('a');
  aTag.href = url;
  aTag.download = `shopee-fb-ads-VN-${rows.length}ads.csv`;
  aTag.click();
  URL.revokeObjectURL(url);
  toast(`Đã xuất ${fmtNum(rows.length)} quảng cáo ra Excel (.csv)!`);
};

/* ============================================================================
   INIT
   ============================================================================ */
(async () => {
  const res = await fetch('./data/shopee-ads.json');
  const payload = await res.json();
  RAW_META = payload.meta || {};
  ALL_ADS = payload.ads || [];
  ALL_PAGES = buildPageAggregates(ALL_ADS);
  ALL_PRODUCTS = buildProductAggregates(ALL_ADS);

  $('qtAll').textContent = fmtNum(ALL_ADS.length);
  $('qtAff').textContent = fmtNum(ALL_ADS.filter(a => a.lt.includes('s.shopee.vn')).length);
  $('qtDirect').textContent = fmtNum(ALL_ADS.filter(a => a.lt.includes('shopee.vn') && !a.lt.includes('s.shopee.vn')).length);
  $('qtShort').textContent = fmtNum(ALL_ADS.filter(a => a.lt.includes('Shortlink')).length);
  $('sideMetaDesc').textContent = `${fmtNum(ALL_ADS.length)} quảng cáo chạy link Shopee từ ${fmtNum(ALL_PAGES.length)} Fanpage tại Việt Nam (${RAW_META.date || ''}).`;

  const catCounts = {};
  for (const a of ALL_ADS) catCounts[a.cat] = (catCounts[a.cat] || 0) + 1;
  const catOpts = '<option value="all">Ngành: Tất cả ngành hàng</option>' +
    Object.entries(catCounts).sort((a, b) => b[1] - a[1]).map(([n, c]) => `<option value="${esc(n)}">${esc(n)} (${fmtNum(c)})</option>`).join('');
  $('eCategory').innerHTML = catOpts;
  $('prCategory').innerHTML = catOpts;

  $('eProduct').innerHTML = '<option value="all">Sản phẩm: Tất cả dòng SP</option>' +
    ALL_PRODUCTS.slice().sort((a, b) => b.adCount - a.adCount).map(p => `<option value="${esc(p.name)}">${esc(p.name)} (${fmtNum(p.adCount)})</option>`).join('');

  renderOverview();
  renderProductsTab();
  renderPagesTab();
  renderExplorer();
})();
