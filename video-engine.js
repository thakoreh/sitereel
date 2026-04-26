/**
 * SiteReel Smart Video Generation Engine
 * 
 * A complete Node.js server that:
 *   1. Analyzes page layout via Playwright
 *   2. Plans camera paths through detected regions
 *   3. Renders Ken-Burns-style videos via FFmpeg zoompan
 * 
 * Usage: node video-engine.js [--port 3456]
 */

'use strict';

const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

// ─── Constants ────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3456;
const PLAYWRIGHT_PATH = path.join(os.homedir(), '.hermes', 'hermes-agent', 'node_modules', 'playwright');

// ─── Load Playwright ─────────────────────────────────────────────────────────
// Use absolute require to avoid module resolution issues
const { chromium } = require(PLAYWRIGHT_PATH);

const VIEWPORT_W = 1920;
const VIEWPORT_H = 1080;
const FPS = 30;
const VIDEO_BITRATE = '8M';
const OUTPUT_CODEC = 'libvpx';    // VP8 — 5x faster than VP9 for zoompan
const OUTPUT_EXT = 'webm';
// Cache TTL: 10 minutes
const CACHE_TTL = 10 * 60 * 1000;
const MAX_CONCURRENT = 3;

// ─── Global State ─────────────────────────────────────────────────────────────

let browser = null;
let activeJobs = 0;

// In-memory cache for screenshots and analysis
// Map<key, { buffer, timestamp }>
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
  // Prune if too large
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

/**
 * Navigate to a URL, extract all major visible elements, group them into
 * sections, score each section, and return the top regions plus page dims.
 */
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
    context = await b.newContext({
      viewport: { width: viewportW, height: viewportH }
    });

    const page = await context.newPage();

    // Block heavy resources for speed
    await page.route('**/*.{woff,woff2,ttf,otf}', r => r.abort());
    await page.route('**/*.{mp4,webm,ogg}', r => r.abort());
    await page.route('**/*.css', r => r.continue());

    await page.goto(url, { waitUntil: 'networkidle', timeout: 20000 });
    await page.waitForTimeout(800);

    // Hide scrollbars
    await page.addStyleTag({ content: '::-webkit-scrollbar{display:none}*{scrollbar-width:none}' });

    // ── Extract Elements ────────────────────────────────────────────────────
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
        // Skip invisible elements
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
          return null;
        }
        const rect = el.getBoundingClientRect();
        // Skip zero-size elements
        if (rect.width < 10 || rect.height < 10) return null;

        // Get text content (first 50 chars, trimmed)
        let text = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50);

        // Get computed background color
        let bg = style.backgroundColor;
        // Simplify rgb(a) strings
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

    // Full page dimensions
    const fullPageW = await page.evaluate(() => document.documentElement.scrollWidth);
    const fullPageH = await page.evaluate(() => document.documentElement.scrollHeight);

    // ── Group into Sections ──────────────────────────────────────────────────
    // Sort by vertical position (y)
    const sorted = [...elements].sort((a, b) => a.y - b.y);

    // Group: elements within 200px of each other = same section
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
        let elScore = area / 10000; // base: area-weighted

        // Bonuses
        if (['h1', 'h2', 'h3'].includes(el.tag)) {
          elScore *= 3;
          elScore += 500;
        }
        if (el.tag === 'nav') elScore += 200;
        if (el.tag === 'header') elScore += 150;
        if (el.tag === 'footer') elScore += 50;
        if (el.tag === 'button') {
          elScore *= 2;
          elScore += 300;
        }
        if (el.tag === 'img') {
          elScore *= 1.5;
          elScore += 200;
        }
        if (el.className && /(hero|Hero|cta|CTA|feature|Feature|pricing|Pricing|banner|Banner|callout|Callout)/.test(el.className)) {
          elScore *= 2.5;
          elScore += 400;
        }
        if (el.width > fullPageW * 0.6) elScore *= 1.5; // full-width elements
        if (el.height > 300) elScore *= 1.3;

        el.score = elScore;
        if (elScore > primaryScore) {
          primaryScore = elScore;
          primaryElement = el;
        }
        score += elScore;
      }

      section.score = score;
      section.primaryElement = primaryElement;
      section.width = fullPageW;
      section.height = section.maxY - section.minY;
      section.centerX = fullPageW / 2;
      section.centerY = section.minY + section.height / 2;
    }

    // Sort sections by score descending
    sections.sort((a, b) => b.score - a.score);

    // Pick top 4 regions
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
        tag: e.tag,
        className: e.className,
        x: e.x,
        y: e.y,
        width: e.width,
        height: e.height,
        text: e.text,
        bg: e.bg,
        score: Math.round(e.score),
      })),
    }));

    const result = {
      url,
      viewport: { width: viewportW, height: viewportH },
      fullPage: { width: fullPageW, height: fullPageH },
      totalSections: sections.length,
      regions: topRegions,
      allElementsCount: elements.length,
    };

    setCache(cacheKey, result);
    console.log(`[video-engine] Analyzed ${url}: ${sections.length} sections, top region score=${topRegions[0]?.score}`);
    return result;

  } finally {
    activeJobs--;
    if (context) await context.close().catch(() => {});
  }
}

