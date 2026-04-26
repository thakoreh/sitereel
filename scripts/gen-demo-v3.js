// Generate demo video using our IN-HOUSE screenshot engine + cinematic animation
const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });

  // Step 1: Take a REAL screenshot with our in-house Playwright engine
  console.log('Taking screenshot of sitereel landing page...');
  await page.goto('https://thakoreh.github.io/sitereel/', { waitUntil: 'networkidle', timeout: 20000 });
  await page.waitForTimeout(1500);
  // Hide scrollbars
  await page.addStyleTag({ content: '::-webkit-scrollbar { display: none; } * { scrollbar-width: none; }' });
  const screenshotBuf = await page.screenshot({ type: 'png' });
  const screenshotBase64 = screenshotBuf.toString('base64');
  console.log('Screenshot captured:', (screenshotBuf.length / 1024).toFixed(0), 'KB');

  // Step 2: Generate the video using the screenshot
  const chunks = [];
  await page.exposeFunction('saveChunk', (base64) => {
    chunks.push(Buffer.from(base64, 'base64'));
  });
  await page.exposeFunction('saveComplete', (base64) => {
    chunks.push(Buffer.from(base64, 'base64'));
  });

  // Navigate to create page so MediaRecorder/GSAP deps are available
  await page.goto('https://thakoreh.github.io/sitereel/create', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  console.log('Generating cinematic promo video...');

  await page.evaluate(async (screenshotDataUrl) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1920; canvas.height = 1080;
    document.body.appendChild(canvas);
    canvas.style.cssText = 'position:fixed;top:0;left:0;z-index:99999;width:100vw;height:100vh';
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Load the real screenshot
    const img = new Image();
    img.src = 'data:image/png;base64,' + screenshotDataUrl;
    await new Promise(r => { img.onload = r; });
    console.log('Screenshot loaded:', img.width, 'x', img.height);

    const duration = 8;
    const stream = canvas.captureStream(30);
    let mimeType = 'video/webm;codecs=vp9';
    if (!MediaRecorder.isTypeSupported(mimeType)) {
      mimeType = 'video/webm;codecs=vp8';
      if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = 'video/webm';
    }

    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8000000 });
    const recChunks = [];
    recorder.ondataavailable = e => { if (e.data.size > 0) recChunks.push(e.data); };

    return new Promise(resolve => {
      recorder.onstop = async () => {
        const blob = new Blob(recChunks, { type: mimeType });
        const reader = new FileReader();
        reader.onload = async () => {
          await window.saveComplete(reader.result.split(',')[1]);
          resolve(blob.size);
        };
        reader.readAsDataURL(blob);
      };

      recorder.start(100);

      // Particles
      const particles = Array.from({ length: 40 }, () => ({
        x: Math.random() * 1920, y: Math.random() * 1080,
        size: Math.random() * 1.8 + 0.4,
        speed: Math.random() * 0.4 + 0.1,
        opacity: Math.random() * 0.2 + 0.05,
        drift: (Math.random() - 0.5) * 0.2,
      }));

      const startTime = performance.now();

      function render() {
        const elapsed = (performance.now() - startTime) / 1000;
        const p = Math.min(elapsed / duration, 1);

        ctx.clearRect(0, 0, 1920, 1080);
        ctx.fillStyle = '#09090b';
        ctx.fillRect(0, 0, 1920, 1080);

        // === 4-PHASE CINEMATIC ANIMATION ===
        let scale, panX, panY, opacity;
        const FADE_IN = 0.8;
        const ZOOM_PHASE = 5.5;
        const HOLD = 1.2;
        const FADE_OUT = 0.5;

        if (elapsed < FADE_IN) {
          // Phase 1: Start zoomed into the hero heading area, fade in
          const t = elapsed / FADE_IN;
          const ease = t * t * (3 - 2 * t); // smoothstep
          scale = 2.2 - ease * 0.3;
          panX = -280 + ease * 40;
          panY = -180 + ease * 20;
          opacity = ease;
        } else if (elapsed < FADE_IN + ZOOM_PHASE) {
          // Phase 2: Slow cinematic zoom out revealing the full page
          const t = (elapsed - FADE_IN) / ZOOM_PHASE;
          const ease = 1 - Math.pow(1 - t, 2.5); // ease out
          scale = 1.9 - ease * 1.0;
          panX = -240 + ease * 240 + Math.sin(t * Math.PI * 0.8) * 25;
          panY = -160 + ease * 160 + Math.cos(t * Math.PI * 0.5) * 15;
          opacity = 1;
        } else if (elapsed < FADE_IN + ZOOM_PHASE + HOLD) {
          // Phase 3: Hold full page, subtle breathing
          const t = (elapsed - FADE_IN - ZOOM_PHASE) / HOLD;
          scale = 0.9 + Math.sin(t * Math.PI) * 0.02;
          panX = Math.sin(t * Math.PI * 2) * 3;
          panY = Math.cos(t * Math.PI) * 2;
          opacity = 1;
        } else {
          // Phase 4: Fade out with slight scale down
          const t = (elapsed - FADE_IN - ZOOM_PHASE - HOLD) / FADE_OUT;
          const ease = t * t;
          scale = 0.9 - ease * 0.08;
          panX = 0; panY = 0;
          opacity = 1 - ease;
        }

        // Draw screenshot
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, opacity));
        ctx.translate(1920 / 2, 1080 / 2);
        ctx.scale(scale, scale);
        ctx.translate(-panX - img.width / 2, -panY - img.height / 2);
        ctx.drawImage(img, 0, 0);
        ctx.restore();

        // === OVERLAYS ===

        // Light leak — warm sweep during zoom phase
        if (elapsed > 0.5 && elapsed < 5) {
          const leakT = (elapsed - 0.5) / 4.5;
          const leakX = -600 + leakT * 3200;
          const lg = ctx.createLinearGradient(leakX - 400, 0, leakX + 400, 0);
          lg.addColorStop(0, 'rgba(255,180,80,0)');
          lg.addColorStop(0.45, 'rgba(255,200,100,0.035)');
          lg.addColorStop(0.5, 'rgba(255,220,150,0.05)');
          lg.addColorStop(0.55, 'rgba(255,200,100,0.035)');
          lg.addColorStop(1, 'rgba(255,180,80,0)');
          ctx.fillStyle = lg;
          ctx.fillRect(0, 0, 1920, 1080);
        }

        // Cinematic vignette
        const vig = ctx.createRadialGradient(960, 540, 350, 960, 540, 1100);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(0.5, 'rgba(0,0,0,0.05)');
        vig.addColorStop(1, 'rgba(0,0,0,0.55)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, 1920, 1080);

        // Letterbox top
        const topBar = ctx.createLinearGradient(0, 0, 0, 50);
        topBar.addColorStop(0, 'rgba(0,0,0,0.6)');
        topBar.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = topBar;
        ctx.fillRect(0, 0, 1920, 50);

        // Letterbox bottom
        const botBar = ctx.createLinearGradient(0, 1030, 0, 1080);
        botBar.addColorStop(0, 'rgba(0,0,0,0)');
        botBar.addColorStop(1, 'rgba(0,0,0,0.6)');
        ctx.fillStyle = botBar;
        ctx.fillRect(0, 1030, 1920, 50);

        // Particles
        particles.forEach(pt => {
          pt.y -= pt.speed;
          pt.x += pt.drift;
          if (pt.y < -5) { pt.y = 1085; pt.x = Math.random() * 1920; }
          if (pt.x < 0) pt.x = 1920;
          if (pt.x > 1920) pt.x = 0;
          ctx.fillStyle = `rgba(255,255,255,${pt.opacity})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        });

        // URL watermark
        if (elapsed > 1 && elapsed < duration - 0.5) {
          const wmAlpha = Math.min(0.25, (elapsed - 1) * 0.3) * Math.min(0.25, (duration - 0.5 - elapsed) * 0.3);
          ctx.globalAlpha = 1;
          ctx.fillStyle = `rgba(255,255,255,${Math.max(0, wmAlpha).toFixed(3)})`;
          ctx.font = '13px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText('sitereel.io', 1890, 1062);
          ctx.textAlign = 'left';
        }

        if (elapsed < duration) {
          requestAnimationFrame(render);
        } else {
          setTimeout(() => { if (recorder.state === 'recording') recorder.stop(); }, 200);
        }
      }

      requestAnimationFrame(render);
    });
  }, screenshotBase64);

  const finalBuffer = Buffer.concat(chunks);
  fs.writeFileSync('/Users/hiren/microsaas-projects/sitereel/public/demo.webm', finalBuffer);
  console.log(`Demo video saved: ${(finalBuffer.length / 1024).toFixed(0)} KB`);

  await browser.close();
})();
