"use client";

import Link from "next/link";
import { Zap, Video, Download, Play, Code, Gift, ArrowRight, Check, Lightbulb, Film, Star } from "lucide-react";

export default function HomePage() {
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
            <div className="flex items-center gap-4">
              <Link href="/create" className="btn-primary text-sm py-2 px-4">
                Create Video
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 overflow-hidden subtle-bg">
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-12 items-center">
            {/* Left side - 60% */}
            <div className="lg:col-span-3">
              <h1 className="text-4xl md:text-6xl tracking-tighter leading-none font-bold mb-6">
                Turn Any Website Into a<br />
                <span className="gradient-text">Promo Video</span>
              </h1>
              
              <p className="text-base text-zinc-400 leading-relaxed max-w-[65ch] mb-10">
                Paste a URL, pick a style, get a promotional video in seconds. 
                The video above was generated from this very page. No recording, no editing.
              </p>
              
              <div className="flex flex-col sm:flex-row items-start gap-4">
                <Link href="/create" className="btn-primary flex items-center gap-2 text-lg px-8 py-4">
                  <Zap className="w-5 h-5" />
                  Create Your Video
                  <ArrowRight className="w-5 h-5" />
                </Link>
                <a href="#demo-video" onClick={(e) => { e.preventDefault(); document.getElementById('demo-video')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); const v = document.getElementById('demo-video') as HTMLVideoElement; v?.play(); }} className="btn-secondary flex items-center gap-2 text-lg px-8 py-4">
                  <Play className="w-5 h-5" />
                  Watch Demo
                </a>
              </div>

              <div className="flex items-center gap-6 mt-10 pt-10 border-t border-white/6">
                <div>
                  <div className="text-lg font-bold text-[#fafafa]">Free during beta</div>
                  <div className="text-sm text-zinc-400">No credit card required</div>
                </div>
                <div className="w-px h-8 bg-white/10" />
                <div>
                  <div className="text-lg font-bold text-[#fafafa]">No sign-up</div>
                  <div className="text-sm text-zinc-400">Start creating instantly</div>
                </div>
              </div>
            </div>

            {/* Right side - demo video output */}
            <div className="lg:col-span-2 mt-8 lg:mt-0">
              <div className="relative">
                <div className="w-full aspect-video rounded-2xl bg-[rgba(255,255,255,0.03)] border border-white/6 overflow-hidden shadow-2xl shadow-black/50">
                  <video
                    id="demo-video"
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                  >
                    <source src="/sitereel/demo.webm" type="video/webm" />
                  </video>
                </div>
                <div className="absolute -bottom-3 left-6 px-3 py-1.5 rounded-lg bg-[#09090b] border border-white/10 flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-xs font-medium text-zinc-400">Generated in 6 seconds</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-16">
            <h2 className="text-4xl font-bold mb-4">How It Works</h2>
            <p className="text-zinc-400 text-lg">30-second setup, no experience needed</p>
          </div>
          
          <div className="flex flex-col md:flex-row items-center justify-center gap-8 md:gap-4">
            {/* Step 1 */}
            <div className="flex flex-col items-center text-center max-w-sm">
              <div className="w-16 h-16 rounded-2xl bg-[#3b82f6]/10 border border-[#3b82f6]/20 flex items-center justify-center mb-6">
                <span className="text-2xl font-bold text-[#3b82f6]">1</span>
              </div>
              <h3 className="text-xl font-semibold mb-2">Enter a URL</h3>
              <p className="text-zinc-400">Paste any website URL you want to transform into a video</p>
            </div>
            
            {/* Connector */}
            <div className="step-connector hidden md:block w-32"></div>
            
            {/* Step 2 */}
            <div className="flex flex-col items-center text-center max-w-sm">
              <div className="w-16 h-16 rounded-2xl bg-[#3b82f6]/10 border border-[#3b82f6]/20 flex items-center justify-center mb-6">
                <span className="text-2xl font-bold text-[#3b82f6]">2</span>
              </div>
              <h3 className="text-xl font-semibold mb-2">Pick a Style</h3>
              <p className="text-zinc-400">Choose from cinematic zoom, pan & scroll, or spotlight templates</p>
            </div>
            
            {/* Connector */}
            <div className="step-connector hidden md:block w-32"></div>
            
            {/* Step 3 */}
            <div className="flex flex-col items-center text-center max-w-sm">
              <div className="w-16 h-16 rounded-2xl bg-[#3b82f6]/10 border border-[#3b82f6]/20 flex items-center justify-center mb-6">
                <span className="text-2xl font-bold text-[#3b82f6]">3</span>
              </div>
              <h3 className="text-xl font-semibold mb-2">Download Video</h3>
              <p className="text-zinc-400">Get your WebM video ready to share anywhere</p>
            </div>
          </div>
        </div>
      </section>

      {/* Features - Bento Grid */}
      <section className="py-20 bg-[rgba(255,255,255,0.01)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-16">
            <h2 className="text-4xl font-bold mb-4">Features</h2>
            <p className="text-zinc-400 text-lg">Built for speed and simplicity</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Large cards - spanning 2 cols each */}
            <div className="feature-card md:col-span-1">
              <div className="w-12 h-12 rounded-xl bg-[#3b82f6]/10 flex items-center justify-center mb-4">
                <Zap className="w-6 h-6 text-[#3b82f6]" />
              </div>
              <h3 className="text-lg font-semibold mb-2">30-Second Generation</h3>
              <p className="text-zinc-400">Get your promotional video ready in under a minute. No waiting around.</p>
            </div>
            
            <div className="feature-card md:col-span-1">
              <div className="w-12 h-12 rounded-xl bg-[#3b82f6]/10 flex items-center justify-center mb-4">
                <Video className="w-6 h-6 text-[#3b82f6]" />
              </div>
              <h3 className="text-lg font-semibold mb-2">No Recording Needed</h3>
              <p className="text-zinc-400">Just paste a URL. We capture and animate everything for you.</p>
            </div>
            
            {/* Small cards */}
            <div className="feature-card">
              <div className="w-12 h-12 rounded-xl bg-[#3b82f6]/10 flex items-center justify-center mb-4">
                <Star className="w-6 h-6 text-[#3b82f6]" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Multiple Styles</h3>
              <p className="text-zinc-400">Cinematic Zoom, Pan & Scroll, or Spotlight effects.</p>
            </div>
            
            <div className="feature-card">
              <div className="w-12 h-12 rounded-xl bg-[#3b82f6]/10 flex items-center justify-center mb-4">
                <Check className="w-6 h-6 text-[#3b82f6]" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Landing Page Ready</h3>
              <p className="text-zinc-400">Perfect for showcasing products, portfolios, and business sites.</p>
            </div>
            
            {/* Wide card */}
            <div className="feature-card md:col-span-2">
              <div className="flex flex-col md:flex-row gap-6 items-start">
                <div className="w-12 h-12 rounded-xl bg-[#3b82f6]/10 flex items-center justify-center mb-4 md:mb-0 flex-shrink-0">
                  <Code className="w-6 h-6 text-[#3b82f6]" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold mb-2">One-Click Embed</h3>
                  <p className="text-zinc-400">Get embed codes for WebM video or iframe to share anywhere. Works in Chrome, Firefox, Edge, and Brave.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-16">
            <h2 className="text-4xl font-bold mb-4">Simple Pricing</h2>
            <p className="text-zinc-400 text-lg">Start free, upgrade when you need more</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {/* Free */}
            <div className="pricing-card">
              <div className="text-center mb-6">
                <h3 className="text-xl font-semibold mb-2">Free</h3>
                <div className="text-4xl font-bold mb-2">$0</div>
                <p className="text-zinc-400">Forever free</p>
              </div>
              <ul className="space-y-3 mb-8">
                <li className="flex items-center gap-2 text-zinc-300">
                  <Check className="w-5 h-5 text-[#3b82f6]" />
                  3 videos per month
                </li>
                <li className="flex items-center gap-2 text-zinc-300">
                  <Check className="w-5 h-5 text-[#3b82f6]" />
                  All 3 templates
                </li>
                <li className="flex items-center gap-2 text-zinc-300">
                  <Check className="w-5 h-5 text-[#3b82f6]" />
                  15s max duration
                </li>
                <li className="flex items-center gap-2 text-zinc-500">
                  <Check className="w-5 h-5 text-zinc-600" />
                  Download only
                </li>
              </ul>
              <button className="btn-secondary w-full">Get Started</button>
            </div>
            
            {/* Pro */}
            <div className="pricing-card featured relative">
              <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full border border-[#3b82f6] text-sm font-semibold text-[#3b82f6]">
                Most Popular
              </div>
              <div className="text-center mb-6">
                <h3 className="text-xl font-semibold mb-2">Pro</h3>
                <div className="text-4xl font-bold mb-2">$9</div>
                <p className="text-zinc-400">per month</p>
              </div>
              <ul className="space-y-3 mb-8">
                <li className="flex items-center gap-2 text-zinc-300">
                  <Check className="w-5 h-5 text-[#3b82f6]" />
                  30 videos per month
                </li>
                <li className="flex items-center gap-2 text-zinc-300">
                  <Check className="w-5 h-5 text-[#3b82f6]" />
                  All templates + new ones
                </li>
                <li className="flex items-center gap-2 text-zinc-300">
                  <Check className="w-5 h-5 text-[#3b82f6]" />
                  60s max duration
                </li>
                <li className="flex items-center gap-2 text-zinc-300">
                  <Check className="w-5 h-5 text-[#3b82f6]" />
                  Embed codes
                </li>
              </ul>
              <button className="btn-primary w-full">Upgrade to Pro</button>
            </div>
            
            {/* Agency */}
            <div className="pricing-card">
              <div className="text-center mb-6">
                <h3 className="text-xl font-semibold mb-2">Agency</h3>
                <div className="text-4xl font-bold mb-2">$29</div>
                <p className="text-zinc-400">per month</p>
              </div>
              <ul className="space-y-3 mb-8">
                <li className="flex items-center gap-2 text-zinc-300">
                  <Check className="w-5 h-5 text-[#3b82f6]" />
                  Unlimited videos
                </li>
                <li className="flex items-center gap-2 text-zinc-300">
                  <Check className="w-5 h-5 text-[#3b82f6]" />
                  All templates + priority
                </li>
                <li className="flex items-center gap-2 text-zinc-300">
                  <Check className="w-5 h-5 text-[#3b82f6]" />
                  Unlimited duration
                </li>
                <li className="flex items-center gap-2 text-zinc-300">
                  <Check className="w-5 h-5 text-[#3b82f6]" />
                  Commercial license
                </li>
              </ul>
              <button className="btn-secondary w-full">Contact Sales</button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-white/6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#3b82f6] flex items-center justify-center">
                <Video className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-[#fafafa]">SiteReel</span>
            </div>
            <p className="text-zinc-400 text-sm">
              © 2025 SiteReel. Turn any website into a promotional video.
            </p>
            <div className="flex items-center gap-4 text-sm text-zinc-400">
              <a href="#" className="hover:text-white transition-colors">Privacy</a>
              <a href="#" className="hover:text-white transition-colors">Terms</a>
              <a href="#" className="hover:text-white transition-colors">Contact</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
