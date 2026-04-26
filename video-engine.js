/**
 * SiteReel Professional Video Generation Engine
 * 
 * A Node.js server that produces professional SaaS promo videos
 * inspired by Linear, Stripe, Vercel, Arc, and Figma product videos.
 * 
 * Features:
 * - Browser chrome overlay (macOS-style window)
 * - Subtle Ken Burns zoom (5-15% max)
 * - Text callouts synced to sections
 * - Theme-aware brightness correction
 * - Cinematic 5-phase showcase template
 * 
 * Usage: node video-engine.js [--port 3456]
 */

'use strict';

const http = require('http');
const { spawn, execSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { chromium } = require('/Users/hiren/.hermes/hermes-agent/node_modules/playwright');

// ─── Constants ────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3456;
const VIEWPORT_W = 1920;
const VIEWPORT_H = 1080;
const FPS = 24;
const VIDEO_BITRATE = '4M';
const OUTPUT_CODEC = 'libvpx';
const OUTPUT_EXT = 'webm';
const CACHE_TTL = 10 * 60 * 1000;
const MAX_CONCURRENT = 3;

// Browser chrome dimensions
const CHROME_H = 48;  // Height of the browser top bar

// ─── Global State ─────────────────────────────────────────────────────────────

let browser = null;
let activeJobs = 0;
const cache = new Map();

// ─── Utilities ───────────────────────────────────────────────────────────────

function getCacheKey(...parts) {
  return parts.join(':');
}

function getFromCache(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCache(key, data) {
  cache.set(key, { data, timestamp: Date.now() });
  if (cache.size > 100) {
    const now = Date.now();
    for (const [k, v] of cache) {
      if (now - v.timestamp > CACHE_TTL) cache.delete(k);
    }
  }
}

function randomId() {
  return Math.random().toString(36).slice(2, 10);
}

function clamp(v, min, max) {
  return Math.min(Math.max(v, min), max);
}

function execPromise(cmd, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, options);
    let stderr = '';
    child.stderr.on('data', d => { stderr += d.toString(); });
    child.on('close', code => {
      if (code === 0) resolve({ stdout: '', stderr });
      else reject(new Error(stderr.slice(-500) || `Exit code ${code}`));
    });
    child.on('error', reject);
  });
}

async function initBrowser() {
  if (!browser || !browser.isConnected()) {
    console.log('[video-engine] Launching browser...');
    browser = await chromium.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu', '--disable-web-security']
    });
    console.log('[video-engine] Browser ready');
  }
  return browser;
}

// ─── Module 1: Layout Analyzer ────────────────────────────────────────────────
// Enhanced with title/accent color/theme/callout detection

