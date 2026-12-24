#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');

const ROOT = path.resolve(__dirname, '..');
const CONFIG = path.join(ROOT, 'sources.config.json');
const OUT = path.join(ROOT, 'sources.json');
const HEALTH = path.join(ROOT, 'health.json');
const CHECK_ALIVE = process.env.CHECK_ALIVE === '1';

const cfg = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));

function isPublicHttpUrl(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return false;
  let u;
  try {
    u = new URL(raw.trim());
  } catch {
    return false;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return false;
  if (/^(127|0|10|192\.168|169\.254|100\.64)\./.test(h)) return false;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return false;
  if (h === '::1' || h === '::' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80')) return false;
  return true;
}

function normalizeList(items, max, label) {
  const seen = new Set();
  const out = [];
  for (const it of Array.isArray(items) ? items : []) {
    if (!it || it.enabled === false) continue;
    const url = String(it.url || '').trim().replace(/\/+$/, '');
    if (!isPublicHttpUrl(url)) {
      console.warn(`[skip] ${label} 非法或非公网地址: ${url}`);
      continue;
    }
    if (seen.has(url)) {
      console.warn(`[skip] ${label} 重复地址: ${url}`);
      continue;
    }
    seen.add(url);
    const item = { name: String(it.name || new URL(url).hostname), url };
    if (it.detail && isPublicHttpUrl(it.detail)) {
      item.detail = String(it.detail).trim().replace(/\/+$/, '');
    }
    if (it.isAdult === true) item.isAdult = true;
    if (it.epg && isPublicHttpUrl(it.epg)) item.epg = String(it.epg).trim();
    out.push(item);
    if (out.length >= max) {
      console.warn(`[limit] ${label} 达到上限 ${max}`);
      break;
    }
  }
  return out;
}

function probe(url) {
  return new Promise(resolve => {
    let u;
    try {
      u = new URL(url);
    } catch {
      return resolve('invalid');
    }
    const lib = u.protocol === 'https:' ? https : http;
    const req = lib.request(u, { method: 'HEAD', timeout: 8000 }, res => {
      res.resume();
      resolve(res.statusCode >= 200 && res.statusCode < 500 ? 'ok' : `http_${res.statusCode}`);
    });
    req.on('timeout', () => {
      req.destroy();
      resolve('timeout');
    });
    req.on('error', err => resolve(err.code || 'error'));
    req.end();
  });
}

(async () => {
  const sources = normalizeList(cfg.sources, 100, '点播源');
  const liveSources = normalizeList(cfg.liveSources, 50, '直播源');
  const result = {
    name: cfg.name || '我的合规订阅源',
    version: 2,
    sources,
    liveSources
  };
  fs.writeFileSync(OUT, JSON.stringify(result, null, 2) + '\n', 'utf8');

  const report = {
    generatedAt: new Date().toISOString(),
    mode: CHECK_ALIVE ? 'alive-check' : 'build',
    sources: sources.length,
    liveSources: liveSources.length,
    checks: []
  };
  if (CHECK_ALIVE) {
    for (const s of [...sources, ...liveSources]) {
      report.checks.push({ name: s.name, url: s.url, status: await probe(s.url) });
    }
  }
  fs.writeFileSync(HEALTH, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(`Generated ${path.basename(OUT)} (sources=${sources.length}, liveSources=${liveSources.length})`);
})();