// ─── Module 2: Animation Planner ─────────────────────────────────────────────

/**
 * Given layout analysis + template name, produce an array of camera keyframes.
 * Each keyframe: { time, x, y, zoom, duration }
 *   time      = start time in seconds
 *   x, y      = top-left of viewport on full-page canvas (in pixels)
 *   zoom      = scale factor (1 = full page visible in viewport)
 *   duration  = how long this segment lasts (seconds)
 */
function planAnimation(layoutData, options = {}) {
  const {
    template = 'cinematic-zoom',
    totalDuration = 8,
    viewportW = VIEWPORT_W,
    viewportH = VIEWPORT_H,
  } = options;

  const { fullPage, regions } = layoutData;
  const fpW = fullPage.width;
  const fpH = fullPage.height;

  // How many regions to actually use
  const useRegions = regions.slice(0, 3);
  const numRegions = useRegions.length || 1;

  // Determine per-segment duration
  // For 8s total: fade-in 0.5s, transitions ~1.5s each, fade-out 0.5s
  const fadeDur = 0.5;
  const segmentDur = Math.max(1.5, (totalDuration - fadeDur * 2) / Math.max(numRegions, 1));
  const keyframes = [];

  if (template === 'cinematic-zoom') {
    // ── Cinematic Zoom ───────────────────────────────────────────────────────
    // Start zoomed into #1 region, slowly zoom out to reveal full page
    const r = useRegions[0];
    if (!r) {
      // Fallback: just pan across the page
      keyframes.push({ time: 0, x: 0, y: 0, zoom: 1, duration: totalDuration });
    } else {
      // Zoomed-in view of the primary element
      const el = r.primaryElement || r.elements?.[0];
      const cx = el ? el.x + el.width / 2 : r.centerX;
      const cy = el ? el.y + el.height / 2 : r.centerY;

      // Start: zoomed in to fill most of the viewport
      const startZoom = clamp(Math.min(viewportW / (el?.width || fpW), viewportH / (el?.height || fpH)) * 0.85, 1.5, 4);
      const startX = clamp(cx * startZoom - viewportW / 2, 0, fpW * startZoom - viewportW);
      const startY = clamp(cy * startZoom - viewportH / 2, 0, fpH * startZoom - viewportH);

      // End: full page visible
      const endZoom = Math.min(viewportW / fpW, viewportH / fpH);
      const endX = fpW * endZoom - viewportW;
      const endY = fpH * endZoom - viewportH;

      // Fade in from black (handled separately in renderer)
      keyframes.push({ time: 0, x: startX, y: startY, zoom: startZoom, duration: totalDuration * 0.3 });
      keyframes.push({ time: totalDuration * 0.3, x: startX * 0.7, y: startY * 0.7, zoom: startZoom * 0.9, duration: totalDuration * 0.4 });
      keyframes.push({ time: totalDuration * 0.7, x: endX * 0.5, y: endY * 0.5, zoom: Math.max(endZoom, 1), duration: totalDuration * 0.3 });
    }

  } else if (template === 'pan-scroll') {
    // ── Pan Scroll ───────────────────────────────────────────────────────────
    // Smoothly scroll from top to bottom of page
    const scrollPages = Math.ceil(fpH / fpH); // just 1 page worth for viewport
    const startZoom = Math.min(viewportW / fpW, viewportH / fpH);
    const startX = 0;
    const startY = 0;
    const endX = 0;
    const endY = fpH * startZoom - viewportH;

    // Fade in
    keyframes.push({ time: 0, x: startX, y: startY, zoom: startZoom, duration: fadeDur });
    // Scroll down
    keyframes.push({ time: fadeDur, x: startX, y: startY, zoom: startZoom, duration: totalDuration - fadeDur * 2 });
    // Fade out
    keyframes.push({ time: totalDuration - fadeDur, x: startX, y: clamp(endY, 0, fpH * startZoom - viewportH), zoom: startZoom, duration: fadeDur });

  } else {
    // ── Spotlight ────────────────────────────────────────────────────────────
    // Visit top 3 regions sequentially with a zoom
    const startZoom = Math.min(viewportW / fpW, viewportH / fpH);
    const fadeInDur = fadeDur;
    let t = fadeInDur;

    // Fade in on region 1
    const r0 = useRegions[0];
    const cx0 = r0 ? (r0.primaryElement?.x + r0.primaryElement?.width / 2 || r0.centerX) : fpW / 2;
    const cy0 = r0 ? (r0.primaryElement?.y + r0.primaryElement?.height / 2 || r0.centerY) : fpH * 0.3;
    const zoom0 = clamp(Math.min(viewportW / (r0?.primaryElement?.width || 800), viewportH / (r0?.primaryElement?.height || 400)) * 0.8, 1.5, 3);
    const x0 = clamp(cx0 * zoom0 - viewportW / 2, 0, fpW * zoom0 - viewportW);
    const y0 = clamp(cy0 * zoom0 - viewportH / 2, 0, fpH * zoom0 - viewportH);

    keyframes.push({ time: 0, x: x0, y: y0, zoom: zoom0, duration: fadeInDur });
    keyframes.push({ time: t, x: x0, y: y0, zoom: zoom0, duration: segmentDur });
    t += segmentDur;

    // Transition to region 2
    if (useRegions[1]) {
      const r1 = useRegions[1];
      const cx1 = r1.primaryElement ? r1.primaryElement.x + r1.primaryElement.width / 2 : r1.centerX;
      const cy1 = r1.primaryElement ? r1.primaryElement.y + r1.primaryElement.height / 2 : r1.centerY;
      const zoom1 = clamp(Math.min(viewportW / (r1.primaryElement?.width || 600), viewportH / (r1.primaryElement?.height || 300)) * 0.8, 1.2, 3);
      const x1 = clamp(cx1 * zoom1 - viewportW / 2, 0, fpW * zoom1 - viewportW);
      const y1 = clamp(cy1 * zoom1 - viewportH / 2, 0, fpH * zoom1 - viewportH);

      keyframes.push({ time: t, x: x1, y: y1, zoom: zoom1, duration: Math.min(segmentDur, totalDuration - t - fadeDur) });
      t += segmentDur;
    }

    // Transition to region 3
    if (useRegions[2]) {
      const r2 = useRegions[2];
      const cx2 = r2.primaryElement ? r2.primaryElement.x + r2.primaryElement.width / 2 : r2.centerX;
      const cy2 = r2.primaryElement ? r2.primaryElement.y + r2.primaryElement.height / 2 : r2.centerY;
      const zoom2 = clamp(Math.min(viewportW / (r2.primaryElement?.width || 600), viewportH / (r2.primaryElement?.height || 300)) * 0.8, 1.2, 3);
      const x2 = clamp(cx2 * zoom2 - viewportW / 2, 0, fpW * zoom2 - viewportW);
      const y2 = clamp(cy2 * zoom2 - viewportH / 2, 0, fpH * zoom2 - viewportH);

      keyframes.push({ time: t, x: x2, y: y2, zoom: zoom2, duration: Math.min(segmentDur, totalDuration - t - fadeDur) });
      t += segmentDur;
    }

    // Pull back to full page, fade out
    const endZoom = startZoom;
    const endX = 0;
    const endY = clamp(fpH * endZoom - viewportH, 0, fpH * endZoom - viewportH);
    keyframes.push({ time: totalDuration - fadeDur, x: endX, y: endY, zoom: endZoom, duration: fadeDur });
  }

  // Ensure total duration matches
  const computedDuration = keyframes.reduce((sum, k) => sum + k.duration, 0);
  if (Math.abs(computedDuration - totalDuration) > 0.5) {
    // Re-scale durations to match target
    const scale = totalDuration / computedDuration;
    let acc = 0;
    for (const k of keyframes) {
      const newDur = k.duration * scale;
      k.time = acc;
      acc += newDur;
      k.duration = newDur;
    }
  }

  // Normalize: fill in actual start times
  let acc = 0;
  for (const k of keyframes) {
    k.time = acc;
    acc += k.duration;
  }

  return {
    template,
    totalDuration: Math.round(totalDuration * 10) / 10,
    viewport: { width: viewportW, height: viewportH },
    fullPage: { width: fpW, height: fpH },
    keyframes: keyframes.map(k => ({
      time: Math.round(k.time * 100) / 100,
      x: Math.round(k.x),
      y: Math.round(k.y),
      zoom: Math.round(k.zoom * 1000) / 1000,
      duration: Math.round(k.duration * 100) / 100,
    })),
  };
}

