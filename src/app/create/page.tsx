"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import Link from "next/link";
import { Video, ArrowLeft, Loader2 } from "lucide-react";
import URLForm from "@/components/URLForm";
import TemplateSelector from "@/components/TemplateSelector";
import VideoPreview from "@/components/VideoPreview";
import { generateVideo, type VideoTemplate } from "@/lib/videoGenerator";

type Stage = "input" | "generating" | "preview";

export default function CreatePage() {
  const [url, setUrl] = useState("");
  const [template, setTemplate] = useState<VideoTemplate>("cinematic-zoom");
  const [duration, setDuration] = useState(30);
  const [stage, setStage] = useState<Stage>("input");
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [blob, setBlob] = useState<Blob | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Cleanup video URL on unmount
  useEffect(() => {
    return () => {
      if (videoUrl) {
        URL.revokeObjectURL(videoUrl);
      }
    };
  }, [videoUrl]);

  const handleGenerate = useCallback(async () => {
    if (!url || !canvasRef.current) return;

    setStage("generating");
    setProgress(0);
    setStatus("Starting...");

    try {
      // Clean up previous video URL
      if (videoUrl) {
        URL.revokeObjectURL(videoUrl);
        setVideoUrl(null);
      }
      setBlob(null);

      const resultBlob = await generateVideo({
        url,
        template,
        duration,
        canvas: canvasRef.current,
        onProgress: (percent) => setProgress(percent),
        onStatus: (msg) => setStatus(msg),
      });

      setBlob(resultBlob);
      const videoObjectUrl = URL.createObjectURL(resultBlob);
      setVideoUrl(videoObjectUrl);
      setStage("preview");
    } catch (error) {
      console.error("Video generation failed:", error);
      setStage("input");
      setStatus(`Error: ${error instanceof Error ? error.message : "Failed to generate video"}`);
    }
  }, [url, template, duration, videoUrl]);

  const handleReset = () => {
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
    }
    setBlob(null);
    setVideoUrl(null);
    setStage("input");
    setProgress(0);
    setStatus("");
  };

  return (
    <div className="min-h-screen">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 backdrop-blur-md bg-[#050a14]/80 border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link href="/" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center">
                <Video className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold gradient-text">SiteReel</span>
            </Link>
            <Link
              href="/"
              className="btn-secondary text-sm py-2 px-4 flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </Link>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="pt-24 pb-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold mb-4">Create Your Promo Video</h1>
            <p className="text-slate-400 text-lg">
              Enter a URL, pick a style, and get a stunning video in seconds
            </p>
          </div>

          {stage === "input" && (
            <div className="space-y-8">
              {/* URL Input */}
              <div className="glass-card p-6">
                <URLForm
                  url={url}
                  onUrlChange={setUrl}
                  onSubmit={handleGenerate}
                  isLoading={false}
                />
              </div>

              {/* Template Selector */}
              <div className="glass-card p-6">
                <TemplateSelector
                  selected={template}
                  onSelect={setTemplate}
                  disabled={false}
                />
              </div>

              {/* Duration Selector */}
              <div className="glass-card p-6">
                <label className="block text-sm font-medium text-slate-300 mb-3">
                  Video Duration
                </label>
                <div className="flex gap-3">
                  {[15, 30, 60].map((d) => (
                    <button
                      key={d}
                      onClick={() => setDuration(d)}
                      className={`duration-btn ${duration === d ? "selected" : ""}`}
                    >
                      {d}s
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {stage === "generating" && (
            <div className="space-y-8">
              <div className="glass-card p-8 text-center">
                <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-blue-500/20 to-purple-500/20 flex items-center justify-center">
                  <Loader2 className="w-10 h-10 text-blue-400 animate-spin" />
                </div>
                <h2 className="text-2xl font-semibold mb-2">Creating Your Video</h2>
                <p className="text-slate-400 mb-6">{status}</p>
                
                {/* Progress Bar */}
                <div className="max-w-md mx-auto">
                  <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-300 ease-out"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="text-sm text-slate-400 mt-2">{Math.round(progress)}%</p>
                </div>

                {/* Hidden canvas for rendering */}
                <canvas
                  ref={canvasRef}
                  className="hidden"
                  width={1920}
                  height={1080}
                />
              </div>
            </div>
          )}

          {stage === "preview" && (
            <div className="space-y-8">
              <VideoPreview
                blob={blob}
                videoUrl={videoUrl}
                onReset={handleReset}
              />
            </div>
          )}

          {/* Tips Section (only show during input) */}
          {stage === "input" && (
            <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="glass-card p-6">
                <h3 className="font-semibold mb-2 flex items-center gap-2">
                  <span className="text-2xl">💡</span> Pro Tips
                </h3>
                <ul className="text-sm text-slate-400 space-y-2">
                  <li>• For best results, use landing pages with clear visuals</li>
                  <li>• Pages with minimal text work better in video format</li>
                  <li>• Product pages and portfolios make great promo videos</li>
                </ul>
              </div>
              <div className="glass-card p-6">
                <h3 className="font-semibold mb-2 flex items-center gap-2">
                  <span className="text-2xl">🎬</span> Video Formats
                </h3>
                <ul className="text-sm text-slate-400 space-y-2">
                  <li>• Output format: WebM (VP9 codec)</li>
                  <li>• Resolution: 1920x1080 (Full HD)</li>
                  <li>• Frame rate: 30fps</li>
                  <li>• Works in Chrome, Firefox, Edge, and Brave</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
