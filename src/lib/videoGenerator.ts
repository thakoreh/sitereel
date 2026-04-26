import gsap from "gsap";

export type VideoTemplate = "cinematic-zoom" | "pan-scroll" | "spotlight";

interface Viewport {
  x: number;
  y: number;
  scale: number;
  opacity: number;
}

interface GenerationOptions {
  url: string;
  template: VideoTemplate;
  duration: number;
  canvas: HTMLCanvasElement;
  onProgress: (percent: number) => void;
  onStatus?: (status: string) => void;
}

function loadScreenshot(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const screenshotUrl = `https://image.thum.io/get/width/1920/crop/1080/${encodeURIComponent(url)}`;
    const img = new Image();
    img.crossOrigin = "anonymous";
    
    img.onload = () => resolve(img);
    img.onerror = () => {
      // Try without crossOrigin if it fails
      const img2 = new Image();
      img2.src = screenshotUrl;
      img2.onload = () => resolve(img2);
      img2.onerror = () => reject(new Error("Failed to load screenshot"));
    };
    
    img.src = screenshotUrl;
  });
}

function createTimeline(
  template: VideoTemplate,
  duration: number,
  viewport: Viewport,
  img: HTMLImageElement,
  canvasWidth: number,
  canvasHeight: number
) {
  const tl = gsap.timeline({ paused: true });
  
  // Fade in at start
  tl.to(viewport, { opacity: 1, duration: 0.5 }, 0);
  
  switch (template) {
    case "cinematic-zoom": {
      // Start zoomed out from center, zoom in and slight pan
      viewport.x = 0;
      viewport.y = 0;
      viewport.scale = 0.6;
      
      tl.to(viewport, {
        x: 100,
        y: 50,
        scale: 1.4,
        duration: duration,
        ease: "power1.inOut",
      }, 0);
      break;
    }
    
    case "pan-scroll": {
      // Pan from top to bottom (simulating scroll)
      viewport.x = 0;
      viewport.y = 0;
      viewport.scale = 1;
      
      // Calculate how much we need to pan based on image size
      // The image is cropped to 1920x1080, but full height varies
      const panDistance = Math.min(img.height - canvasHeight, canvasHeight * 0.5);
      
      tl.to(viewport, {
        y: panDistance,
        scale: 1.1,
        duration: duration,
        ease: "power1.inOut",
      }, 0);
      break;
    }
    
    case "spotlight": {
      // Quick zoom into 3 different areas sequentially
      viewport.x = 0;
      viewport.y = 0;
      viewport.scale = 1;
      
      const segmentDuration = duration / 3;
      
      // Position 1: Left area, zoom in
      tl.to(viewport, {
        x: -200,
        y: -100,
        scale: 1.3,
        duration: segmentDuration,
        ease: "power2.inOut",
      }, 0);
      
      // Position 2: Right area, keep zoom
      tl.to(viewport, {
        x: 250,
        y: 100,
        scale: 1.5,
        duration: segmentDuration,
        ease: "power2.inOut",
      }, segmentDuration);
      
      // Position 3: Center, pull back slightly
      tl.to(viewport, {
        x: 0,
        y: 0,
        scale: 1.2,
        duration: segmentDuration,
        ease: "power2.out",
      }, segmentDuration * 2);
      break;
    }
  }
  
  // Fade out at end
  tl.to(viewport, { opacity: 0, duration: 0.5 }, duration - 0.5);
  
  return tl;
}

function renderFrame(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  viewport: Viewport
) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  // Fill background with dark color
  ctx.fillStyle = "#09090b";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  
  ctx.save();
  
  // Apply transformations
  ctx.globalAlpha = viewport.opacity;
  
  // Calculate center offset
  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;
  
  ctx.translate(centerX, centerY);
  ctx.scale(viewport.scale, viewport.scale);
  ctx.translate(-viewport.x - img.width / 2, -viewport.y - img.height / 2);
  
  // Draw the screenshot
  ctx.drawImage(img, 0, 0);
  
  ctx.restore();
  
  // Add subtle vignette effect
  const gradient = ctx.createRadialGradient(
    canvas.width / 2,
    canvas.height / 2,
    canvas.width * 0.3,
    canvas.width / 2,
    canvas.height / 2,
    canvas.width * 0.8
  );
  gradient.addColorStop(0, "rgba(0,0,0,0)");
  gradient.addColorStop(1, "rgba(0,0,0,0.4)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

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
      
      // Draw initial frame
      const initialViewport: Viewport = { x: 0, y: 0, scale: 1, opacity: 0 };
      renderFrame(ctx, canvas, img, initialViewport);
      
      onProgress(40);
      onStatus?.("Creating animation...");
      
      // Step 3: Create GSAP timeline
      const viewport: Viewport = { x: 0, y: 0, scale: 1, opacity: 0 };
      const tl = createTimeline(template, duration, viewport, img, canvas.width, canvas.height);
      
      onProgress(50);
      
      // Step 4: Set up MediaRecorder
      onStatus?.("Preparing recorder...");
      const stream = canvas.captureStream(30);
      
      // Check for supported mime types
      let mimeType = "video/webm;codecs=vp9";
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = "video/webm;codecs=vp8";
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          mimeType = "video/webm";
        }
      }
      
      mediaRecorder = new MediaRecorder(stream, { mimeType });
      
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
      
      const animate = () => {
        if (!isDrawing) return;
        
        const elapsed = (performance.now() - startTime) / 1000; // Convert to seconds
        const progress = Math.min(elapsed / duration, 1);
        
        // Update GSAP timeline progress
        tl.progress(progress);
        
        // Render frame
        renderFrame(ctx, canvas, img, viewport);
        
        // Update progress
        onProgress(50 + progress * 45);
        
        if (progress < 1) {
          animationFrameId = requestAnimationFrame(animate);
        } else {
          // Animation complete
          isDrawing = false;
          
          // Final frame
          renderFrame(ctx, canvas, img, viewport);
          
          // Stop recording
          setTimeout(() => {
            if (mediaRecorder?.state === "recording") {
              mediaRecorder.stop();
            }
          }, 100);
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