// ─── Module 3: Video Renderer ───────────────────────────────────────────────

/**
 * Convert a keyframe into FFmpeg zoompan filter parameters.
 * Returns an object with { z_expr, x_expr, d_frames, s_str }
 */
function keyframeToZoompan(kf, fpW, fpH, viewportW, viewportH, fps) {
  const { x, y, zoom, duration } = kf;
  const dFrames = Math.round(duration * fps);

  // zoom: how much to scale the full-page image
  const zExpr = zoom.toFixed(4);

  // x/y: pan position on the scaled full-page canvas
  // x = scaled_x_position - (viewport_width / 2)
  // We want the center of viewport to be at (x + viewportW/2) on the scaled image
  const xCenter = x + viewportW / 2;
  const yCenter = y + viewportH / 2;
  // The top-left of viewport on the zoomed image:
  // zoomed_image_x = xCenter * zoom - viewportW/2
  const panX = `(${xCenter}*${zoom}-${viewportW}/2)`;
  const panY = `(${yCenter}*${zoom}-${viewportH}/2)`;

  return {
    zExpr,
    xExpr: panX,
    yExpr: panY,
    dFrames,
    s: `${viewportW}x${viewportH}`,
  };
}

/**
 * Generate a vignette overlay filter (darkens edges).
 * Returns a FFmpeg filter string for vignetting.
 */
