"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { Video, ArrowLeft, Loader2, Lightbulb, Film, Download, Play, AlertCircle } from "lucide-react";

type VideoTemplate = "cinematic-zoom";

type Stage = "input" | "analyzing" | "generating" | "preview";

export default function CreatePage() {
  const [url, setUrl] = useState("");
  const [template, setTemplate] = useState<VideoTemplate>("cinematic-zoom");
  const [stage, setStage] = useState<Stage>("input");
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (videoUrl) {
        URL.revokeObjectURL(videoUrl);
      }
    };
  }, [videoUrl]);

  const handleGenerate = useCallback(async () => {
    if (!url) return;

    setStage("analyzing");
    setProgress(0);
    setStatus("Analyzing page...");
    setError(null);

    try {
      // Clean up previous video URL
      if (videoUrl) {
        URL.revokeObjectURL(videoUrl);
        setVideoUrl(null);
      }

      // First, analyze the URL
      const analyzeResponse = await fetch(
        `http://localhost:3456/analyze?url=${encodeURIComponent(url)}`
      );
      
      if (!analyzeResponse.ok) {
        throw new Error(`Analysis failed: ${analyzeResponse.statusText}`);
      }

      const analysis = await analyzeResponse.json();
      setStatus("Page analyzed. Starting video generation...");

      // Now generate the video via POST
      setStage("generating");
      setProgress(10);
      setStatus("Generating video (this takes 10-20 seconds)...");

      const generateResponse = await fetch(
        `http://localhost:3456/generate?url=${encodeURIComponent(url)}&template=${template}&duration=6`,
        { method: "POST" }
      );

      if (!generateResponse.ok) {
        throw new Error(`Generation failed: ${generateResponse.statusText}`);
      }

      // Progress update since we can't track real progress for binary download
      setProgress(50);

      const blob = await generateResponse.blob();
      setProgress(100);

      if (blob.size === 0) {
        throw new Error("Generated video is empty");
      }

      const videoObjectUrl = URL.createObjectURL(blob);
      setVideoUrl(videoObjectUrl);
      setStage("preview");
    } catch (err) {
      console.error("Video generation failed:", err);
      const errMsg = err instanceof Error ? err.message : "Failed to generate video";
      setError(errMsg);
      setStatus("");
      setStage("input");
    }
  }, [url, template, videoUrl]);

  const handleReset = () => {
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
    }
    setVideoUrl(null);
    setStage("input");
    setProgress(0);
    setStatus("");
    setError(null);
  };

  const handleDownload = () => {
    if (!videoUrl) return;
    const a = document.createElement("a");
    a.href = videoUrl;
    a.download = `sitereel-${Date.now()}.webm`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="min-h-[100dvh]">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 backdrop-blur-md bg-[#09090b]/80 border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link href="/" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#3b82f6] flex items-center justify-center">
                <Video className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-[#fafafa]">SiteReel</span>
            </Link>
            <Link
              href="/"
              className="text-sm text-zinc-400 hover:text-white transition-colors flex items-center gap-2"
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
          <div className="mb-12">
            <h1 className="text-4xl font-bold mb-4">Create Your Promo Video</h1>
            <p className="text-zinc-400 text-lg">
              Enter a URL and get a stunning promo video in seconds
            </p>
          </div>

          {/* Error message */}
          {error && (
            <div className="mb-6 p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {stage === "input" && (
            <div className="space-y-8">
              {/* URL Input */}
              <div className="p-6 rounded-xl bg-zinc-900/50 border border-zinc-800">
                <label className="block text-sm font-medium text-zinc-300 mb-3">
                  Website URL
                </label>
                <div className="flex gap-3">
                  <input
                    type="url"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleGenerate()}
                    placeholder="https://example.com"
                    className="flex-1 px-4 py-3 rounded-lg bg-zinc-800 border border-zinc-700 text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#3b82f6] focus:border-transparent"
                  />
                  <button
                    onClick={handleGenerate}
                    disabled={!url}
                    className="px-6 py-3 rounded-lg bg-[#3b82f6] text-white font-medium hover:bg-[#2563eb] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    <Video className="w-4 h-4" />
                    Generate
                  </button>
                </div>
              </div>

              {/* Template Selector */}
              <div className="p-6 rounded-xl bg-zinc-900/50 border border-zinc-800">
                <label className="block text-sm font-medium text-zinc-300 mb-3">
                  Video Style
                </label>
                <div className="grid grid-cols-1 gap-3">
                  <button
                    onClick={() => setTemplate("cinematic-zoom")}
                    className={`p-4 rounded-lg border text-left transition-all ${
                      template === "cinematic-zoom"
                        ? "bg-[#3b82f6]/10 border-[#3b82f6]"
                        : "bg-zinc-800/50 border-zinc-700 hover:border-zinc-600"
                    }`}
                  >
                    <div className="font-medium text-white">Cinematic Zoom</div>
                    <div className="text-sm text-zinc-400">Dramatic zoom effect with parallax</div>
                  </button>
                </div>
              </div>
            </div>
          )}

          {(stage === "analyzing" || stage === "generating") && (
            <div className="space-y-8">
              <div className="p-8 rounded-xl bg-zinc-900/50 border border-zinc-800 text-center">
                <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-[#3b82f6]/10 flex items-center justify-center">
                  <Loader2 className="w-10 h-10 text-[#3b82f6] animate-spin" />
                </div>
                <h2 className="text-2xl font-semibold mb-2">
                  {stage === "analyzing" ? "Analyzing Website" : "Creating Your Video"}
                </h2>
                <p className="text-zinc-400 mb-6">{status}</p>
                
                {/* Progress Bar */}
                <div className="max-w-md mx-auto">
                  <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#3b82f6] transition-all duration-300 ease-out"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="text-sm text-zinc-400 mt-2">{Math.round(progress)}%</p>
                </div>
              </div>
            </div>
          )}

          {stage === "preview" && videoUrl && (
            <div className="space-y-8">
              {/* Video Player */}
              <div className="rounded-xl bg-zinc-900/50 border border-zinc-800 overflow-hidden">
                <video
                  src={videoUrl}
                  controls
                  autoPlay
                  className="w-full aspect-video"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex gap-4">
                <button
                  onClick={handleDownload}
                  className="flex-1 py-4 rounded-lg bg-[#3b82f6] text-white font-medium hover:bg-[#2563eb] transition-colors flex items-center justify-center gap-2"
                >
                  <Download className="w-5 h-5" />
                  Download Video
                </button>
                <button
                  onClick={handleReset}
                  className="px-6 py-4 rounded-lg bg-zinc-800 text-white font-medium hover:bg-zinc-700 transition-colors"
                >
                  Create Another
                </button>
              </div>
            </div>
          )}

          {/* Tips Section (only show during input) */}
          {stage === "input" && (
            <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-6 rounded-xl bg-zinc-900/50 border border-zinc-800">
                <h3 className="font-semibold mb-2 flex items-center gap-2">
                  <Lightbulb className="w-5 h-5 text-[#3b82f6]" />
                  Pro Tips
                </h3>
                <ul className="text-sm text-zinc-400 space-y-2">
                  <li>• For best results, use landing pages with clear visuals</li>
                  <li>• Pages with minimal text work better in video format</li>
                  <li>• Product pages and portfolios make great promo videos</li>
                </ul>
              </div>
              <div className="p-6 rounded-xl bg-zinc-900/50 border border-zinc-800">
                <h3 className="font-semibold mb-2 flex items-center gap-2">
                  <Film className="w-5 h-5 text-[#3b82f6]" />
                  Video Formats
                </h3>
                <ul className="text-sm text-zinc-400 space-y-2">
                  <li>• Output format: WebM (VP8 codec)</li>
                  <li>• Resolution: 1920x1080 (Full HD)</li>
                  <li>• Frame rate: 24fps</li>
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