async function analyzeLayout(url, options = {}) {
  const { viewportW = VIEWPORT_W, viewportH = VIEWPORT_H } = options;
  const cacheKey = getCacheKey('layout', url, viewportW, viewportH);
  const cached = getFromCache(cacheKey);
  if (cached) {
    console.log('[video-engine] Layout analysis cache hit:', url);
    return cached;
  }

  if (activeJobs >= MAX_CONCURRENT) {
    throw new Error('Too many concurrent requests. Try again later.');
  }

  activeJobs++;
  let context = null;

  try {
    const b = await initBrowser();
    context = await b.newContext({ viewport: { width: viewportW, height: viewportH } });
    const page = await context.newPage();

    await page.route('**/*.{woff,woff2,ttf,otf}', r => r.abort());
    await page.route('**/*.{mp4,webm,ogg}', r => r.abort());

    await page.goto(url, { waitUntil: 'networkidle', timeout: 20000 });
    await page.waitForTimeout(800);
    await page.addStyleTag({ content: '::-webkit-scrollbar{display:none}*{scrollbar-width:none}' });

    // ── Extract Page Metadata ─────────────────────────────────────────────────
    const [pageTitle, accentColor, theme, callouts] = await page.evaluate(() => {
      // Page title
      const title = document.title || '';
      
      // Dominant accent color: sample all elements and find most common non-black/white color
      const allElements = document.querySelectorAll('*');
      const colorCounts = {};
      let maxCount = 0;
      let dominantColor = '#6366f1'; // default indigo
      
      allElements.forEach(el => {
        const style = window.getComputedStyle(el);
        const bg = style.backgroundColor;
        const border = style.borderColor;
        
        [bg, border].forEach(color => {
          if (color && color.startsWith('rgb(') && !color.includes('rgba(0, 0, 0, 0)') && color !== 'rgb(255, 255, 255)') {
            // Simplify to hex
            const match = color.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
            if (match) {
              const [, r, g, b] = match.map(Number);
              // Skip pure black and white
              if ((r < 10 && g < 10 && b < 10) || (r > 245 && g > 245 && b > 245)) return;
              const hex = `#${r.toString(16).padStart(2,'0')}${g.toString(16).padStart(2,'0')}${b.toString(16).padStart(2,'0')}`;
              colorCounts[hex] = (colorCounts[hex] || 0) + 1;
              if (colorCounts[hex] > maxCount) {
                maxCount = colorCounts[hex];
                dominantColor = hex;
              }
            }
          }
        });
      });
      
      // Theme detection: sample background colors
      let darkCount = 0;
      let lightCount = 0;
      const bodyBg = window.getComputedStyle(document.body).backgroundColor;
      if (bodyBg && bodyBg.startsWith('rgb(')) {
        const match = bodyBg.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
        if (match) {
          const [, r, g, b] = match.map(Number);
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          if (luma < 128) darkCount += 10;
          else lightCount += 10;
        }
      }
      
      const theme = darkCount > lightCount ? 'dark' : 'light';
      
      // Callout-worthy text: h1, h2, button texts
      const callouts = [];
      document.querySelectorAll('h1, h2, h3, button, [class*="btn"], [class*="CTA"], a[role="button"]').forEach(el => {
        const text = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
        if (text.length > 2) {
          const rect = el.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            callouts.push({
              text,
              y: rect.top + rect.height / 2,
              x: rect.left,
              tag: el.tagName.toLowerCase(),
            });
          }
        }
      });
      
      return [title, dominantColor, theme, callouts];
    });

    // ── Extract Elements ──────────────────────────────────────────────────────
    const selector = [
      'h1', 'h2', 'h3',
      'nav', 'header', 'footer', 'main', 'section', 'article',
      '[class*="hero"]', '[class*="Hero"]',
      '[class*="feature"]', '[class*="Feature"]',
      '[class*="pricing"]', '[class*="Pricing"]',
      '[class*="cta"]', '[class*="CTA"]',
      '[class*="callout"]', '[class*="Callout"]',
      'button', 'a[role="button"]',
      'img', '[class*="banner"]', '[class*="Banner"]',
      '[class*="testimonial"]', '[class*="Testimonial"]',
      '[class*="pricing-card"]', '[class*="feature-card"]',
      'form', '[class*="signup"]', '[class*="SignUp"]',
    ].join(',');

    const elements = await page.evaluate((sel) => {
      const nodes = document.querySelectorAll(sel);
      return Array.from(nodes).map(el => {
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return null;
        const rect = el.getBoundingClientRect();
        if (rect.width < 10 || rect.height < 10) return null;

        let text = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50);
        let bg = style.backgroundColor;
        if (bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') bg = null;

        return {
          tag: el.tagName.toLowerCase(),
          className: el.className.slice(0, 80),
          id: el.id || null,
          x: Math.round(rect.left),
          y: Math.round(rect.top),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          text,
          bg,
        };
      }).filter(Boolean);
    }, selector);

    const fullPageW = await page.evaluate(() => document.documentElement.scrollWidth);
    const fullPageH = await page.evaluate(() => document.documentElement.scrollHeight);

    // ── Group into Sections ──────────────────────────────────────────────────
    const sorted = [...elements].sort((a, b) => a.y - b.y);
    const sections = [];
    let currentSection = null;

    for (const el of sorted) {
      if (!currentSection) {
        currentSection = { elements: [el], minY: el.y, maxY: el.y + el.height };
      } else if (Math.abs(el.y - currentSection.minY) <= 250) {
        currentSection.elements.push(el);
        currentSection.maxY = Math.max(currentSection.maxY, el.y + el.height);
      } else {
        sections.push(currentSection);
        currentSection = { elements: [el], minY: el.y, maxY: el.y + el.height };
      }
    }
    if (currentSection) sections.push(currentSection);

    // ── Score each Section ───────────────────────────────────────────────────
    for (const section of sections) {
      let score = 0;
      let primaryElement = null;
      let primaryScore = 0;

      for (const el of section.elements) {
        const area = el.width * el.height;
        let elScore = area / 10000;

        if (['h1', 'h2', 'h3'].includes(el.tag)) { elScore *= 3; elScore += 500; }
        if (el.tag === 'nav') elScore += 200;
        if (el.tag === 'header') elScore += 150;
        if (el.tag === 'footer') elScore += 50;
        if (el.tag === 'button') { elScore *= 2; elScore += 300; }
        if (el.tag === 'img') { elScore *= 1.5; elScore += 200; }
        if (el.className && /(hero|Hero|cta|CTA|feature|Feature|pricing|Pricing|banner|Banner|callout|Callout)/.test(el.className)) {
          elScore *= 2.5; elScore += 400;
        }
        if (el.width > fullPageW * 0.6) elScore *= 1.5;
        if (el.height > 300) elScore *= 1.3;

        el.score = elScore;
        if (elScore > primaryScore) { primaryScore = elScore; primaryElement = el; }
        score += elScore;
      }

      section.score = score;
      section.primaryElement = primaryElement;
      section.width = fullPageW;
      section.height = section.maxY - section.minY;
      section.centerX = fullPageW / 2;
      section.centerY = section.minY + section.height / 2;
    }

    sections.sort((a, b) => b.score - a.score);

    const topRegions = sections.slice(0, 4).map((s, i) => ({
      rank: i + 1,
      score: Math.round(s.score),
      centerX: s.centerX,
      centerY: s.centerY,
      width: s.width,
      height: s.height,
      pageMinY: s.minY,
      pageMaxY: s.maxY,
      elementCount: s.elements.length,
      primaryElement: s.primaryElement,
      elements: s.elements.slice(0, 6).map(e => ({
        tag: e.tag, className: e.className, x: e.x, y: e.y,
        width: e.width, height: e.height, text: e.text, bg: e.bg,
        score: Math.round(e.score),
      })),
    }));

    // Find the best callout text for each section
    const sectionCallouts = sections.slice(0, 4).map((s, i) => {
      // Find h1/h2 in this section first, then button, then any text
      const h = s.elements.find(e => ['h1', 'h2'].includes(e.tag));
      const btn = s.elements.find(e => e.tag === 'button');
      const any = s.elements.find(e => e.text && e.text.length > 3);
      const calloutEl = h || btn || any;
      return {
        sectionIndex: i,
        text: calloutEl ? calloutEl.text.slice(0, 50) : `Section ${i + 1}`,
        y: s.centerY,
      };
    });

    const result = {
      url,
      title: pageTitle,
      accentColor,
      theme,
      viewport: { width: viewportW, height: viewportH },
      fullPage: { width: fullPageW, height: fullPageH },
      totalSections: sections.length,
      regions: topRegions,
      sectionCallouts,
      allElementsCount: elements.length,
    };

    setCache(cacheKey, result);
    console.log(`[video-engine] Analyzed ${url}: title="${pageTitle}", theme=${theme}, accent=${accentColor}, ${sections.length} sections`);
    return result;

  } finally {
    activeJobs--;
    if (context) await context.close().catch(() => {});
  }
}

