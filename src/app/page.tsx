"use client";

import Link from "next/link";
import { Zap, Video, Download, Sparkles, Play, Code, Gift, ArrowRight, Check } from "lucide-react";

export default function HomePage() {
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
            <div className="flex items-center gap-4">
              <Link href="/create" className="btn-primary text-sm py-2 px-4">
                Create Video
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 overflow-hidden mesh-bg">
        <div className="orb orb-1"></div>
        <div className="orb orb-2"></div>
        <div className="orb orb-3"></div>
        
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass-card mb-8">
            <Sparkles className="w-4 h-4 text-purple-400" />
            <span className="text-sm text-slate-300">Powered by AI • 100% Free to Start</span>
          </div>
          
          <h1 className="text-5xl md:text-7xl font-bold mb-6">
            Turn Any Website Into a{" "}
            <span className="gradient-text">Promo Video</span>
          </h1>
          
          <p className="text-xl text-slate-400 max-w-2xl mx-auto mb-10">
            Paste a URL, pick a style, and get a stunning promotional video in 30 seconds. 
            Perfect for landing pages, portfolios, and product showcases.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/create" className="btn-primary flex items-center gap-2 text-lg px-8 py-4">
              <Zap className="w-5 h-5" />
              Create Your Video
              <ArrowRight className="w-5 h-5" />
            </Link>
            <button className="btn-secondary flex items-center gap-2 text-lg px-8 py-4">
              <Play className="w-5 h-5" />
              Watch Demo
            </button>
          </div>
          
          {/* Stats */}
          <div className="grid grid-cols-3 gap-8 max-w-2xl mx-auto mt-16 pt-16 border-t border-white/10">
            <div>
              <div className="text-3xl font-bold gradient-text">10K+</div>
              <div className="text-slate-400 text-sm mt-1">Videos Created</div>
            </div>
            <div>
              <div className="text-3xl font-bold gradient-text">30s</div>
              <div className="text-slate-400 text-sm mt-1">Avg. Creation Time</div>
            </div>
            <div>
              <div className="text-3xl font-bold gradient-text">4.9★</div>
              <div className="text-slate-400 text-sm mt-1">User Rating</div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4">How It Works</h2>
            <p className="text-slate-400 text-lg">Three simple steps to create your promo video</p>
          </div>
          
          <div className="flex flex-col md:flex-row items-center justify-center gap-8 md:gap-4">
            {/* Step 1 */}
            <div className="flex flex-col items-center text-center max-w-sm">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500/20 to-blue-500/5 border border-blue-500/20 flex items-center justify-center mb-6">
                <span className="text-2xl font-bold text-blue-400">1</span>
              </div>
              <h3 className="text-xl font-semibold mb-2">Enter a URL</h3>
              <p className="text-slate-400">Paste any website URL you want to transform into a video</p>
            </div>
            
            {/* Connector */}
            <div className="step-connector hidden md:block w-32"></div>
            
            {/* Step 2 */}
            <div className="flex flex-col items-center text-center max-w-sm">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-500/20 to-purple-500/5 border border-purple-500/20 flex items-center justify-center mb-6">
                <span className="text-2xl font-bold text-purple-400">2</span>
              </div>
              <h3 className="text-xl font-semibold mb-2">Pick a Style</h3>
              <p className="text-slate-400">Choose from cinematic zoom, pan & scroll, or spotlight templates</p>
            </div>
            
            {/* Connector */}
            <div className="step-connector hidden md:block w-32"></div>
            
            {/* Step 3 */}
            <div className="flex flex-col items-center text-center max-w-sm">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-cyan-500/5 border border-cyan-500/20 flex items-center justify-center mb-6">
                <span className="text-2xl font-bold text-cyan-400">3</span>
              </div>
              <h3 className="text-xl font-semibold mb-2">Download Video</h3>
              <p className="text-slate-400">Get your high-quality WebM video ready to share anywhere</p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-20 bg-gradient-to-b from-transparent via-slate-900/50 to-transparent">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4">Features</h2>
            <p className="text-slate-400 text-lg">Everything you need to create stunning promo videos</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="feature-card">
              <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center mb-4">
                <Zap className="w-6 h-6 text-blue-400" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Lightning Fast</h3>
              <p className="text-slate-400">Get your promo video in just 30 seconds. No waiting around.</p>
            </div>
            
            <div className="feature-card">
              <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center mb-4">
                <Video className="w-6 h-6 text-purple-400" />
              </div>
              <h3 className="text-lg font-semibold mb-2">No Recording Needed</h3>
              <p className="text-slate-400">Just paste a URL. We capture and animate everything for you.</p>
            </div>
            
            <div className="feature-card">
              <div className="w-12 h-12 rounded-xl bg-pink-500/10 flex items-center justify-center mb-4">
                <Sparkles className="w-6 h-6 text-pink-400" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Multiple Styles</h3>
              <p className="text-slate-400">Choose from Cinematic Zoom, Pan & Scroll, or Spotlight effects.</p>
            </div>
            
            <div className="feature-card">
              <div className="w-12 h-12 rounded-xl bg-green-500/10 flex items-center justify-center mb-4">
                <Check className="w-6 h-6 text-green-400" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Landing Page Ready</h3>
              <p className="text-slate-400">Perfect for showcasing products, portfolios, and business sites.</p>
            </div>
            
            <div className="feature-card">
              <div className="w-12 h-12 rounded-xl bg-cyan-500/10 flex items-center justify-center mb-4">
                <Code className="w-6 h-6 text-cyan-400" />
              </div>
              <h3 className="text-lg font-semibold mb-2">One-Click Embed</h3>
              <p className="text-slate-400">Get embed codes for WebM video or iframe to share anywhere.</p>
            </div>
            
            <div className="feature-card">
              <div className="w-12 h-12 rounded-xl bg-yellow-500/10 flex items-center justify-center mb-4">
                <Gift className="w-6 h-6 text-yellow-400" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Free to Start</h3>
              <p className="text-slate-400">Create up to 3 videos per month absolutely free. No credit card needed.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4">Simple Pricing</h2>
            <p className="text-slate-400 text-lg">Start free, upgrade when you need more</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {/* Free */}
            <div className="pricing-card">
              <div className="text-center mb-6">
                <h3 className="text-xl font-semibold mb-2">Free</h3>
                <div className="text-4xl font-bold mb-2">$0</div>
                <p className="text-slate-400">Forever free</p>
              </div>
              <ul className="space-y-3 mb-8">
                <li className="flex items-center gap-2 text-slate-300">
                  <Check className="w-5 h-5 text-green-400" />
                  3 videos per month
                </li>
                <li className="flex items-center gap-2 text-slate-300">
                  <Check className="w-5 h-5 text-green-400" />
                  All 3 templates
                </li>
                <li className="flex items-center gap-2 text-slate-300">
                  <Check className="w-5 h-5 text-green-400" />
                  15s max duration
                </li>
                <li className="flex items-center gap-2 text-slate-500">
                  <Check className="w-5 h-5 text-slate-600" />
                  Download only
                </li>
              </ul>
              <button className="btn-secondary w-full">Get Started</button>
            </div>
            
            {/* Pro */}
            <div className="pricing-card featured relative">
              <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 text-sm font-semibold">
                Most Popular
              </div>
              <div className="text-center mb-6">
                <h3 className="text-xl font-semibold mb-2">Pro</h3>
                <div className="text-4xl font-bold mb-2">$9</div>
                <p className="text-slate-400">per month</p>
              </div>
              <ul className="space-y-3 mb-8">
                <li className="flex items-center gap-2 text-slate-300">
                  <Check className="w-5 h-5 text-green-400" />
                  30 videos per month
                </li>
                <li className="flex items-center gap-2 text-slate-300">
                  <Check className="w-5 h-5 text-green-400" />
                  All templates + new ones
                </li>
                <li className="flex items-center gap-2 text-slate-300">
                  <Check className="w-5 h-5 text-green-400" />
                  60s max duration
                </li>
                <li className="flex items-center gap-2 text-slate-300">
                  <Check className="w-5 h-5 text-green-400" />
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
                <p className="text-slate-400">per month</p>
              </div>
              <ul className="space-y-3 mb-8">
                <li className="flex items-center gap-2 text-slate-300">
                  <Check className="w-5 h-5 text-green-400" />
                  Unlimited videos
                </li>
                <li className="flex items-center gap-2 text-slate-300">
                  <Check className="w-5 h-5 text-green-400" />
                  All templates + priority
                </li>
                <li className="flex items-center gap-2 text-slate-300">
                  <Check className="w-5 h-5 text-green-400" />
                  Unlimited duration
                </li>
                <li className="flex items-center gap-2 text-slate-300">
                  <Check className="w-5 h-5 text-green-400" />
                  Commercial license
                </li>
              </ul>
              <button className="btn-secondary w-full">Contact Sales</button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center">
                <Video className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold gradient-text">SiteReel</span>
            </div>
            <p className="text-slate-400 text-sm">
              © 2025 SiteReel. Turn any website into a promo video.
            </p>
            <div className="flex items-center gap-4 text-sm text-slate-400">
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
