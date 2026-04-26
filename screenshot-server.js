/**
 * SiteReel Screenshot Service
 * In-house Playwright-based screenshot grabber
 * 
 * Runs as a lightweight HTTP server on localhost.
 * SiteReel's client-side video engine calls this instead of thum.io/microlink.
 * 
 * Usage: node screenshot-server.js [--port 3456]
 */

const http = require('http');
const { chromium } = require('playwright');

const PORT = process.env.PORT || 3456;

let browser = null;
let activeJobs = 0;
const MAX_CONCURRENT = 3;
const cache = new Map(); // url -> { buffer, timestamp }
const CACHE_TTL = 10 * 60 * 1000; // 10 minutes

async function initBrowser() {
  if (!browser || !browser.isConnected()) {
    console.log('[screenshot] Launching browser...');
    browser = await chromium.launch({ 
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu']
    });
    console.log('[screenshot] Browser ready');
  }
  return browser;
}

async function takeScreenshot(url, options = {}) {
  const { width = 1920, height = 1080, fullPage = false, format = 'png', quality = 85 } = options;
  
  // Check cache
  const cacheKey = `${url}:${width}:${height}:${fullPage}:${format}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    console.log(`[screenshot] Cache hit: ${url}`);
    return cached.buffer;
  }

  if (activeJobs >= MAX_CONCURRENT) {
    throw new Error('Too many concurrent requests. Try again later.');
  }

  activeJobs++;
  const b = await initBrowser();
  const context = await b.newContext({ 
    viewport: { width, height },
    // Block heavy resources for speed
    // userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
  });
  
  try {
    const page = await context.newPage();
    
    // Block unnecessary resources for speed
    await page.route('**/*.{woff,woff2,ttf,otf}', route => route.abort());
    await page.route('**/*.{mp4,webm,ogg}', route => route.abort());
    
    await page.goto(url, { 
      waitUntil: 'networkidle', 
      timeout: 15000 
    });
    
    // Wait a bit for animations to settle
    await page.waitForTimeout(500);
    
    // Hide scrollbars for cleaner screenshots
    await page.addStyleTag({ content: '::-webkit-scrollbar { display: none; } * { scrollbar-width: none; }' });
    
    const type = format === 'jpeg' ? 'jpeg' : 'png';
    const buffer = await page.screenshot({ 
      type, 
      quality: type === 'jpeg' ? quality : undefined,
      fullPage 
    });
    
    // Cache it
    cache.set(cacheKey, { buffer, timestamp: Date.now() });
    
    // Prune old cache entries
    if (cache.size > 50) {
      const now = Date.now();
      for (const [k, v] of cache) {
        if (now - v.timestamp > CACHE_TTL) cache.delete(k);
      }
    }
    
    console.log(`[screenshot] Captured ${url} -> ${type} ${(buffer.length / 1024).toFixed(0)}KB`);
    return buffer;
    
  } finally {
    activeJobs--;
    await context.close();
  }
}

// HTTP server
const server = http.createServer(async (req, res) => {
  // CORS headers — allow our SiteReel client to call this
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }
  
  // Health check
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ 
      status: 'ok', 
      browser: browser?.isConnected() ? 'connected' : 'not started',
      activeJobs,
      cacheSize: cache.size 
    }));
    return;
  }
  
  // Screenshot endpoint: /screenshot?url=URL&width=1920&height=1080&format=png&fullPage=false
  if (req.url.startsWith('/screenshot')) {
    try {
      const params = new URL(req.url, `http://localhost:${PORT}`).searchParams;
      const url = params.get('url');
      
      if (!url) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Missing url parameter' }));
        return;
      }
      
      // Validate URL
      let parsedUrl;
      try {
        parsedUrl = new URL(url);
        if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new Error();
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid URL. Must be http:// or https://' }));
        return;
      }
      
      const width = Math.min(Math.max(parseInt(params.get('width')) || 1920, 320), 3840);
      const height = Math.min(Math.max(parseInt(params.get('height')) || 1080, 240), 2160);
      const fullPage = params.get('fullPage') === 'true';
      const format = params.get('format') === 'jpeg' ? 'jpeg' : 'png';
      
      const buffer = await takeScreenshot(parsedUrl.href, { width, height, fullPage, format });
      
      const contentType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
      res.writeHead(200, { 
        'Content-Type': contentType,
        'Content-Length': buffer.length,
        'Cache-Control': 'public, max-age=600',
        'X-Screenshot-Engine': 'sitereel-playwright'
      });
      res.end(buffer);
      
    } catch (err) {
      console.error(`[screenshot] Error: ${err.message}`);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }
  
  // 404 for everything else
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found. Use /screenshot?url=URL or /health' }));
});

// Graceful shutdown
async function shutdown() {
  console.log('\n[screenshot] Shutting down...');
  if (browser) await browser.close();
  server.close();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(PORT, () => {
  console.log(`[screenshot] Server running on http://localhost:${PORT}`);
  console.log(`[screenshot] Endpoints:`);
  console.log(`  GET /screenshot?url=<url>&width=1920&height=1080&format=png&fullPage=false`);
  console.log(`  GET /health`);
  // Pre-warm browser
  initBrowser().catch(e => console.error('[screenshot] Browser init failed:', e.message));
});