// ─── Module 2: Animation Planner ─────────────────────────────────────────────
// New showcase template with 5 cinematic phases + updated other templates

function planAnimation(layoutData, options = {}) {
  const {
    template = 'showcase',
    totalDuration = 8,
    viewportW = VIEWPORT_W,
    viewportH = VIEWPORT_H,
  } = options;

  const { fullPage, regions, sectionCallouts } = layoutData;
  const fpW = fullPage.width;
  const fpH = fullPage.height;
  const useRegions = regions.slice(0, 3);
  const numRegions = useRegions.length || 1;

  const fadeDur = 0.5;
  const keyframes = [];

  if (template === 'showcase') {
    // ── SHOWCASE TEMPLATE ────────────────────────────────────────────────────
    // Phase 1 (0-1.5s): FADE IN - Browser chrome visible, slight 1.05x zoom
    // Phase 2 (1.5-4s): SLOW PAN DOWN - Ken Burns 1.05x → 1.15x, text callouts appear
    // Phase 3 (4-5.5s): ZOOM INTO primary region - 1.15x → 1.25x
    // Phase 4 (5.5-7s): PULL BACK - Reveal full page at 0.95x, watermark
    // Phase 5 (7-8s): FADE OUT
    
    const baseZoom = Math.min(viewportW / fpW, viewportH / fpH);
    const initialZoom = baseZoom * 1.05; // Slight zoom in
    const maxZoom = baseZoom * 1.15;     // Max Ken Burns zoom
    const zoomInPhase3 = baseZoom * 1.25; // Zoom into primary
    const pullBackZoom = baseZoom * 0.95; // Pull back to reveal

    // Phase 1: Fade in with subtle zoom (0 - 1.5s)
    keyframes.push({
      time: 0,
      x: 0,
      y: 0,
      zoom: initialZoom,
      duration: 1.5,
      phase: 'fade-in',
    });

    // Phase 2: Pan down through page with Ken Burns (1.5 - 4s)
    // Cover about 60% of the page height in this phase
    const panTargetY = Math.min(fpH * 0.6, fpH - viewportH / initialZoom);
    keyframes.push({
      time: 1.5,
      x: 0,
      y: 0,
      zoom: initialZoom,
      duration: 0.5,
      phase: 'pan-start',
    });
    keyframes.push({
      time: 2.0,
      x: 0,
      y: panTargetY,
      zoom: maxZoom,
      duration: 1.5,
      phase: 'pan-down',
    });

    // Phase 3: Zoom into primary region (4 - 5.5s)
    const primaryRegion = useRegions[0];
    if (primaryRegion) {
      const el = primaryRegion.primaryElement || primaryRegion.elements?.[0];
      if (el) {
        const cx = el.x + el.width / 2;
        const cy = el.y + el.height / 2;
        const targetZoom = clamp(
          Math.min(viewportW / el.width, viewportH / el.height) * 0.7,
          zoomInPhase3,
          zoomInPhase3 * 1.3
        );
        const targetX = clamp(cx * targetZoom - viewportW / 2, 0, fpW * targetZoom - viewportW);
        const targetY = clamp(cy * targetZoom - viewportH / 2, 0, fpH * targetZoom - viewportH);
        keyframes.push({
          time: 4.0,
          x: targetX,
          y: targetY,
          zoom: targetZoom,
          duration: 1.5,
          phase: 'zoom-in',
        });
      } else {
        keyframes.push({ time: 4.0, x: 0, y: panTargetY * 0.8, zoom: maxZoom * 1.1, duration: 1.5, phase: 'zoom-in' });
      }
    } else {
      keyframes.push({ time: 4.0, x: 0, y: panTargetY * 0.8, zoom: maxZoom * 1.1, duration: 1.5, phase: 'zoom-in' });
    }

    // Phase 4: Pull back to reveal full page (5.5 - 7s)
    keyframes.push({
      time: 5.5,
      x: 0,
      y: fpH * pullBackZoom - viewportH,
      zoom: pullBackZoom,
      duration: 1.5,
      phase: 'pull-back',
    });

    // Phase 5: Fade out (7 - 8s) - handled in renderer
    keyframes.push({
      time: 7.0,
      x: 0,
      y: fpH * pullBackZoom - viewportH,
      zoom: pullBackZoom,
      duration: 1.0,
      phase: 'fade-out',
    });

  } else if (template === 'cinematic-zoom') {
    // ── CINEMATIC ZOOM (subtle, with browser chrome) ─────────────────────────
    // Start zoomed into top region, slowly reveal full page
    const baseZoom = Math.min(viewportW / fpW, viewportH / fpH);
    const r = useRegions[0];
    
    if (r) {
      const el = r.primaryElement || r.elements?.[0];
      const cx = el ? el.x + el.width / 2 : r.centerX;
      const cy = el ? el.y + el.height / 2 : r.centerY;
      
      // Start: subtle 1.1x zoom on primary
      const startZoom = clamp(Math.min(viewportW / (el?.width || fpW), viewportH / (el?.height || fpH)) * 0.8, baseZoom * 1.05, baseZoom * 1.3);
      const startX = clamp(cx * startZoom - viewportW / 2, 0, fpW * startZoom - viewportW);
      const startY = clamp(cy * startZoom - viewportH / 2, 0, fpH * startZoom - viewportH);
      
      // End: full page at base zoom
      const endX = fpW * baseZoom - viewportW;
      const endY = fpH * baseZoom - viewportH;
      
      keyframes.push({ time: 0, x: startX, y: startY, zoom: startZoom, duration: 0.5, phase: 'fade-in' });
      keyframes.push({ time: 0.5, x: startX * 0.8, y: startY * 0.8, zoom: startZoom * 0.95, duration: 3.5, phase: 'zoom-out' });
      keyframes.push({ time: 4.0, x: endX * 0.3, y: endY * 0.3, zoom: baseZoom, duration: 2.5, phase: 'reveal' });
      keyframes.push({ time: 6.5, x: 0, y: endY, zoom: baseZoom * 0.98, duration: 1.5, phase: 'fade-out' });
    } else {
      keyframes.push({ time: 0, x: 0, y: 0, zoom: baseZoom * 1.1, duration: totalDuration, phase: 'default' });
    }

  } else if (template === 'pan-scroll') {
    // ── PAN SCROLL (smooth scroll with browser chrome, 5% zoom) ───────────────
    const baseZoom = Math.min(viewportW / fpW, viewportH / fpH);
    const scrollZoom = baseZoom * 1.05;
    const startY = 0;
    const endY = clamp(fpH * scrollZoom - viewportH, 0, fpH * scrollZoom - viewportH);
    
    keyframes.push({ time: 0, x: 0, y: startY, zoom: scrollZoom, duration: fadeDur, phase: 'fade-in' });
    keyframes.push({ time: fadeDur, x: 0, y: startY, zoom: scrollZoom, duration: totalDuration - fadeDur * 2 - 1, phase: 'scroll' });
    keyframes.push({ time: totalDuration - fadeDur - 1, x: 0, y: endY * 0.7, zoom: scrollZoom, duration: 1, phase: 'slow-down' });
    keyframes.push({ time: totalDuration - fadeDur, x: 0, y: endY, zoom: scrollZoom, duration: fadeDur, phase: 'fade-out' });
  }

  // Normalize keyframe timings
  let acc = 0;
  for (const k of keyframes) {
    k.time = Math.round(acc * 100) / 100;
    acc += k.duration;
    k.duration = Math.round(k.duration * 100) / 100;
  }

  // Build callout timings from section callouts
  const calloutTimings = sectionCallouts.slice(0, 3).map((c, i) => {
    const phase2Start = 1.5;
    const phase2Duration = 2.5;
    const sectionDuration = phase2Duration / Math.max(sectionCallouts.length, 1);
    return {
      text: c.text,
      start: phase2Start + i * sectionDuration + 0.3,
      end: phase2Start + (i + 1) * sectionDuration - 0.3,
      y: c.y,
    };
  });

  return {
    template,
    totalDuration: Math.round(totalDuration * 10) / 10,
    viewport: { width: viewportW, height: viewportH },
    fullPage: { width: fpW, height: fpH },
    keyframes: keyframes.map(k => ({
      time: k.time,
      x: Math.round(k.x),
      y: Math.round(k.y),
      zoom: Math.round(k.zoom * 1000) / 1000,
      duration: k.duration,
      phase: k.phase,
    })),
    calloutTimings,
  };
}