function generateVignetteFilter(intensity = 0.3) {
  // Use lavfi vignette filter with a slight darkness
  return `vignette=PI/4:eval=frame:gr=0.75:gr_mode=mult`;
}

/**
 * Generate letterbox (black bars) using pad filter.
 */
function generateLetterboxFilter(vpW, vpH, targetW, targetH) {
  const scale = Math.min(targetW / vpW, targetH / vpH);
  const scaledW = Math.round(vpW * scale);
  const scaledH = Math.round(vpH * scale);
  const padH = targetH - scaledH;
  const padW = targetW - scaledW;
  if (padH <= 0 && padW <= 0) return null;
  const padTop = Math.floor(padH / 2);
  const padBottom = padH - padTop;
  const padLeft = Math.floor(padW / 2);
  const padRight = padW - padLeft;
  return `scale=${scaledW}:${scaledH},pad=${targetW}:${targetH}:${padLeft}:${padTop}:color=black`;
}

/**
 * Render video from a screenshot PNG buffer and keyframes.
 * Returns a Promise<Buffer> with the WebM video data.
 */
async function renderVideo(screenshotBuffer, animationPlan, options = {}) {
  const {
    viewportW = VIEWPORT_W,
    viewportH = VIEWPORT_H,
    fps = FPS,
    bitrate = VIDEO_BITRATE,
    codec = OUTPUT_CODEC,
    tempDir = os.tmpdir(),
  } = options;

  const { keyframes, fullPage, totalDuration } = animationPlan;
  const fpW = fullPage.width;
  const fpH = fullPage.height;

  if (!keyframes || keyframes.length === 0) {
    throw new Error('No keyframes to render');
  }

  const tmpPrefix = `sitereel-${randomId()}-`;
  const segmentFiles = [];

  try {
    // ── Pre-process: brighten dark screenshots ──────────────────────────────
    const tmpScreenshot = path.join(tempDir, `${tmpPrefix}input.png`);
    await fs.promises.writeFile(tmpScreenshot, screenshotBuffer);
    
    // Analyze brightness and boost if dark
    const brightenedPng = path.join(tempDir, `${tmpPrefix}bright.png`);
    await new Promise((resolve, reject) => {
      const ff = spawn('/usr/local/bin/ffmpeg', [
        '-y', '-i', tmpScreenshot,
        '-vf', 'eq=brightness=0.18:contrast=1.35:saturation=1.2',
        brightenedPng,
      ]);
      let stderr = '';
      ff.stderr.on('data', d => { stderr += d.toString(); });
      ff.on('close', code => { code === 0 ? resolve() : reject(new Error(stderr.slice(-300))); });
      ff.on('error', reject);
    });
    const processedBuffer = await fs.promises.readFile(brightenedPng);
    
    // ── Render each keyframe segment ─────────────────────────────────────────
    for (let i = 0; i < keyframes.length; i++) {
      const kf = keyframes[i];
      const zp = keyframeToZoompan(kf, fpW, fpH, viewportW, viewportH, fps);
      const outFile = path.join(tempDir, `${tmpPrefix}seg${i}.webm`);
      segmentFiles.push(outFile);

      const dFrames = zp.dFrames;
      if (dFrames < 1) continue;

      const zoompanFilter = `zoompan=z='${zp.zExpr}':x='${zp.xExpr}':y='${zp.yExpr}':d=${dFrames}:s=${zp.s}:fps=${fps}`;

      const ffmpegArgs = [
        '-y',
        '-loop', '1',
        '-i', brightenedPng,
        '-vf', zoompanFilter,
        '-t', String(dFrames / fps),
        '-c:v', codec,
        '-b:v', bitrate,
        '-deadline', 'realtime',
        '-row-mt', '1',
        outFile,
      ];

      await new Promise((resolve, reject) => {
        const ffmpeg = spawn('/usr/local/bin/ffmpeg', ffmpegArgs);
        let stderr = '';
        ffmpeg.stderr.on('data', d => { stderr += d.toString(); });
        ffmpeg.on('close', code => {
          if (code === 0) resolve();
          else reject(new Error(`FFmpeg segment ${i} failed (code ${code}): ${stderr.slice(-500)}`));
        });
        ffmpeg.on('error', err => reject(err));
      });

      console.log(`[video-engine] Rendered segment ${i + 1}/${keyframes.length}: ${dFrames} frames -> ${path.basename(outFile)}`);
    }

    // ── Handle single segment case ──────────────────────────────────────────
    if (segmentFiles.length === 1) {
      // Just return the single segment after adding fade-in/fade-out
      const finalFile = path.join(tempDir, `${tmpPrefix}final.webm`);
      const fadeInFrames = Math.round(fps * 0.4);
      const fadeOutFrames = Math.round(fps * 0.4);
      const fadeTotal = fadeInFrames + fadeOutFrames;
      const totalFrames = keyframes[0].duration * fps;

      const ffmpegArgs = [
        '-y',
        '-i', segmentFiles[0],
        '-vf', `fade=in:st=0:d=${fadeInFrames / fps},fade=out:st=${(totalFrames - fadeOutFrames) / fps}:d=${fadeOutFrames / fps}`,
        '-c:v', codec,
        '-b:v', bitrate,
        '-deadline', 'realtime',
        '-row-mt', '1',
        '-r', String(fps),
        finalFile,
      ];

      await new Promise((resolve, reject) => {
        const ffmpeg = spawn('/usr/local/bin/ffmpeg', ffmpegArgs);
        let stderr = '';
        ffmpeg.stderr.on('data', d => { stderr += d.toString(); });
        ffmpeg.on('close', code => {
          if (code === 0) resolve();
          else reject(new Error(`FFmpeg fade failed: ${stderr.slice(-500)}`));
        });
        ffmpeg.on('error', err => reject(err));
      });

      const result = await fs.promises.readFile(finalFile);
      return result;
    }

    // ── Concatenate multiple segments ───────────────────────────────────────
    // Create concat file
    const concatFile = path.join(tempDir, `${tmpPrefix}concat.txt`);
    const concatContent = segmentFiles.map(f => `file '${f}'`).join('\n');
    await fs.promises.writeFile(concatFile, concatContent, 'utf8');

    const finalFile = path.join(tempDir, `${tmpPrefix}final.webm`);

    // Concatenate with fade-in/fade-out
    const fadeInFrames = Math.round(fps * 0.4);
    const fadeOutFrames = Math.round(fps * 0.4);
    const fadeTotal = fadeInFrames + fadeOutFrames;

    const ffmpegArgs = [
      '-y',
      '-f', 'concat',
      '-safe', '0',
      '-i', concatFile,
      '-vf', `fade=in:st=0:d=${fadeInFrames / fps},fade=out:st=${(totalDuration - fadeOutFrames / fps)}:d=${fadeOutFrames / fps}`,
      '-c:v', codec,
      '-b:v', bitrate,
      '-deadline', 'realtime',
      '-row-mt', '1',
      '-r', String(fps),
      finalFile,
    ];

    await new Promise((resolve, reject) => {
      const ffmpeg = spawn('/usr/local/bin/ffmpeg', ffmpegArgs);
      let stderr = '';
      ffmpeg.stderr.on('data', d => { stderr += d.toString(); });
      ffmpeg.on('close', code => {
        if (code === 0) resolve();
        else reject(new Error(`FFmpeg concat failed (code ${code}): ${stderr.slice(-800)}`));
      });
      ffmpeg.on('error', err => reject(err));
    });

    const result = await fs.promises.readFile(finalFile);
    console.log(`[video-engine] Final video: ${(result.length / 1024).toFixed(0)}KB, ${totalDuration}s`);
    return result;

  } finally {
    // Clean up temp files
    for (const f of segmentFiles) {
      await fs.promises.unlink(f).catch(() => {});
    }
    const concatFile = path.join(tempDir, `${tmpPrefix}concat.txt`);
    await fs.promises.unlink(concatFile).catch(() => {});
    // Clean up final file
    const finalFile = path.join(tempDir, `${tmpPrefix}final.webm`);
    await fs.promises.unlink(finalFile).catch(() => {});
  }
}

