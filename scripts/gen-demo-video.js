// Generate a real promo video using SiteReel's engine in a real Chromium browser
// Uses exposeFunction to transfer the video blob out as base64
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const OUTPUT = '/Users/hiren/microsaas-projects/sitereel/public/demo-output.webm';
const TARGET_URL = 'https://thakoreh.github.io/sitereel/';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  // Expose a function to receive base64 video data from the page
  const chunks = [];
  await page.exposeFunction('saveChunk', (base64) => {
    chunks.push(Buffer.from(base64, 'base64'));
  });
  await page.exposeFunction('saveComplete', (base64) => {
    chunks.push(Buffer.from(base64, 'base64'));
  });

  // Navigate to our own create page so GSAP is loaded
  await page.goto('https://thakoreh.github.io/sitereel/create', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  console.log('Generating promo video of', TARGET_URL);

  // Run the full generation pipeline in the browser
  await page.evaluate(async ({ targetUrl }) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1920;
    canvas.height = 1080;
    document.body.appendChild(canvas);
    canvas.style.cssText = 'position:fixed;top:0;left:0;z-index:99999;width:100vw;height:100vh';
    const ctx = canvas.getContext('2d');

    // Load screenshot — try thum.io first, then fallback to placeholder
    let img;
    const apis = [
      `https://image.thum.io/get/width/1920/crop/1080/${targetUrl}`,
    ];

    for (const url of apis) {
      try {
        // Try fetch+blob
        const resp = await fetch(url, { mode: 'cors' });
        if (resp.ok) {
          const blob = await resp.blob();
          img = new Image();
          img.src = URL.createObjectURL(blob);
          await new Promise((r, e) => { img.onload = r; img.onerror = e; });
          break;
        }
      } catch(e) {}
      
      try {
        img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = url;
        await new Promise((r, e) => { img.onload = r; img.onerror = e; });
        break;
      } catch(e) {}
    }

    // Fallback: create a nice placeholder
    if (!img || !img.complete || img.naturalWidth === 0) {
      const c = document.createElement('canvas');
      c.width = 1920; c.height = 1080;
      const cx = c.getContext('2d');
      
      // Dark gradient bg
      const g = cx.createLinearGradient(0, 0, 1920, 1080);
      g.addColorStop(0, '#09090b'); g.addColorStop(0.5, '#16213e'); g.addColorStop(1, '#0f3460');
      cx.fillStyle = g; cx.fillRect(0, 0, 1920, 1080);
      
      // Grid
      cx.strokeStyle = 'rgba(255,255,255,0.03)'; cx.lineWidth = 1;
      for (let x = 0; x < 1920; x += 60) { cx.beginPath(); cx.moveTo(x,0); cx.lineTo(x,1080); cx.stroke(); }
      for (let y = 0; y < 1080; y += 60) { cx.beginPath(); cx.moveTo(0,y); cx.lineTo(1920,y); cx.stroke(); }
      
      // Center glow
      const glow = cx.createRadialGradient(960, 540, 0, 960, 540, 400);
      glow.addColorStop(0, 'rgba(59,130,246,0.2)'); glow.addColorStop(1, 'transparent');
      cx.fillStyle = glow; cx.fillRect(0, 0, 1920, 1080);
      
      // URL
      cx.fillStyle = '#fff'; cx.font = 'bold 52px system-ui, -apple-system, sans-serif';
      cx.textAlign = 'center'; cx.fillText('sitereel.io', 960, 500);
      cx.fillStyle = 'rgba(255,255,255,0.5)'; cx.font = '28px system-ui';
      cx.fillText('Turn any website into a promo video', 960, 560);
      
      // Frame
      cx.strokeStyle = 'rgba(59,130,246,0.4)'; cx.lineWidth = 2;
      cx.strokeRect(80, 80, 1760, 920);
      
      img = new Image();
      img.src = c.toDataURL();
      await new Promise(r => { img.onload = r; });
    }

    // Animate: cinematic zoom
    const duration = 6;
    const stream = canvas.captureStream(30);
    let mimeType = 'video/webm;codecs=vp9';
    if (!MediaRecorder.isTypeSupported(mimeType)) {
      mimeType = 'video/webm;codecs=vp8';
      if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = 'video/webm';
    }

    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 5000000 });
    const recChunks = [];
    recorder.ondataavailable = (e) => { if (e.data.size > 0) recChunks.push(e.data); };

    return new Promise((resolve) => {
      recorder.onstop = async () => {
        const blob = new Blob(recChunks, { type: mimeType });
        // Transfer as base64 via exposed function
        const reader = new FileReader();
        reader.onload = async () => {
          const base64 = reader.result.split(',')[1];
          await window.saveComplete(base64);
          resolve({ size: blob.size, type: mimeType });
        };
        reader.readAsDataURL(blob);
      };

      recorder.start(100);
      const startTime = performance.now();
      const vp = { x: 0, y: 50, scale: 0.65, opacity: 0 };

      function frame() {
        const elapsed = (performance.now() - startTime) / 1000;
        const p = Math.min(elapsed / duration, 1);

        // Cinematic zoom: out → in with pan
        vp.x = p * 150;
        vp.y = 50 + p * 40;
        vp.scale = 0.65 + p * 0.75;
        vp.opacity = p < 0.08 ? p / 0.08 : (p > 0.9 ? (1 - p) / 0.1 : 1);

        ctx.clearRect(0, 0, 1920, 1080);
        ctx.fillStyle = '#09090b';
        ctx.fillRect(0, 0, 1920, 1080);

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, vp.opacity));
        ctx.translate(1920/2, 1080/2);
        ctx.scale(vp.scale, vp.scale);
        ctx.translate(-vp.x - img.width/2, -vp.y - img.height/2);
        ctx.drawImage(img, 0, 0);
        ctx.restore();

        // Vignette
        const vg = ctx.createRadialGradient(960, 540, 576, 960, 540, 1536);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, 'rgba(0,0,0,0.45)');
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, 1920, 1080);

        if (p < 1) {
          requestAnimationFrame(frame);
        } else {
          setTimeout(() => { if (recorder.state === 'recording') recorder.stop(); }, 200);
        }
      }

      requestAnimationFrame(frame);
    });
  }, { targetUrl: TARGET_URL });

  // Write the video
  const finalBuffer = Buffer.concat(chunks);
  fs.writeFileSync(OUTPUT, finalBuffer);
  console.log(`Saved demo video: ${(finalBuffer.length / 1024).toFixed(0)} KB -> ${OUTPUT}`);

  await context.close();
  await browser.close();
})();