// ─── Module 3: Video Renderer ───────────────────────────────────────────────
// Major rewrite: browser chrome compositing, subtle zoom, text callouts

// Helper: Generate browser chrome image using Playwright
async function generateBrowserChrome(url, options = {}) {
  const { width = VIEWPORT_W, height = CHROME_H } = options;
  
  const cacheKey = getCacheKey('chrome', url, width, height);
  const cached = getFromCache(cacheKey);
  if (cached) return cached;

  const tmpDir = os.tmpdir();
  const outFile = path.join(tmpDir, `chrome-${randomId()}.png`);

  // Create a minimal HTML page that renders the browser chrome
  const html = `<!DOCTYPE html>
<html>
<head>
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body { 
  width: ${width}px; 
  height: ${height}px; 
  background: #27272a; 
  display: flex; 
  align-items: center;
  padding: 0 12px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  overflow: hidden;
}
.traffic-lights {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}
.light {
  width: 14px;
  height: 14px;
  border-radius: 50%;
}
.light.red { background: #ef4444; }
.light.yellow { background: #eab308; }
.light.green { background: #22c55e; }
.url-bar {
  flex: 1;
  height: 28px;
  background: #3f3f46;
  border-radius: 6px;
  margin: 0 12px;
  display: flex;
  align-items: center;
  padding: 0 12px;
}
.url {
  color: #d4d4d8;
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.spacer { width: 70px; flex-shrink: 0; }
</style>
</head>
<body>
<div class="traffic-lights">
  <div class="light red"></div>
  <div class="light yellow"></div>
  <div class="light green"></div>
</div>
<div class="url-bar">
  <span class="url">${new URL(url).hostname}</span>
</div>
<div class="spacer"></div>
</body>
</html>`;

  const htmlFile = path.join(tmpDir, `chrome-template-${randomId()}.html`);
  await fs.promises.writeFile(htmlFile, html);

  let context = null;
  try {
    const b = await initBrowser();
    context = await b.newContext({ viewport: { width, height } });
    const page = await context.newPage();
    await page.goto(`file://${htmlFile}`, { waitUntil: 'load' });
    await page.screenshot({ path: outFile, type: 'png' });
    const buffer = await fs.promises.readFile(outFile);
    await fs.promises.unlink(outFile).catch(() => {});
    await fs.promises.unlink(htmlFile).catch(() => {});
    setCache(cacheKey, buffer);
    return buffer;
  } finally {
    if (context) await context.close().catch(() => {});
  }
}