// ─── Screenshot Helper ────────────────────────────────────────────────────────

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

    const buffer = await page.screenshot({ type: 'png', fullPage });

    setCache(cacheKey, buffer);
    console.log(`[video-engine] Screenshot captured: ${url} -> ${(buffer.length / 1024).toFixed(0)}KB`);
    return buffer;

  } finally {
    activeJobs--;
    if (context) await context.close().catch(() => {});
  }
}

// ─── Full Pipeline ────────────────────────────────────────────────────────────

/**
 * Run the complete pipeline: analyze → plan → render → video buffer
 */
async function generateVideo(url, options = {}) {
  const {
    template = 'cinematic-zoom',
    duration = 8,
    viewportW = VIEWPORT_W,
    viewportH = VIEWPORT_H,
  } = options;

  // Step 1: Layout analysis
  console.log(`[video-engine] Analyzing layout: ${url}`);
  const layout = await analyzeLayout(url, { viewportW, viewportH });

  // Step 2: Plan animation
  console.log(`[video-engine] Planning animation: template=${template}, duration=${duration}s`);
  const plan = planAnimation(layout, { template, totalDuration: duration, viewportW, viewportH });

  // Step 3: Take full-page screenshot
  console.log(`[video-engine] Taking screenshot: ${url}`);
  const screenshot = await takeScreenshot(url, { width: viewportW, height: viewportH, fullPage: true });

  // Step 4: Render video
  console.log(`[video-engine] Rendering video...`);
  const video = await renderVideo(screenshot, plan, { viewportW, viewportH });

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
    // Long-running request — ensure we don't timeout
    req.setTimeout(120000);

    try {
      const params = new URL(req.url, `http://localhost:${PORT}`).searchParams;
      const url = params.get('url');
      if (!url) return sendError(res, 400, 'Missing url parameter');

      // Validate URL
      let parsedUrl;
      try {
        parsedUrl = new URL(url);
        if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new Error();
      } catch {
        return sendError(res, 400, 'Invalid URL. Must be http:// or https://');
      }

      const template = params.get('template') || 'cinematic-zoom';
      const duration = Math.min(Math.max(parseFloat(params.get('duration')) || 8, 4), 30);

      if (!['cinematic-zoom', 'pan-scroll', 'spotlight'].includes(template)) {
        return sendError(res, 400, 'Invalid template. Choose: cinematic-zoom, pan-scroll, spotlight');
      }

      console.log(`[video-engine] /generate: url=${url} template=${template} duration=${duration}s`);

      const { video, layout, plan } = await generateVideo(parsedUrl.href, {
        template,
        duration,
        viewportW: VIEWPORT_W,
        viewportH: VIEWPORT_H,
      });

      // Also return analysis JSON in headers for debugging
      res.writeHead(200, {
        'Content-Type': 'video/webm',
        'Content-Length': video.length,
        'Content-Disposition': `inline; filename="sitereel-${template}.webm"`,
        'Cache-Control': 'no-cache',
        'X-Video-Duration': String(plan.totalDuration),
        'X-Video-Regions': String(layout.regions.length),
        'X-Video-Engine': 'sitereel-video-engine-v1',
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

  // ── 404 ────────────────────────────────────────────────────────────────────
  sendJson(res, 404, {
    error: 'Not found',
    endpoints: [
      'GET /health',
      'GET /analyze?url=https://example.com',
      'GET /screenshot?url=https://example.com',
      'GET /generate?url=https://example.com&template=cinematic-zoom&duration=8',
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
  console.log(`  GET /generate?url=<url>&template=cinematic-zoom|pan-scroll|spotlight>&duration=8`);
  console.log(`[video-engine] Pre-warming browser...`);
  initBrowser().catch(e => console.error('[video-engine] Browser init failed:', e.message));
});
