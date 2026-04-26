// Generate demo video — REAL screenshot, cinematic showcase animation
const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });

  // Step 1: Take a REAL screenshot with Playwright
  console.log('Taking screenshot...');
  await page.goto('https://thakoreh.github.io/sitereel/', { waitUntil: 'networkidle', timeout: 20000 });
  await page.waitForTimeout(1500);
  await page.addStyleTag({ content: '::-webkit-scrollbar { display: none; } * { scrollbar-width: none; }' });
  const screenshotBuf = await page.screenshot({ type: 'png' });
  const screenshotBase64 = screenshotBuf.toString('base64');
  console.log('Screenshot:', (screenshotBuf.length / 1024).toFixed(0), 'KB');

  // Step 2: Generate the video
  const chunks = [];
  await page.exposeFunction('saveComplete', (base64) => {
    chunks.push(Buffer.from(base64, 'base64'));
  });

  await page.goto('https://thakoreh.github.io/sitereel/create', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  console.log('Generating video...');

  await page.evaluate(async (screenshotDataUrl) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1920; canvas.height = 1080;
    document.body.appendChild(canvas);
    canvas.style.cssText = 'position:fixed;top:0;left:0;z-index:99999;width:100vw;height:100vh';
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const img = new Image();
    img.src = 'data:image/png;base64,' + screenshotDataUrl;
    await new Promise(r => { img.onload = r; });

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

      const startTime = performance.now();

      function render() {
        const elapsed = (performance.now() - startTime) / 1000;
        const p = Math.min(elapsed / duration, 1);

        ctx.clearRect(0, 0, 1920, 1080);
        ctx.fillStyle = '#0a0a0a';
        ctx.fillRect(0, 0, 1920, 1080);

        // === ANIMATION: Show the real website clearly ===
        // The website IS the star. Light vignette only. No crushing dark overlays.
        let scale, panX, panY, opacity;

        if (p < 0.1) {
          // Fade in, slightly zoomed (1.05x)
          const t = p / 0.1;
          opacity = t;
          scale = 1.05;
          panX = 0; panY = -20;
        } else if (p < 0.6) {
          // Slow drift: zoom out to full view, slight left-to-right pan
          const t = (p - 0.1) / 0.5;
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; // ease in-out quad
          opacity = 1;
          scale = 1.05 - ease * 0.12; // 1.05 -> 0.93
          panX = ease * 40 - 20; // drift right
          panY = -20 + ease * 40; // drift down slightly
        } else if (p < 0.85) {
          // Hold, very subtle breathing
          const t = (p - 0.6) / 0.25;
          opacity = 1;
          scale = 0.93 + Math.sin(t * Math.PI) * 0.01;
          panX = 20 + Math.sin(t * Math.PI * 2) * 3;
          panY = 20 + Math.cos(t * Math.PI) * 2;
        } else {
          // Fade out
          const t = (p - 0.85) / 0.15;
          opacity = 1 - t * t;
          scale = 0.93 - t * 0.03;
          panX = 20; panY = 20;
        }

        // Draw the screenshot — centered, fitted
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, opacity));
        
        // Fit image to canvas while maintaining aspect ratio
        const imgAspect = img.width / img.height;
        const canvasAspect = 1920 / 1080;
        let drawW, drawH;
        if (imgAspect > canvasAspect) {
          drawW = 1920; drawH = 1920 / imgAspect;
        } else {
          drawH = 1080; drawW = 1080 * imgAspect;
        }

        ctx.translate(1920 / 2, 1080 / 2);
        ctx.scale(scale, scale);
        ctx.translate(panX, panY);
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();

        // === SUBTLE overlays — keep the screenshot visible and bright ===

        // Very light vignette — just edges, not crushing the center
        const vig = ctx.createRadialGradient(960, 540, 500, 960, 540, 1200);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(0.7, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(0,0,0,0.35)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, 1920, 1080);

        // Subtle light sweep during zoom phase
        if (p > 0.15 && p < 0.5) {
          const leakT = (p - 0.15) / 0.35;
          const leakX = -400 + leakT * 2800;
          const lg = ctx.createLinearGradient(leakX - 300, 0, leakX + 300, 0);
          lg.addColorStop(0, 'rgba(255,220,150,0)');
          lg.addColorStop(0.5, 'rgba(255,220,150,0.025)');
          lg.addColorStop(1, 'rgba(255,220,150,0)');
          ctx.fillStyle = lg;
          ctx.fillRect(0, 0, 1920, 1080);
        }

        // Floating particles — very subtle
        for (let i = 0; i < 25; i++) {
          const seed = i * 137.5;
          const px = ((seed * 7.3 + elapsed * (8 + (i % 5) * 2)) % 1920);
          const py = ((seed * 3.7 - elapsed * (3 + (i % 3))) % 1080 + 1080) % 1080;
          const pOpacity = 0.04 + (i % 4) * 0.02;
          const pSize = 0.5 + (i % 3) * 0.4;
          ctx.fillStyle = `rgba(255,255,255,${pOpacity})`;
          ctx.beginPath();
          ctx.arc(px, py, pSize, 0, Math.PI * 2);
          ctx.fill();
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
  const outPath = '/Users/hiren/microsaas-projects/sitereel/public/demo.webm';
  fs.writeFileSync(outPath, finalBuffer);
  console.log('Demo video:', (finalBuffer.length / 1024).toFixed(0), 'KB');
  await browser.close();
})();