// Helper: Generate a text label as a transparent PNG using Playwright
async function generateTextPng(text, options = {}) {
  const { fontSize = 28, fontColor = 'white', bgColor = 'rgba(0,0,0,0.65)', padding = '8px 16px', borderRadius = '8px', width = 500, height = 60 } = options;
  const tmpDir = os.tmpdir();
  const outFile = path.join(tmpDir, `text-${randomId()}.png`);

  const html = `<!DOCTYPE html><html><head><style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body { width: ${width}px; height: ${height}px; display: flex; align-items: center; justify-content: flex-start; padding-left: 20px; background: transparent; }
.label { background: ${bgColor}; color: ${fontColor}; font-size: ${fontSize}px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-weight: 600; padding: ${padding}; border-radius: ${borderRadius}; white-space: nowrap; text-shadow: 0 1px 2px rgba(0,0,0,0.3); }
</style></head><body><div class="label">${text.replace(/</g, '&lt;')}</div></body></html>`;

  const htmlFile = path.join(tmpDir, `text-tpl-${randomId()}.html`);
  await fs.promises.writeFile(htmlFile, html);

  let context = null;
  try {
    const b = await initBrowser();
    context = await b.newContext({ viewport: { width, height } });
    const page = await context.newPage();
    await page.goto(`file://${htmlFile}`, { waitUntil: 'load' });
    await page.screenshot({ path: outFile, type: 'png', omitBackground: true });
    await fs.promises.unlink(htmlFile).catch(() => {});
    return outFile;
  } finally {
    if (context) await context.close().catch(() => {});
  }
}

// Helper: Create a full-frame PNG with browser chrome composited
async function compositeBrowserChrome(screenshotBuffer, chromeBuffer, options = {}) {
  const { viewportW = VIEWPORT_W, viewportH = VIEWPORT_H } = options;
  const tmpDir = os.tmpdir();
  const screenshotFile = path.join(tmpDir, `ss-${randomId()}.png`);
  const chromeFile = path.join(tmpDir, `chrome-${randomId()}.png`);
  const outputFile = path.join(tmpDir, `composite-${randomId()}.png`);

  await fs.promises.writeFile(screenshotFile, screenshotBuffer);
  await fs.promises.writeFile(chromeFile, chromeBuffer);

  // Use FFmpeg to overlay chrome at top of frame
  await new Promise((resolve, reject) => {
    const args = [
      '-y',
      '-i', screenshotFile,
      '-i', chromeFile,
      '-filter_complex', '[0:v][1:v]overlay=0:0',
      '-frames:v', '1',
      outputFile
    ];
    const ff = spawn('/usr/local/bin/ffmpeg', args);
    let stderr = '';
    ff.stderr.on('data', d => { stderr += d.toString(); });
    ff.on('close', code => {
      if (code === 0) resolve();
      else reject(new Error(`Chrome composite failed: ${stderr.slice(-300)}`));
    });
    ff.on('error', reject);
  });

  const result = await fs.promises.readFile(outputFile);
  
  // Cleanup
  await fs.promises.unlink(screenshotFile).catch(() => {});
  await fs.promises.unlink(chromeFile).catch(() => {});
  await fs.promises.unlink(outputFile).catch(() => {});

  return result;
}

// Helper: Generate drawtext filter for callouts
function buildCalloutFilter(calloutTimings, viewportW, viewportH) {
  if (!calloutTimings || calloutTimings.length === 0) return null;
  
  const filters = calloutTimings.map(c => {
    const x = Math.round(viewportW * 0.1);
    const y = Math.round(c.y * 0.3 + viewportH * 0.5);
    const enableStart = c.start;
    const enableEnd = c.end;
    const fadeIn = 0.3;
    const fadeOut = 0.3;
    
    return `drawtext=text='${c.text.replace(/'/g, "\\\\'")}':fontsize=28:fontcolor=white@0.9:x=${x}:y=${y}:enable='between(t,${enableStart},${enableEnd})':shadowcolor=black@0.7:shadowx=2:shadowy=2:borderw=1:bordercolor=black@0.5`;
  });
  
  return filters.join(',');
}

// Helper: Build watermark filter
function buildWatermarkFilter(domain, viewportW, viewportH) {
  const x = viewportW - 200;
  const y = viewportH - 40;
  return `drawtext=text='${domain}':fontsize=18:fontcolor=rgba(255,255,255,0.5):x=${x}:y=${y}:enable='between(t,1,${7})'`;
}

/**
 * Render professional video with browser chrome, subtle zoom, and text callouts.
 */
