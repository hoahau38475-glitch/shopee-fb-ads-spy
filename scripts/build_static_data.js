#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { classifyProductLevels } = require('/Users/Neo/Desktop/du-an-ai/vietadspy-app/lib/classifier.js');

const SRC = '/Users/Neo/Desktop/du-an-ai/shopee-fb-ads/merged-shopee-fb-ads-VN-2026-12-14.json';
const OUT_DIR = path.resolve(__dirname, '..', 'data');
const OUT_FILE = path.join(OUT_DIR, 'shopee-ads.json');

fs.mkdirSync(OUT_DIR, { recursive: true });
const raw = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const ads = raw.ads || [];

const compact = [];
const pages = new Set();
const catCounts = {};

for (const a of ads) {
  const { category, subproduct } = classifyProductLevels(a);
  const body = String(a.body || '').trim();
  const firstLine = (body.split(/\r?\n/).find(l => l.trim().length > 4) || a.title || '').trim().slice(0, 140);
  const pid = String(a.page_id || '');
  if (pid) pages.add(pid);
  catCounts[category] = (catCounts[category] || 0) + 1;

  const row = {
    id: String(a.ad_id),
    pid,
    pn: String(a.page_name || ''),
    sd: a.start_date || '',
    d: Number(a.days_running || 1),
    v: Number(a.variants || 1),
    ws: Number(a.win_score || 1),
    fmt: a.format || '-',
    cta: a.cta || '-',
    lt: a.shopee_type || 'Khác',
    sl: a.shopee_link || '',
    cat: category,
    sub: subproduct,
    hk: firstLine,
    t: String(a.title || '').trim().slice(0, 160),
    b: body.slice(0, 460),
  };
  if (a.link_url && a.link_url !== a.shopee_link) {
    row.lu = String(a.link_url).slice(0, 320);
  }
  compact.push(row);
}

const payload = {
  meta: {
    title: 'ShopeeAdsSpy — Phân Tích Quảng Cáo Facebook Chạy Link Shopee (VN)',
    country: 'VN',
    date: '2026-12-14',
    total_ads: compact.length,
    total_pages: pages.size,
  },
  ads: compact,
};

fs.writeFileSync(OUT_FILE, JSON.stringify(payload), 'utf8');
const mb = (fs.statSync(OUT_FILE).size / (1024 * 1024)).toFixed(2);
console.log(`Built ${OUT_FILE}: ${compact.length} ads, ${pages.size} pages, ${mb} MB`);
console.log('Top categories:', Object.entries(catCounts).sort((a, b) => b[1] - a[1]).slice(0, 10));
