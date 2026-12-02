'use client';

import React, { useState } from 'react';

export default function Home() {
  const [copied, setCopied] = useState(false);
  const blinkUrl = "https://dial.to/devnet?action=solana-action:https://blink-market.vercel.app/api/actions/trade";

  const handleCopy = () => {
    navigator.clipboard.writeText(blinkUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6 font-sans">
      <header className="mb-8 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-purple-400">⚡ BlinkMarket</h1>
        <p className="text-slate-400 mt-2">Instant prediction markets powered by Solana Blinks & Spark pm-AMM</p>
      </header>

      <main className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <span className="bg-purple-900/50 text-purple-300 text-xs px-2.5 py-1 rounded-full font-medium">Devnet Market</span>
          <span className="text-xs text-slate-500">Spark `$PREDICT`</span>
        </div>

        <h2 className="text-xl font-semibold mb-2">Will SOL hit $300 before Q4 ends?</h2>
        <p className="text-sm text-slate-400 mb-6">Trade outcome tokens directly via social feeds or linked wallets.</p>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/50 text-center">
            <span className="text-xs text-slate-400 block mb-1">YES Price</span>
            <span className="text-2xl font-bold text-emerald-400">0.62 SOL</span>
          </div>
          <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/50 text-center">
            <span className="text-xs text-slate-400 block mb-1">NO Price</span>
            <span className="text-2xl font-bold text-rose-400">0.38 SOL</span>
          </div>
        </div>

        <div className="flex gap-3">
          <button 
            onClick={handleCopy}
            className="flex-1 bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium py-2.5 rounded-xl transition"
          >
            {copied ? "Link Copied! ✓" : "Copy Blink Link"}
          </button>
          <a 
            href={`https://twitter.com/intent/tweet?text=${encodeURIComponent("Check out this prediction market on BlinkMarket!")}&url=${encodeURIComponent(blinkUrl)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium py-2.5 px-4 rounded-xl transition flex items-center justify-center"
          >
            Share on 𝕏
          </a>
        </div>
      </main>

      <footer className="mt-8 text-xs text-slate-600">
        Contract ID: EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV
      </footer>
    </div>
  );
}