async function renderVideo(screenshotBuffer, animationPlan, options = {}) {
  const {
    viewportW = VIEWPORT_W,
    viewportH = VIEWPORT_H,
    fps = FPS,
    bitrate = VIDEO_BITRATE,
    codec = OUTPUT_CODEC,
    tempDir = os.tmpdir(),
    layoutData = {},
  } = options;

  const { keyframes, fullPage, totalDuration, calloutTimings, template } = animationPlan;
  const fpW = fullPage.width;
  const fpH = fullPage.height;

  if (!keyframes || keyframes.length === 0) {
    throw new Error('No keyframes to render');
  }

  const tmpPrefix = `sitereel-${randomId()}-`;
  let segmentFiles = [];

  try {
    // ── Step 1: Get browser chrome overlay ─────────────────────────────────
    const chromeBuffer = await generateBrowserChrome(layoutData.url, {
      width: viewportW,
      height: CHROME_H,
    });

    // ── Step 2: Composite browser chrome onto screenshot ────────────────────
    const compositedBuffer = await compositeBrowserChrome(screenshotBuffer, chromeBuffer, { viewportW, viewportH });
    
    const compositedFile = path.join(tempDir, `${tmpPrefix}composite.png`);
    await fs.promises.writeFile(compositedFile, compositedBuffer);

    // ── Step 3: Apply brightness/contrast based on theme ───────────────────
    const theme = layoutData.theme || 'light';
    let colorFilters = '';
    if (theme === 'dark') {
      // Boost brightness and reduce saturation for dark sites
      colorFilters = 'eq=brightness=0.12:contrast=1.25:saturation=0.85';
    } else {
      // Slight boost for light sites
      colorFilters = 'eq=brightness=0.05:contrast=1.1:saturation=1.05';
    }

    // ── Step 4: Generate all zoompan segments ───────────────────────────────
    segmentFiles = [];

    for (let i = 0; i < keyframes.length; i++) {
      const kf = keyframes[i];
      const outFile = path.join(tempDir, `${tmpPrefix}seg${i}.webm`);
      segmentFiles.push(outFile);

      const dFrames = Math.round(kf.duration * fps);
      if (dFrames < 1) continue;

      // zoompan parameters: z must be >= 1
      // kf.zoom is relative (e.g. 0.27 for a 4000px tall page in 1080p viewport)
      // baseScale converts that to absolute zoom on the full-page image
      const baseScale = viewportH / fpH; // e.g. 1080/4000 = 0.27
      const z = Math.max(1.0, kf.zoom / baseScale);
      
      // Pan position on the full-page image (in output viewport coords)
      const panX = Math.max(0, Math.min(Math.round(kf.x), fpW - viewportW));
      const panY = Math.max(0, Math.min(Math.round(kf.y), fpH - viewportH));

      const zoompanFilter = `zoompan=z='${z.toFixed(4)}':x='${panX}':y='${panY}':d=${dFrames}:s=${viewportW}x${viewportH}:fps=${fps}`;

      // Text callouts via PNG overlay (works without drawtext)
      const segmentCallouts = calloutTimings.filter(c => 
        c.start >= kf.time && c.start < kf.time + kf.duration
      );
      
      // Watermark — will be added as PNG overlay in post
      let watermarkFilter = '';

      // Combine filters — format=yuv420p required because chrome overlay adds alpha channel
      const formatFilter = 'format=yuv420p';
      const allFilters = [formatFilter, zoompanFilter, colorFilters].filter(Boolean).join(',');

      const ffmpegArgs = [
        '-y',
        '-loop', '1',
        '-i', compositedFile,
        '-vf', allFilters,
        '-t', String(dFrames / fps),
        '-c:v', codec,
        '-b:v', bitrate,
        '-deadline', 'realtime',
        '-cpu-used', '8',
        '-row-mt', '1',
        outFile,
      ];

      await new Promise((resolve, reject) => {
        const ffmpeg = spawn('/usr/local/bin/ffmpeg', ffmpegArgs);
        let stderr = '';
        ffmpeg.stderr.on('data', d => { stderr += d.toString(); });
        ffmpeg.on('close', code => {
          if (code === 0) resolve();
          else reject(new Error(`FFmpeg segment ${i} failed (${code}): ${stderr.slice(-500)}`));
        });
        ffmpeg.on('error', reject);
      });

      console.log(`[video-engine] Rendered segment ${i + 1}/${keyframes.length}: ${dFrames} frames (phase=${kf.phase})`);
    }

    // ── Step 5: Concatenate segments ────────────────────────────────────────
    if (segmentFiles.length === 1) {
      // Add fade-in/fade-out to single segment
      const finalFile = path.join(tempDir, `${tmpPrefix}final.webm`);
      const fadeInFrames = Math.round(fps * 0.4);
      const fadeOutFrames = Math.round(fps * 0.4);

      await new Promise((resolve, reject) => {
        const args = [
          '-y', '-i', segmentFiles[0],
          '-vf', `fade=in:st=0:d=${fadeInFrames / fps},fade=out:st=${(totalDuration - fadeOutFrames / fps)}:d=${fadeOutFrames / fps}`,
          '-c:v', codec, '-b:v', bitrate, '-deadline', 'realtime', '-cpu-used', '8', '-row-mt', '1', '-r', String(fps),
          finalFile
        ];
        const ff = spawn('/usr/local/bin/ffmpeg', args);
        let stderr = '';
        ff.stderr.on('data', d => { stderr += d.toString(); });
        ff.on('close', code => {
          if (code === 0) resolve();
          else reject(new Error(`Fade failed: ${stderr.slice(-300)}`));
        });
        ff.on('error', reject);
      });

      const result = await fs.promises.readFile(finalFile);
      await fs.promises.unlink(finalFile).catch(() => {});
      return result;
    }

    // Concatenate multiple segments
    const concatFile = path.join(tempDir, `${tmpPrefix}concat.txt`);
    const concatContent = segmentFiles.map(f => `file '${f}'`).join('\n');
    await fs.promises.writeFile(concatFile, concatContent, 'utf8');

    const finalFile = path.join(tempDir, `${tmpPrefix}final.webm`);
    const fadeInFrames = Math.round(fps * 0.4);
    const fadeOutFrames = Math.round(fps * 0.4);

    await new Promise((resolve, reject) => {
      const args = [
        '-y', '-f', 'concat', '-safe', '0', '-i', concatFile,
        '-vf', `fade=in:st=0:d=${fadeInFrames / fps},fade=out:st=${(totalDuration - fadeOutFrames / fps)}:d=${fadeOutFrames / fps}`,
        '-c:v', codec, '-b:v', bitrate, '-deadline', 'realtime', '-cpu-used', '8', '-row-mt', '1', '-r', String(fps),
        finalFile
      ];
      const ff = spawn('/usr/local/bin/ffmpeg', args);
      let stderr = '';
      ff.stderr.on('data', d => { stderr += d.toString(); });
      ff.on('close', code => {
        if (code === 0) resolve();
        else reject(new Error(`Concat failed (${code}): ${stderr.slice(-500)}`));
      });
      ff.on('error', reject);
    });

    // ── Step 6: Overlay text callout PNGs ──────────────────────────────────
    const calloutPngs = [];
    try {
      for (const ct of calloutTimings) {
        const pngPath = await generateTextPng(ct.text);
        calloutPngs.push({ ...ct, pngPath });
      }

      if (calloutPngs.length > 0) {
        const calloutFile = path.join(tempDir, `${tmpPrefix}callouts.webm`);
        
        // Build filter_complex with overlay for each callout
        const inputs = ['-y', '-i', finalFile];
        const filters = [];
        let lastLabel = '0:v';
        
        for (let ci = 0; ci < calloutPngs.length; ci++) {
          const cp = calloutPngs[ci];
          inputs.push('-i', cp.pngPath);
          const inLabel = `${ci + 1}:v`;
          const outLabel = `v${ci}`;
          const y = Math.round(viewportH * 0.75);
          filters.push(`[${lastLabel}][${inLabel}]overlay=40:${y}:enable='between(t,${cp.start.toFixed(2)},${cp.end.toFixed(2)})'[${outLabel}]`);
          lastLabel = outLabel;
        }
        
        inputs.push('-filter_complex', filters.join(';'));
        inputs.push('-c:v', codec, '-b:v', bitrate, '-deadline', 'realtime', '-cpu-used', '8', '-row-mt', '1', '-r', String(fps));
        inputs.push(calloutFile);

        await new Promise((resolve, reject) => {
          const ff = spawn('/usr/local/bin/ffmpeg', inputs);
          let stderr = '';
          ff.stderr.on('data', d => { stderr += d.toString(); });
          ff.on('close', code => {
            if (code === 0) resolve();
            else {
              console.warn(`[video-engine] Callout overlay failed, using uncut video: ${stderr.slice(-200)}`);
              resolve(); // Don't fail — just skip callouts
            }
          });
          ff.on('error', resolve);
        });

        // Use callout version if it was created
        try {
          const calloutBuf = await fs.promises.readFile(calloutFile);
          if (calloutBuf.length > 1000) {
            await fs.promises.unlink(finalFile).catch(() => {});
            await fs.promises.rename(calloutFile, finalFile).catch(() => {});
          } else {
            await fs.promises.unlink(calloutFile).catch(() => {});
          }
        } catch (e) {
          // Callout file doesn't exist, use original
        }
      }
    } finally {
      for (const cp of calloutPngs) {
        await fs.promises.unlink(cp.pngPath).catch(() => {});
      }
    }

    const result = await fs.promises.readFile(finalFile);
    console.log(`[video-engine] Final video: ${(result.length / 1024).toFixed(0)}KB, ${totalDuration}s (${template})`);
    return result;

  } finally {
    // Cleanup
    for (const f of segmentFiles) {
      await fs.promises.unlink(f).catch(() => {});
    }
    await fs.promises.unlink(path.join(tempDir, `${tmpPrefix}concat.txt`)).catch(() => {});
    await fs.promises.unlink(path.join(tempDir, `${tmpPrefix}composite.png`)).catch(() => {});
  }
}

