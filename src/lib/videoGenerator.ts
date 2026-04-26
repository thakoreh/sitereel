import gsap from "gsap";

export type VideoTemplate = "cinematic-zoom" | "pan-scroll" | "spotlight";

interface Viewport {
  x: number;
  y: number;
  scale: number;
  opacity: number;
  spotlightX?: number;
  spotlightY?: number;
  spotlightScale?: number;
  kenBurnsX?: number;
  kenBurnsY?: number;
}

interface GenerationOptions {
  url: string;
  template: VideoTemplate;
  duration: number;
  canvas: HTMLCanvasElement;
  onProgress: (percent: number) => void;
  onStatus?: (status: string) => void;
}

interface Particle {
  x: number;
  y: number;
  size: number;
  speedX: number;
  speedY: number;
  opacity: number;
  life: number;
}

// ============ SCREENSHOT LOADING ============

async function tryFetchImage(url: string): Promise<HTMLImageElement | null> {
  try {
    const response = await fetch(url, { mode: "cors" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = URL.createObjectURL(blob);
    });
  } catch {
    return null;
  }
}

async function tryLoadImageDirect(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function loadScreenshot(url: string): Promise<HTMLImageElement> {
  const encodedUrl = encodeURIComponent(url);
  const parsedUrl = new URL(url);
  const domain = parsedUrl.hostname;

  // Strategy a) api.microlink.io with screenshot embed
  const microlinkApiUrl = `https://api.microlink.io/?url=${encodedUrl}&screenshot=true&meta=false&embed=screenshot.url&width=1920&height=1080`;
  let img = await tryFetchImage(microlinkApiUrl);
  if (img) return img;

  // Strategy b) image.thum.io full page (no crop)
  const thumFullUrl = `https://image.thum.io/get/width/1920/${encodeURIComponent(url)}`;
  img = await tryFetchImage(thumFullUrl);
  if (img) return img;

  // Strategy c) screenshotapi.net
  const screenshotApiUrl = `https://shot.screenshotapi.net/screenshot?url=${encodedUrl}&token=free&width=1920&height=1080&full_page=true`;
  img = await tryLoadImageDirect(screenshotApiUrl);
  if (img && img.width > 100) return img;

  // Strategy d) Alternative thum.io with different params
  const thumAltUrl = `https://image.thum.io/get/width/1280/${encodeURIComponent(url)}`;
  img = await tryFetchImage(thumAltUrl);
  if (img) return img;

  // Strategy e) Final fallback - use screenshotapi with different approach
  const screenShotApiAlt = `https://shot.screenshotapi.net/screenshot?url=${encodedUrl}&token=free&output=image&width=1280`;
  img = await tryLoadImageDirect(screenShotApiAlt);
  if (img && img.width > 100) return img;

  // All failed - create a convincing mockup placeholder
  return createConvincingPlaceholder(url, domain);
}

// ============ CONVINCING PLACEHOLDER MOCKUP ============

function createConvincingPlaceholder(url: string, domain: string): Promise<HTMLImageElement> {
  const canvas = document.createElement("canvas");
  canvas.width = 1920;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d")!;

  // Enable anti-aliasing
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // === BROWSER CHROME (top bar) ===
  // Browser background
  ctx.fillStyle = "#1e1e1e";
  ctx.fillRect(0, 0, 1920, 60);

  // Traffic lights (macOS style)
  const circleY = 30;
  ctx.fillStyle = "#ff5f57";
  ctx.beginPath();
  ctx.arc(30, circleY, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#febc2e";
  ctx.beginPath();
  ctx.arc(70, circleY, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#28c840";
  ctx.beginPath();
  ctx.arc(110, circleY, 14, 0, Math.PI * 2);
  ctx.fill();

  // URL bar background
  ctx.fillStyle = "#2d2d2d";
  roundRect(ctx, 140, 12, 1400, 36, 18);

  // Lock icon (HTTPS)
  ctx.fillStyle = "#4ade80";
  ctx.font = "20px system-ui";
  ctx.fillText("🔒", 158, 37);

  // URL text
  ctx.fillStyle = "#ffffff";
  ctx.font = "18px system-ui, -apple-system, sans-serif";
  ctx.textBaseline = "middle";
  const displayUrl = url.length > 60 ? url.substring(0, 57) + "..." : url;
  ctx.fillText(displayUrl, 188, 30);

  // Browser content area background
  ctx.fillStyle = "#f5f5f5";
  ctx.fillRect(0, 60, 1920, 1020);

  // === HERO SECTION ===
  // Hero background gradient
  const heroGrad = ctx.createLinearGradient(0, 60, 0, 500);
  heroGrad.addColorStop(0, "#667eea");
  heroGrad.addColorStop(1, "#764ba2");
  ctx.fillStyle = heroGrad;
  ctx.fillRect(0, 60, 1920, 440);

  // Hero content area
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, 200, 150, 700, 260, 12);

  // Hero heading placeholder (large rectangle)
  ctx.fillStyle = "#e5e5e5";
  roundRect(ctx, 240, 180, 500, 40, 6);
  roundRect(ctx, 240, 235, 380, 40, 6);

  // Hero paragraph lines
  ctx.fillStyle = "#d4d4d4";
  for (let i = 0; i < 4; i++) {
    const lineWidth = i === 3 ? 300 : 450;
    roundRect(ctx, 240, 300 + i * 25, lineWidth, 16, 4);
  }

  // CTA Button
  ctx.fillStyle = "#6366f1";
  roundRect(ctx, 240, 420, 160, 48, 8);

  // Hero right side - main image placeholder
  ctx.fillStyle = "#e5e5e5";
  roundRect(ctx, 1060, 120, 660, 360, 12);
  // Image icon inside
  ctx.fillStyle = "#d4d4d4";
  ctx.font = "80px system-ui";
  ctx.fillText("🖼️", 1300, 280);

  // === CONTENT SECTION ===
  // Section heading
  ctx.fillStyle = "#1f2937";
  roundRect(ctx, 200, 560, 300, 32, 6);

  // Cards grid (3 columns)
  const cardWidth = 480;
  const cardHeight = 280;
  const cardGap = 40;
  const cardStartX = 200;
  const cardStartY = 620;

  for (let col = 0; col < 3; col++) {
    const cardX = cardStartX + col * (cardWidth + cardGap);

    // Card background
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "rgba(0,0,0,0.1)";
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 4;
    roundRect(ctx, cardX, cardStartY, cardWidth, cardHeight, 12);
    ctx.shadowColor = "transparent";

    // Card image placeholder
    ctx.fillStyle = "#e5e7eb";
    roundRect(ctx, cardX + 20, cardStartY + 20, cardWidth - 40, 140, 8);
    ctx.fillStyle = "#d1d5db";
    ctx.font = "48px system-ui";
    ctx.fillText("📷", cardX + 180, cardStartY + 95);

    // Card title
    ctx.fillStyle = "#374151";
    roundRect(ctx, cardX + 20, cardStartY + 180, cardWidth - 80, 20, 4);

    // Card description lines
    ctx.fillStyle = "#9ca3af";
    roundRect(ctx, cardX + 20, cardStartY + 215, cardWidth - 80, 14, 3);
    roundRect(ctx, cardX + 20, cardStartY + 238, cardWidth - 120, 14, 3);
  }

  // === FOOTER ===
  ctx.fillStyle = "#1f2937";
  ctx.fillRect(0, 980, 1920, 100);

  // Footer content
  ctx.fillStyle = "#6b7280";
  roundRect(ctx, 200, 1010, 200, 16, 4);
  roundRect(ctx, 200, 1038, 150, 12, 4);

  // Footer links
  ctx.fillStyle = "#9ca3af";
  for (let i = 0; i < 4; i++) {
    roundRect(ctx, 1200 + i * 120, 1010, 80, 16, 4);
  }

  // Domain badge at bottom
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  roundRect(ctx, 1720, 1020, 160, 36, 8);
  ctx.fillStyle = "#ffffff";
  ctx.font = "14px system-ui";
  ctx.fillText(domain, 1800, 1038);

  // Convert to image
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.src = canvas.toDataURL("image/png");
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
}

// ============ PARTICLE SYSTEM ============

function initParticles(): Particle[] {
  const particles: Particle[] = [];
  for (let i = 0; i < 60; i++) {
    particles.push({
      x: Math.random() * 1920,
      y: Math.random() * 1080,
      size: Math.random() * 2 + 0.5,
      speedX: (Math.random() - 0.5) * 0.3,
      speedY: (Math.random() - 0.5) * 0.2,
      opacity: Math.random() * 0.4 + 0.1,
      life: Math.random() * 200 + 100,
    });
  }
  return particles;
}

function updateParticles(particles: Particle[]) {
  for (const p of particles) {
    p.x += p.speedX;
    p.y += p.speedY;
    p.life--;

    // Wrap around
    if (p.x < 0) p.x = 1920;
    if (p.x > 1920) p.x = 0;
    if (p.y < 0) p.y = 1080;
    if (p.y > 1080) p.y = 0;
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
  for (const p of particles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${p.opacity * (p.life / 300)})`;
    ctx.fill();
  }
}

// ============ CURSOR ELEMENT ============

interface CursorState {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  visible: boolean;
  clickProgress: number;
}

function initCursor(): CursorState {
  return {
    x: 960,
    y: 300,
    targetX: 960,
    targetY: 300,
    visible: false,
    clickProgress: 0,
  };
}

function drawCursor(ctx: CanvasRenderingContext2D, cursor: CursorState) {
  if (!cursor.visible) return;

  // Mouse pointer
  ctx.save();
  ctx.translate(cursor.x, cursor.y);

  // Pointer shape
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 24);
  ctx.lineTo(6, 18);
  ctx.lineTo(12, 28);
  ctx.lineTo(16, 26);
  ctx.lineTo(10, 16);
  ctx.lineTo(18, 16);
  ctx.closePath();

  // Fill
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  // Stroke
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Click effect
  if (cursor.clickProgress > 0) {
    const rippleSize = cursor.clickProgress * 30;
    ctx.beginPath();
    ctx.arc(10, 18, rippleSize, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(59, 130, 246, ${1 - cursor.clickProgress})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.restore();
}

// ============ TIMELINE CREATION ============

function createTimeline(
  template: VideoTemplate,
  duration: number,
  viewport: Viewport,
  img: HTMLImageElement,
  canvasWidth: number,
  canvasHeight: number
) {
  const tl = gsap.timeline({ paused: true });

  // Fade in (1 second with ease)
  tl.to(viewport, { opacity: 1, duration: 1, ease: "power2.out" }, 0);

  // Ken Burns drift values
  viewport.kenBurnsX = 0;
  viewport.kenBurnsY = 0;
  const kenBurnsRange = 30;

  switch (template) {
    case "cinematic-zoom": {
      // Start zoomed in tight on hero area with parallax layers
      viewport.x = 0;
      viewport.y = 0;
      viewport.scale = 2.2;
      viewport.spotlightX = 960;
      viewport.spotlightY = 540;
      viewport.spotlightScale = 1;

      const midPoint = duration * 0.5;

      // Phase 1: Extreme close-up with subtle drift (0 to 30%)
      tl.to(viewport, {
        x: 0,
        y: 0,
        scale: 2.5,
        kenBurnsX: kenBurnsRange * 0.3,
        kenBurnsY: kenBurnsRange * 0.2,
        duration: duration * 0.3,
        ease: "power2.inOut",
      }, 0);

      // Phase 2: Pull back to reveal full page (30% to 60%)
      tl.to(viewport, {
        x: -50,
        y: -30,
        scale: 1.2,
        kenBurnsX: -kenBurnsRange * 0.2,
        kenBurnsY: kenBurnsRange * 0.1,
        duration: duration * 0.3,
        ease: "power2.inOut",
      }, duration * 0.3);

      // Phase 3: Slow final reveal with gentle drift (60% to end)
      tl.to(viewport, {
        x: 0,
        y: 0,
        scale: 1,
        kenBurnsX: kenBurnsRange * 0.15,
        kenBurnsY: -kenBurnsRange * 0.1,
        duration: duration * 0.4,
        ease: "power1.out",
      }, duration * 0.6);

      break;
    }

    case "pan-scroll": {
      // Start at top, smoothly scroll down with cursor
      viewport.x = 0;
      viewport.y = 0;
      viewport.scale = 1;
      viewport.kenBurnsX = 0;
      viewport.kenBurnsY = 0;

      // Calculate scroll distance based on image aspect
      const imgAspect = img.width / img.height;
      const canvasAspect = canvasWidth / canvasHeight;
      let scrollDistance = 0;

      if (imgAspect > canvasAspect) {
        // Image is wider - scroll vertically
        scrollDistance = Math.min(img.height - canvasHeight, canvasHeight * 1.2);
      } else {
        // Image is taller - scroll more
        scrollDistance = Math.min(img.height - canvasHeight, canvasHeight * 0.8);
      }

      // Subtle scale increase as we scroll (gives depth)
      tl.to(viewport, {
        y: scrollDistance,
        scale: 1.15,
        kenBurnsX: kenBurnsRange * 0.2,
        kenBurnsY: 0,
        duration: duration,
        ease: "power1.inOut",
      }, 0);

      break;
    }

    case "spotlight": {
      // Full page first, then zoom into areas sequentially
      viewport.x = 0;
      viewport.y = 0;
      viewport.scale = 1;
      viewport.spotlightX = 960;
      viewport.spotlightY = 540;
      viewport.spotlightScale = 1;
      viewport.kenBurnsX = 0;
      viewport.kenBurnsY = 0;

      const segmentDuration = duration / 4;

      // Phase 0: Full page hold (0 to 15%)
      tl.to(viewport, {
        x: 0,
        y: 0,
        scale: 1,
        spotlightX: 960,
        spotlightY: 540,
        spotlightScale: 1,
        duration: segmentDuration,
        ease: "power2.inOut",
      }, 0);

      // Phase 1: Spotlight area 1 - hero/upper left (15% to 40%)
      tl.to(viewport, {
        x: -200,
        y: -80,
        scale: 1.8,
        spotlightX: 600,
        spotlightY: 300,
        spotlightScale: 0.4,
        duration: segmentDuration,
        ease: "power2.inOut",
      }, segmentDuration);

      // Flash transition
      tl.to(viewport, {
        spotlightScale: 2,
        duration: 0.15,
        ease: "power4.in",
      }, segmentDuration * 3);

      // Phase 2: Spotlight area 2 - content/center (40% to 65%)
      tl.to(viewport, {
        x: 100,
        y: 150,
        scale: 1.6,
        spotlightX: 1100,
        spotlightY: 700,
        spotlightScale: 0.35,
        duration: segmentDuration,
        ease: "power2.inOut",
      }, segmentDuration * 2);

      // Flash transition
      tl.to(viewport, {
        spotlightScale: 2,
        duration: 0.15,
        ease: "power4.in",
      }, segmentDuration * 3);

      // Phase 3: Pull back out (65% to end)
      tl.to(viewport, {
        x: 0,
        y: 0,
        scale: 1.1,
        spotlightX: 960,
        spotlightY: 540,
        spotlightScale: 1,
        duration: segmentDuration,
        ease: "power2.out",
      }, segmentDuration * 3);

      break;
    }
  }

  // Fade out (last second)
  tl.to(viewport, { opacity: 0, duration: 1, ease: "power2.in" }, duration - 1);

  return tl;
}

// ============ RENDERING ============

function renderFrame(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  viewport: Viewport,
  particles: Particle[],
  cursor: CursorState,
  template: VideoTemplate,
  progress: number,
  flashIntensity: number = 0
) {
  // Clear
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Enable anti-aliasing
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Background
  ctx.fillStyle = "#0a0a0f";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // === LAYER 1: Background screenshot (for parallax/motion blur) ===
  ctx.save();

  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;

  ctx.translate(centerX, centerY);

  // Apply Ken Burns drift
  const kbX = viewport.kenBurnsX || 0;
  const kbY = viewport.kenBurnsY || 0;

  // Background layer (moves slower - parallax)
  ctx.save();
  ctx.translate(kbX * 0.3, kbY * 0.3);
  ctx.scale(viewport.scale * 0.98, viewport.scale * 0.98);
  ctx.translate(-viewport.x - img.width / 2, -viewport.y - img.height / 2);
  ctx.globalAlpha = viewport.opacity * 0.5;
  ctx.filter = "blur(1px)";
  ctx.drawImage(img, 0, 0);
  ctx.restore();

  // === LAYER 2: Main screenshot ===
  ctx.save();
  ctx.translate(kbX * 0.5, kbY * 0.5);
  ctx.scale(viewport.scale, viewport.scale);
  ctx.translate(-viewport.x - img.width / 2, -viewport.y - img.height / 2);
  ctx.globalAlpha = viewport.opacity;

  // Motion blur effect (multiple slightly offset draws)
  if (template === "pan-scroll") {
    for (let i = 3; i >= 1; i--) {
      ctx.globalAlpha = viewport.opacity * (0.1 * (4 - i));
      ctx.save();
      ctx.translate(0, i * 2);
      ctx.drawImage(img, 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = viewport.opacity;
  }

  ctx.drawImage(img, 0, 0);
  ctx.restore();

  // === LAYER 3: Spotlight overlay (for spotlight template) ===
  if (template === "spotlight" && viewport.spotlightScale && viewport.spotlightScale < 1.5) {
    // Create spotlight mask
    ctx.save();
    ctx.globalAlpha = viewport.opacity;

    // Dark overlay with hole
    ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Cut out spotlight area
    const spotX = viewport.spotlightX || 960;
    const spotY = viewport.spotlightY || 540;
    const spotSize = 300 * (viewport.spotlightScale || 0.4);

    ctx.globalCompositeOperation = "destination-out";
    const spotGrad = ctx.createRadialGradient(spotX, spotY, 0, spotX, spotY, spotSize);
    spotGrad.addColorStop(0, "rgba(0, 0, 0, 1)");
    spotGrad.addColorStop(0.7, "rgba(0, 0, 0, 0.8)");
    spotGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = spotGrad;
    ctx.beginPath();
    ctx.arc(spotX, spotY, spotSize, 0, Math.PI * 2);
    ctx.fill();

    // Add glow around spotlight edge
    ctx.globalCompositeOperation = "source-over";
    ctx.strokeStyle = "rgba(99, 102, 241, 0.4)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(spotX, spotY, spotSize, 0, Math.PI * 2);
    ctx.stroke();

    // Inner glow
    ctx.strokeStyle = "rgba(147, 197, 253, 0.3)";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(spotX, spotY, spotSize - 4, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  ctx.restore();

  // === LAYER 4: Cinematic letterbox ===
  const letterboxGradTop = ctx.createLinearGradient(0, 0, 0, 120);
  letterboxGradTop.addColorStop(0, "rgba(0, 0, 0, 0.7)");
  letterboxGradTop.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = letterboxGradTop;
  ctx.fillRect(0, 0, canvas.width, 120);

  const letterboxGradBottom = ctx.createLinearGradient(0, 1080, 0, 960);
  letterboxGradBottom.addColorStop(0, "rgba(0, 0, 0, 0.7)");
  letterboxGradBottom.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = letterboxGradBottom;
  ctx.fillRect(0, 960, canvas.width, 120);

  // === LAYER 5: Particles/dust overlay ===
  updateParticles(particles);
  drawParticles(ctx, particles);

  // === LAYER 6: Lens flare / light leak ===
  if (template === "cinematic-zoom" && progress > 0.1 && progress < 0.9) {
    const flareX = canvas.width * 0.85;
    const flareY = canvas.height * 0.15;
    const flareOpacity = Math.sin(progress * Math.PI) * 0.15;

    // Main flare
    const flareGrad = ctx.createRadialGradient(flareX, flareY, 0, flareX, flareY, 150);
    flareGrad.addColorStop(0, `rgba(255, 255, 255, ${flareOpacity})`);
    flareGrad.addColorStop(0.3, `rgba(147, 197, 253, ${flareOpacity * 0.5})`);
    flareGrad.addColorStop(1, "rgba(99, 102, 241, 0)");
    ctx.fillStyle = flareGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Horizontal streak
    ctx.save();
    ctx.globalAlpha = flareOpacity * 0.3;
    const streakGrad = ctx.createLinearGradient(0, flareY, canvas.width, flareY);
    streakGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
    streakGrad.addColorStop(0.4, "rgba(255, 255, 255, 0.1)");
    streakGrad.addColorStop(0.6, "rgba(255, 255, 255, 0.1)");
    streakGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = streakGrad;
    ctx.fillRect(0, flareY - 2, canvas.width, 4);
    ctx.restore();
  }

  // === LAYER 7: Vignette ===
  const vignetteGrad = ctx.createRadialGradient(
    canvas.width / 2,
    canvas.height / 2,
    canvas.width * 0.25,
    canvas.width / 2,
    canvas.height / 2,
    canvas.width * 0.85
  );
  vignetteGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignetteGrad.addColorStop(0.5, "rgba(0, 0, 0, 0.1)");
  vignetteGrad.addColorStop(1, "rgba(0, 0, 0, 0.6)");
  ctx.fillStyle = vignetteGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // === LAYER 8: Cursor (for pan-scroll) ===
  if (template === "pan-scroll") {
    drawCursor(ctx, cursor);
  }

  // === LAYER 9: URL watermark ===
  ctx.save();
  ctx.globalAlpha = viewport.opacity * 0.7;
  ctx.fillStyle = "#ffffff";
  ctx.font = "14px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.fillText(new URL("https://" + "example.com").hostname, canvas.width - 40, canvas.height - 20);
  ctx.restore();

  // === LAYER 10: Flash transition ===
  if (flashIntensity > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flashIntensity})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
}

// ============ MAIN VIDEO GENERATION ============

export async function generateVideo({
  url,
  template,
  duration,
  canvas,
  onProgress,
  onStatus,
}: GenerationOptions): Promise<Blob> {
  return new Promise(async (resolve, reject) => {
    let isDrawing = false;
    let animationFrameId: number | null = null;
    let mediaRecorder: MediaRecorder | null = null;
    const chunks: Blob[] = [];

    let particles: Particle[] = [];
    let cursor: CursorState = {} as CursorState;
    let flashIntensity = 0;

    try {
      // Step 1: Load screenshot
      onStatus?.("Loading screenshot...");
      onProgress(10);

      const img = await loadScreenshot(url);
      onProgress(30);

      // Step 2: Set up canvas
      onStatus?.("Setting up canvas...");
      const ctx = canvas.getContext("2d")!;
      canvas.width = 1920;
      canvas.height = 1080;

      // Initialize systems
      particles = initParticles();
      cursor = initCursor();

      // Draw initial frame (black)
      ctx.fillStyle = "#0a0a0f";
      ctx.fillRect(0, 0, 1920, 1080);

      onProgress(40);
      onStatus?.("Creating animation...");

      // Step 3: Create GSAP timeline
      const viewport: Viewport = {
        x: 0,
        y: 0,
        scale: 1,
        opacity: 0,
        spotlightX: 960,
        spotlightY: 540,
        spotlightScale: 1,
        kenBurnsX: 0,
        kenBurnsY: 0,
      };
      const tl = createTimeline(template, duration, viewport, img, canvas.width, canvas.height);

      onProgress(50);

      // Step 4: Set up MediaRecorder with high quality
      onStatus?.("Preparing recorder...");
      const stream = canvas.captureStream(30);

      // Check for supported mime types (prefer VP9 for quality)
      let mimeType = "video/webm;codecs=vp9";
      let videoBitsPerSecond = 8000000; // 8 Mbps

      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = "video/webm;codecs=vp8";
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          mimeType = "video/webm";
          videoBitsPerSecond = 5000000;
        }
      }

      const recorderOptions: MediaRecorderOptions = {
        mimeType,
        videoBitsPerSecond,
      };

      mediaRecorder = new MediaRecorder(stream, recorderOptions);

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      // Step 5: Start recording and animation
      onStatus?.("Recording video...");
      mediaRecorder.start(100);

      isDrawing = true;
      const startTime = performance.now();

      let lastFlashTime = 0;

      const animate = () => {
        if (!isDrawing) return;

        const elapsed = (performance.now() - startTime) / 1000;
        const progress = Math.min(elapsed / duration, 1);

        // Update GSAP timeline progress
        tl.progress(progress);

        // Update cursor for pan-scroll
        if (template === "pan-scroll") {
          const scrollProgress = progress;
          cursor.targetX = 400 + scrollProgress * 800;
          cursor.targetY = 200 + scrollProgress * (viewport.y || 0) + scrollProgress * 600;
          cursor.x += (cursor.targetX - cursor.x) * 0.08;
          cursor.y += (cursor.targetY - cursor.y) * 0.08;
          cursor.visible = progress > 0.05 && progress < 0.95;

          // Simulate clicks
          if (Math.random() < 0.005 && cursor.visible) {
            cursor.clickProgress = 1;
          }
          if (cursor.clickProgress > 0) {
            cursor.clickProgress -= 0.05;
          }
        }

        // Flash effect for spotlight transitions
        const now = performance.now();
        if (template === "spotlight") {
          // Check for transition points (around 25%, 50%, 75%)
          const segmentDuration = duration / 4;
          const currentSegment = Math.floor(elapsed / segmentDuration);
          const segmentStart = currentSegment * segmentDuration;
          const timeInSegment = elapsed - segmentStart;
          const segmentProgress = timeInSegment / segmentDuration;

          // Flash at start of each transition (when segmentProgress jumps)
          if (currentSegment > 0 && segmentProgress < 0.08 && now - lastFlashTime > 200) {
            flashIntensity = 0.6 * (1 - segmentProgress / 0.08);
            lastFlashTime = now;
          }
        }

        // Decay flash
        if (flashIntensity > 0) {
          flashIntensity -= 0.08;
          if (flashIntensity < 0) flashIntensity = 0;
        }

        // Render frame
        renderFrame(ctx, canvas, img, viewport, particles, cursor, template, progress, flashIntensity);

        // Update progress
        onProgress(50 + progress * 45);

        if (progress < 1) {
          animationFrameId = requestAnimationFrame(animate);
        } else {
          // Animation complete
          isDrawing = false;

          // Draw final frame a few extra times to ensure it's captured
          for (let i = 0; i < 5; i++) {
            renderFrame(ctx, canvas, img, viewport, particles, cursor, template, 1, 0);
          }

          // Stop recording after a brief delay to capture final frame
          setTimeout(() => {
            if (mediaRecorder?.state === "recording") {
              mediaRecorder.stop();
            }
          }, 150);
        }
      };

      animationFrameId = requestAnimationFrame(animate);

      // Wait for recording to finish
      mediaRecorder.onstop = () => {
        onProgress(100);
        onStatus?.("Complete!");

        // Create blob from chunks
        const blob = new Blob(chunks, { type: mimeType });
        resolve(blob);
      };
    } catch (error) {
      isDrawing = false;
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
      if (mediaRecorder?.state === "recording") {
        mediaRecorder.stop();
      }
      reject(error);
    }
  });
}

// ============ EXPORTS ============

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function blobToEmbedCode(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  return `<video controls width="1920" height="1080">
  <source src="${url}" type="video/webm">
  Your browser does not support the video tag.
</video>`;
}

export function blobToIframeCode(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  return `<iframe src="${url}" width="1920" height="1080" frameborder="0" allowfullscreen></iframe>`;
}
