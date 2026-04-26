"use client";

import { Video, Maximize2, Move, Eye } from "lucide-react";
import type { VideoTemplate } from "@/lib/videoGenerator";

interface TemplateSelectorProps {
  selected: VideoTemplate;
  onSelect: (template: VideoTemplate) => void;
  disabled?: boolean;
}

interface TemplateOption {
  id: VideoTemplate;
  name: string;
  description: string;
  icon: React.ReactNode;
  preview: string;
}

const templates: TemplateOption[] = [
  {
    id: "cinematic-zoom",
    name: "Cinematic Zoom",
    description: "Smooth zoom in with subtle pan for dramatic effect",
    icon: <Maximize2 className="w-5 h-5" />,
    preview: " cinematic-zoom",
  },
  {
    id: "pan-scroll",
    name: "Pan & Scroll",
    description: "Vertical pan simulating a scroll through the page",
    icon: <Move className="w-5 h-5" />,
    preview: "pan-scroll",
  },
  {
    id: "spotlight",
    name: "Spotlight",
    description: "Quick zooms into different areas sequentially",
    icon: <Eye className="w-5 h-5" />,
    preview: "spotlight",
  },
];

export default function TemplateSelector({ selected, onSelect, disabled }: TemplateSelectorProps) {
  return (
    <div className="space-y-4">
      <label className="block text-sm font-medium text-slate-300 mb-3">
        Video Style
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {templates.map((template) => (
          <button
            key={template.id}
            onClick={() => onSelect(template.id)}
            disabled={disabled}
            className={`template-card text-left ${
              selected === template.id ? "selected" : ""
            } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
          >
            <div className="flex items-center gap-3 mb-2">
              <div
                className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                  selected === template.id
                    ? "bg-blue-500/20 text-blue-400"
                    : "bg-slate-700/50 text-slate-400"
                }`}
              >
                {template.icon}
              </div>
              <span className="font-medium">{template.name}</span>
            </div>
            <p className="text-sm text-slate-400">{template.description}</p>
            
            {/* Preview Animation */}
            <div className="mt-3 h-20 rounded-lg bg-slate-800/50 overflow-hidden relative">
              <div
                className={`absolute inset-0 flex items-center justify-center text-xs text-slate-500 ${
                  template.preview === " cinematic-zoom"
                    ? "animate-pulse"
                    : template.preview === "pan-scroll"
                    ? "animate-bounce"
                    : "animate-ping"
                }`}
              >
                <Video className="w-6 h-6 opacity-30" />
              </div>
              {template.preview === "cinematic-zoom" && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-8 h-8 rounded border-2 border-blue-400/50 animate-ping" />
                </div>
              )}
              {template.preview === "pan-scroll" && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-12 h-4 rounded bg-gradient-to-r from-blue-400/30 via-purple-400/30 to-cyan-400/30 animate-bounce" />
                </div>
              )}
              {template.preview === "spotlight" && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-6 h-6 rounded-full bg-purple-400/30 animate-ping" />
                </div>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