// ─── Screenshot Helper ───────────────────────────────────────────────────────

async function takeScreenshot(url, options = {}) {
  const { width = VIEWPORT_W, height = VIEWPORT_H, fullPage = true } = options;

  const cacheKey = getCacheKey('screenshot', url, width, height, fullPage);
  const cached = getFromCache(cacheKey);
  if (cached) {
    console.log('[video-engine] Screenshot cache hit:', url);
    return cached;
  }

  if (activeJobs >= MAX_CONCURRENT) {
    throw new Error('Too many concurrent requests. Try again later.');
  }

  activeJobs++;
  let context = null;

  try {
    const b = await initBrowser();
    context = await b.newContext({ viewport: { width, height } });
    const page = await context.newPage();

    await page.route('**/*.{woff,woff2,ttf,otf}', r => r.abort());
    await page.route('**/*.{mp4,webm,ogg}', r => r.abort());

    await page.goto(url, { waitUntil: 'networkidle', timeout: 20000 });
    await page.waitForTimeout(600);
    await page.addStyleTag({ content: '::-webkit-scrollbar{display:none}*{scrollbar-width:none}' });

    // Cap full-page height to prevent massive screenshots (e.g. NeuralStackly = 20K+ px)
    const MAX_HEIGHT = 6000;
    let screenshotOpts = { type: 'png', fullPage };
    if (fullPage) {
      const actualH = await page.evaluate(() => document.documentElement.scrollHeight);
      if (actualH > MAX_HEIGHT) {
        screenshotOpts = { type: 'png', fullPage: false, clip: { x: 0, y: 0, width, height: MAX_HEIGHT } };
      }
    }

    const buffer = await page.screenshot(screenshotOpts);

    setCache(cacheKey, buffer);
    console.log(`[video-engine] Screenshot captured: ${url} -> ${(buffer.length / 1024).toFixed(0)}KB`);
    return buffer;

  } finally {
    activeJobs--;
    if (context) await context.close().catch(() => {});
  }
}

// ─── Full Pipeline ───────────────────────────────────────────────────────────

async function generateVideo(url, options = {}) {
  const {
    template = 'showcase',
    duration = 8,
    viewportW = VIEWPORT_W,
    viewportH = VIEWPORT_H,
  } = options;

  console.log(`[video-engine] Generating video: ${url} template=${template} duration=${duration}s`);

  // Step 1: Layout analysis (extracts title, accent, theme, callouts)
  const layout = await analyzeLayout(url, { viewportW, viewportH });

  // Step 2: Plan animation (showcase template with 5 phases)
  const plan = planAnimation(layout, { template, totalDuration: duration, viewportW, viewportH });

  // Step 3: Take full-page screenshot
  const screenshot = await takeScreenshot(url, { width: viewportW, height: viewportH, fullPage: true });

  // Step 4: Render video with browser chrome, callouts, and subtle zoom
  const video = await renderVideo(screenshot, plan, { viewportW, viewportH, layoutData: layout });

  return { video, layout, plan };
}

