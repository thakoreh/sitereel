"use client";

import { useState } from "react";
import { Download, Code, Copy, Check, Play, X } from "lucide-react";
import { downloadBlob, blobToEmbedCode, blobToIframeCode } from "@/lib/videoGenerator";

interface VideoPreviewProps {
  blob: Blob | null;
  videoUrl: string | null;
  onReset: () => void;
}

export default function VideoPreview({ blob, videoUrl, onReset }: VideoPreviewProps) {
  const [copied, setCopied] = useState<string | null>(null);
  const [embedType, setEmbedType] = useState<"video" | "iframe">("video");

  if (!blob || !videoUrl) return null;

  const filename = `sitereel-video-${Date.now()}.webm`;

  const handleDownload = () => {
    downloadBlob(blob, filename);
  };

  const handleCopy = (code: string, type: string) => {
    navigator.clipboard.writeText(code);
    setCopied(type);
    setTimeout(() => setCopied(null), 2000);
  };

  const embedCode =
    embedType === "video" ? blobToEmbedCode(blob, filename) : blobToIframeCode(blob, filename);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-semibold">Your Video</h3>
        <button
          onClick={onReset}
          className="btn-secondary text-sm py-2 px-4 flex items-center gap-2"
        >
          <X className="w-4 h-4" />
          Create Another
        </button>
      </div>

      {/* Video Player */}
      <div className="relative rounded-2xl overflow-hidden glass-card">
        <video
          src={videoUrl}
          controls
          loop
          className="w-full aspect-video bg-black"
          poster=""
        >
          Your browser does not support the video tag.
        </video>
        <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            <span className="text-xs text-slate-300">Ready to download</span>
          </div>
          <button
            onClick={handleDownload}
            className="btn-primary text-sm py-2 px-4 flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Download WebM
          </button>
        </div>
      </div>

      {/* Embed Code Section */}
      <div className="glass-card p-6">
        <div className="flex items-center justify-between mb-4">
          <h4 className="font-medium flex items-center gap-2">
            <Code className="w-5 h-5" />
            Embed Code
          </h4>
          <div className="flex gap-2">
            <button
              onClick={() => setEmbedType("video")}
              className={`px-3 py-1 rounded-lg text-sm transition-colors ${
                embedType === "video"
                  ? "bg-blue-500/20 text-blue-400"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Video Tag
            </button>
            <button
              onClick={() => setEmbedType("iframe")}
              className={`px-3 py-1 rounded-lg text-sm transition-colors ${
                embedType === "iframe"
                  ? "bg-purple-500/20 text-purple-400"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Iframe
            </button>
          </div>
        </div>
        <div className="relative">
          <pre className="embed-code max-h-48 overflow-auto">{embedCode}</pre>
          <button
            onClick={() => handleCopy(embedCode, "embed")}
            className="absolute top-2 right-2 p-2 rounded-lg bg-slate-700/50 hover:bg-slate-600/50 transition-colors"
            title="Copy code"
          >
            {copied === "embed" ? (
              <Check className="w-4 h-4 text-green-400" />
            ) : (
              <Copy className="w-4 h-4 text-slate-400" />
            )}
          </button>
        </div>
      </div>

      {/* Info */}
      <div className="text-center text-sm text-slate-400">
        <p>
          Video format: WebM (VP9 codec) • Works best in Chrome, Firefox, and Edge
        </p>
      </div>
    </div>
  );
}
