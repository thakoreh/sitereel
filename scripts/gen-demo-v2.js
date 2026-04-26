// Generate demo video using SiteReel's improved engine
const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  const chunks = [];
  await page.exposeFunction('saveComplete', (base64) => {
    chunks.push(Buffer.from(base64, 'base64'));
  });

  await page.goto('https://thakoreh.github.io/sitereel/create', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  console.log('Generating promo video with new engine...');

  const result = await page.evaluate(async () => {
    // We need to load the video generator module from the bundled JS
    // Instead, replicate the improved engine inline for demo generation
    
    const canvas = document.createElement('canvas');
    canvas.width = 1920;
    canvas.height = 1080;
    document.body.appendChild(canvas);
    canvas.style.cssText = 'position:fixed;top:0;left:0;z-index:99999;width:100vw;height:100vh';
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const targetUrl = 'https://thakoreh.github.io/sitereel/';

    // Try loading screenshot
    let img;
    const screenshotApis = [
      `https://api.microlink.io/?url=${encodeURIComponent(targetUrl)}&screenshot=true&meta=false&embed=screenshot.url&width=1920&height=1080`,
      `https://image.thum.io/get/width/1920/${targetUrl}`,
    ];

    for (const url of screenshotApis) {
      try {
        const resp = await fetch(url, { mode: 'cors' });
        if (resp.ok) {
          const blob = await resp.blob();
          img = new Image();
          img.src = URL.createObjectURL(blob);
          await new Promise((r, e) => { img.onload = r; img.onerror = e; });
          if (img.naturalWidth > 0) break;
        }
      } catch(e) {}
    }

    // Better placeholder: browser chrome + mock website
    if (!img || !img.complete || img.naturalWidth === 0) {
      const c = document.createElement('canvas');
      c.width = 1920; c.height = 1080;
      const cx = c.getContext('2d');
      
      // Background
      cx.fillStyle = '#18181b';
      cx.fillRect(0, 0, 1920, 1080);
      
      // Browser chrome
      cx.fillStyle = '#27272a';
      cx.fillRect(40, 20, 1840, 50);
      // Traffic lights
      cx.fillStyle = '#ef4444'; cx.beginPath(); cx.arc(70, 45, 7, 0, Math.PI*2); cx.fill();
      cx.fillStyle = '#eab308'; cx.beginPath(); cx.arc(95, 45, 7, 0, Math.PI*2); cx.fill();
      cx.fillStyle = '#22c55e'; cx.beginPath(); cx.arc(120, 45, 7, 0, Math.PI*2); cx.fill();
      // Address bar
      cx.fillStyle = '#3f3f46';
      cx.beginPath(); cx.roundRect(150, 30, 800, 30, 6); cx.fill();
      cx.fillStyle = '#a1a1aa'; cx.font = '14px system-ui';
      cx.fillText('thakoreh.github.io/sitereel', 170, 50);
      
      // Website content area
      const contentY = 80;
      cx.fillStyle = '#09090b';
      cx.fillRect(40, contentY, 1840, 980);
      
      // Hero section gradient
      const heroGrad = cx.createLinearGradient(40, contentY, 1880, contentY + 400);
      heroGrad.addColorStop(0, '#09090b'); heroGrad.addColorStop(1, '#1e293b');
      cx.fillStyle = heroGrad;
      cx.fillRect(40, contentY, 1840, 400);
      
      // Mock nav
      cx.fillStyle = '#fafafa'; cx.font = 'bold 18px system-ui';
      cx.fillText('SiteReel', 120, contentY + 40);
      cx.fillStyle = '#71717a'; cx.font = '14px system-ui';
      cx.fillText('Features  Pricing  Create Video', 1500, contentY + 40);
      
      // Mock heading
      cx.fillStyle = '#fafafa'; cx.font = 'bold 52px system-ui';
      cx.fillText('Turn Any Website Into a', 120, contentY + 130);
      cx.fillStyle = '#3b82f6';
      cx.fillText('Promo Video', 120, contentY + 195);
      
      // Subtitle line
      cx.fillStyle = '#71717a'; cx.font = '18px system-ui';
      cx.fillText('Paste a URL, pick a style, get a promotional video in seconds.', 120, contentY + 250);
      
      // CTA button
      cx.fillStyle = '#3b82f6';
      cx.beginPath(); cx.roundRect(120, contentY + 290, 220, 50, 10); cx.fill();
      cx.fillStyle = '#fff'; cx.font = 'bold 16px system-ui';
      cx.fillText('Create Your Video →', 150, contentY + 321);
      
      // Feature cards row
      const cardY = contentY + 420;
      for (let i = 0; i < 3; i++) {
        const x = 80 + i * 600;
        cx.fillStyle = 'rgba(255,255,255,0.03)';
        cx.beginPath(); cx.roundRect(x, cardY, 550, 200, 12); cx.fill();
        cx.strokeStyle = 'rgba(255,255,255,0.06)'; cx.lineWidth = 1;
        cx.beginPath(); cx.roundRect(x, cardY, 550, 200, 12); cx.stroke();
        
        // Card icon circle
        cx.fillStyle = 'rgba(59,130,246,0.1)';
        cx.beginPath(); cx.arc(x + 40, cardY + 45, 20, 0, Math.PI*2); cx.fill();
        
        // Card title
        cx.fillStyle = '#e4e4e7'; cx.font = 'bold 16px system-ui';
        const titles = ['30-Second Generation', 'No Recording Needed', 'Multiple Styles'];
        cx.fillText(titles[i], x + 75, cardY + 50);
        
        // Card text lines
        cx.fillStyle = '#71717a'; cx.font = '13px system-ui';
        cx.fillText('Description text goes here for this feature card.', x + 40, cardY + 90);
        cx.fillText('Another line of description text.', x + 40, cardY + 110);
      }
      
      // Pricing section
      const priceY = cardY + 240;
      cx.fillStyle = '#fafafa'; cx.font = 'bold 32px system-ui';
      cx.fillText('Simple Pricing', 780, priceY);
      cx.fillStyle = '#71717a'; cx.font = '16px system-ui';
      cx.fillText('Start free, upgrade when you need more', 730, priceY + 35);
      
      img = new Image();
      img.src = c.toDataURL();
      await new Promise(r => { img.onload = r; });
    }

    // === CINEMATIC ANIMATION ENGINE ===
    const duration = 8;
    const stream = canvas.captureStream(30);
    let mimeType = 'video/webm;codecs=vp9';
    if (!MediaRecorder.isTypeSupported(mimeType)) {
      mimeType = 'video/webm;codecs=vp8';
      if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = 'video/webm';
    }

    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8000000 });
    const recChunks = [];
    recorder.ondataavailable = (e) => { if (e.data.size > 0) recChunks.push(e.data); };

    return new Promise((resolve) => {
      recorder.onstop = async () => {
        const blob = new Blob(recChunks, { type: mimeType });
        const reader = new FileReader();
        reader.onload = async () => {
          const base64 = reader.result.split(',')[1];
          await window.saveComplete(base64);
          resolve({ size: blob.size, type: mimeType });
        };
        reader.readAsDataURL(blob);
      };

      recorder.start(100);

      // Particle system
      const particles = Array.from({ length: 50 }, () => ({
        x: Math.random() * 1920,
        y: Math.random() * 1080,
        size: Math.random() * 2 + 0.5,
        speed: Math.random() * 0.3 + 0.1,
        opacity: Math.random() * 0.3 + 0.05,
      }));

      const startTime = performance.now();
      // Phase: 0-1s fade in zoomed tight, 1-6s slow reveal, 6-7s hold full page, 7-8s fade out
      const FADE_IN = 1;
      const ZOOM_PHASE = 5;
      const HOLD = 1;
      const FADE_OUT = 1;

      function render() {
        const elapsed = (performance.now() - startTime) / 1000;
        const p = Math.min(elapsed / duration, 1);

        ctx.clearRect(0, 0, 1920, 1080);
        ctx.fillStyle = '#09090b';
        ctx.fillRect(0, 0, 1920, 1080);

        // Calculate viewport based on phase
        let vpScale, vpX, vpY, vpOpacity;

        if (elapsed < FADE_IN) {
          // Phase 1: tight zoom, fading in
          const t = elapsed / FADE_IN;
          const ease = t * t * (3 - 2 * t); // smoothstep
          vpScale = 2.0 - ease * 0.2;
          vpX = -200 + ease * 30;
          vpY = -80 + ease * 10;
          vpOpacity = ease;
        } else if (elapsed < FADE_IN + ZOOM_PHASE) {
          // Phase 2: slow cinematic zoom out with drift
          const t = (elapsed - FADE_IN) / ZOOM_PHASE;
          const ease = 1 - Math.pow(1 - t, 3); // ease out cubic
          vpScale = 1.8 - ease * 0.85;
          vpX = -170 + ease * 170 + Math.sin(t * Math.PI * 0.5) * 30;
          vpY = -70 + ease * 70 + Math.cos(t * Math.PI * 0.3) * 20;
          vpOpacity = 1;
        } else if (elapsed < FADE_IN + ZOOM_PHASE + HOLD) {
          // Phase 3: hold full page, subtle drift
          const t = (elapsed - FADE_IN - ZOOM_PHASE) / HOLD;
          vpScale = 0.95 + Math.sin(t * Math.PI) * 0.03;
          vpX = Math.sin(t * Math.PI * 2) * 5;
          vpY = Math.cos(t * Math.PI) * 3;
          vpOpacity = 1;
        } else {
          // Phase 4: fade out
          const t = (elapsed - FADE_IN - ZOOM_PHASE - HOLD) / FADE_OUT;
          const ease = t * t;
          vpScale = 0.95 - ease * 0.05;
          vpX = 0;
          vpY = 0;
          vpOpacity = 1 - ease;
        }

        // Draw screenshot with viewport transform
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, vpOpacity));
        ctx.translate(1920 / 2, 1080 / 2);
        ctx.scale(vpScale, vpScale);
        ctx.translate(-vpX - img.width / 2, -vpY - img.height / 2);
        ctx.drawImage(img, 0, 0);
        ctx.restore();

        // Light leak overlay — warm horizontal streak
        if (vpOpacity > 0.3) {
          const leakProgress = Math.min(1, (elapsed - 1) / 3);
          if (leakProgress > 0 && leakProgress < 0.8) {
            const leakX = -400 + leakProgress * 2800;
            const leakGrad = ctx.createLinearGradient(leakX - 300, 0, leakX + 300, 0);
            leakGrad.addColorStop(0, 'rgba(255,200,100,0)');
            leakGrad.addColorStop(0.4, 'rgba(255,200,100,0.04)');
            leakGrad.addColorStop(0.5, 'rgba(255,220,150,0.06)');
            leakGrad.addColorStop(0.6, 'rgba(255,200,100,0.04)');
            leakGrad.addColorStop(1, 'rgba(255,200,100,0)');
            ctx.fillStyle = leakGrad;
            ctx.fillRect(0, 0, 1920, 1080);
          }
        }

        // Vignette — heavy cinematic
        const vig = ctx.createRadialGradient(960, 540, 400, 960, 540, 1200);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(0.6, 'rgba(0,0,0,0.1)');
        vig.addColorStop(1, 'rgba(0,0,0,0.6)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, 1920, 1080);

        // Letterbox bars
        const barGrad = ctx.createLinearGradient(0, 0, 0, 60);
        barGrad.addColorStop(0, 'rgba(0,0,0,0.7)');
        barGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = barGrad;
        ctx.fillRect(0, 0, 1920, 60);
        const barGrad2 = ctx.createLinearGradient(0, 1020, 0, 1080);
        barGrad2.addColorStop(0, 'rgba(0,0,0,0)');
        barGrad2.addColorStop(1, 'rgba(0,0,0,0.7)');
        ctx.fillStyle = barGrad2;
        ctx.fillRect(0, 1020, 1920, 60);

        // Particles
        particles.forEach(pt => {
          pt.y -= pt.speed;
          if (pt.y < -5) { pt.y = 1085; pt.x = Math.random() * 1920; }
          ctx.fillStyle = `rgba(255,255,255,${pt.opacity})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        });

        // URL watermark — bottom right
        if (elapsed > FADE_IN && elapsed < duration - FADE_OUT) {
          const wmOpacity = Math.min(1, (elapsed - FADE_IN) / 0.5) * Math.min(1, (duration - FADE_OUT - elapsed) / 0.5) * 0.3;
          ctx.fillStyle = `rgba(255,255,255,${Math.max(0, wmOpacity)})`;
          ctx.font = '14px system-ui';
          ctx.textAlign = 'right';
          ctx.fillText('sitereel.io', 1890, 1060);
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
  });

  const finalBuffer = Buffer.concat(chunks);
  fs.writeFileSync('/Users/hiren/microsaas-projects/sitereel/public/demo.webm', finalBuffer);
  console.log(`Demo video saved: ${(finalBuffer.length / 1024).toFixed(0)} KB (${result.type})`);
  
  await context.close();
  await browser.close();
})();