// ─── HTTP Server ─────────────────────────────────────────────────────────────

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Requested-With');
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data, null, 2));
}

function sendError(res, status, message) {
  console.error(`[video-engine] Error ${status}: ${message}`);
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: message }));
}

const server = http.createServer(async (req, res) => {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const pathname = req.url.split('?')[0];

  // ── GET /health ────────────────────────────────────────────────────────────
  if (pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'ok',
      browser: browser?.isConnected() ? 'connected' : 'not started',
      activeJobs,
      cacheSize: cache.size,
      uptime: process.uptime(),
    }));
    return;
  }

  // ── GET /analyze?url=... ──────────────────────────────────────────────────
  if (pathname === '/analyze') {
    try {
      const params = new URL(req.url, `http://localhost:${PORT}`).searchParams;
      const url = params.get('url');
      if (!url) return sendError(res, 400, 'Missing url parameter');

      const layout = await analyzeLayout(url, {
        viewportW: Math.min(Math.max(parseInt(params.get('width')) || VIEWPORT_W, 320), 3840),
        viewportH: Math.min(Math.max(parseInt(params.get('height')) || VIEWPORT_H, 240), 2160),
      });
      sendJson(res, 200, layout);
    } catch (err) {
      sendError(res, 500, err.message);
    }
    return;
  }

  // ── GET /screenshot?url=...&width=...&height=... ────────────────────────────
  if (pathname === '/screenshot') {
    try {
      const params = new URL(req.url, `http://localhost:${PORT}`).searchParams;
      const url = params.get('url');
      if (!url) return sendError(res, 400, 'Missing url parameter');

      const buffer = await takeScreenshot(url, {
        width: Math.min(Math.max(parseInt(params.get('width')) || VIEWPORT_W, 320), 3840),
        height: Math.min(Math.max(parseInt(params.get('height')) || VIEWPORT_H, 240), 2160),
        fullPage: params.get('fullPage') === 'true',
      });
      res.writeHead(200, {
        'Content-Type': 'image/png',
        'Content-Length': buffer.length,
        'Cache-Control': 'public, max-age=600',
        'X-Screenshot-Engine': 'sitereel-playwright',
      });
      res.end(buffer);
    } catch (err) {
      sendError(res, 500, err.message);
    }
    return;
  }

  // ── GET /generate?url=...&template=...&duration=... ───────────────────────
  if (pathname === '/generate') {
    req.setTimeout(120000);

    try {
      const params = new URL(req.url, `http://localhost:${PORT}`).searchParams;
      const url = params.get('url');
      if (!url) return sendError(res, 400, 'Missing url parameter');

      let parsedUrl;
      try {
        parsedUrl = new URL(url);
        if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new Error();
      } catch {
        return sendError(res, 400, 'Invalid URL. Must be http:// or https://');
      }

      const template = params.get('template') || 'showcase';
      const duration = Math.min(Math.max(parseFloat(params.get('duration')) || 8, 4), 30);

      if (!['showcase', 'cinematic-zoom', 'pan-scroll'].includes(template)) {
        return sendError(res, 400, 'Invalid template. Choose: showcase, cinematic-zoom, pan-scroll');
      }

      console.log(`[video-engine] /generate: url=${url} template=${template} duration=${duration}s`);

      const { video, layout, plan } = await generateVideo(parsedUrl.href, {
        template,
        duration,
        viewportW: VIEWPORT_W,
        viewportH: VIEWPORT_H,
      });

      res.writeHead(200, {
        'Content-Type': 'video/webm',
        'Content-Length': video.length,
        'Content-Disposition': `inline; filename="sitereel-${template}.webm"`,
        'Cache-Control': 'no-cache',
        'X-Video-Duration': String(plan.totalDuration),
        'X-Video-Regions': String(layout.regions.length),
        'X-Video-Engine': 'sitereel-video-engine-v2',
        'X-Page-Title': (layout.title || '').replace(/[^\x20-\x7E]/g, '').substring(0, 100),
        'X-Page-Theme': layout.theme || 'unknown',
        'X-Page-Accent': layout.accentColor || '#6366f1',
        'X-Analysis-Sections': String(layout.totalSections),
        'X-Animation-Template': template,
      });
      res.end(video);

      console.log(`[video-engine] Delivered video: ${(video.length / 1024).toFixed(0)}KB`);

    } catch (err) {
      console.error(`[video-engine] /generate error: ${err.message}`);
      console.error(err.stack);
      sendError(res, 500, err.message);
    }
    return;
  }

  // ── 404 ───────────────────────────────────────────────────────────────────
  sendJson(res, 404, {
    error: 'Not found',
    endpoints: [
      'GET /health',
      'GET /analyze?url=https://example.com',
      'GET /screenshot?url=https://example.com',
      'GET /generate?url=https://example.com&template=showcase|cinematic-zoom|pan-scroll&duration=8',
    ],
  });
});

// ─── Startup ─────────────────────────────────────────────────────────────────

async function shutdown() {
  console.log('\n[video-engine] Shutting down...');
  if (browser) await browser.close().catch(() => {});
  server.close();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(PORT, () => {
  console.log(`[video-engine] Server running on http://localhost:${PORT}`);
  console.log(`[video-engine] Endpoints:`);
  console.log(`  GET /health`);
  console.log(`  GET /analyze?url=<url>&width=1920&height=1080`);
  console.log(`  GET /screenshot?url=<url>&width=1920&height=1080&fullPage=true`);
  console.log(`  GET /generate?url=<url>&template=showcase|cinematic-zoom|pan-scroll&duration=8`);
  console.log(`[video-engine] Pre-warming browser...`);
  initBrowser().catch(e => console.error('[video-engine] Browser init failed:', e.message));
});
