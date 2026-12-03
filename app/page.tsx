"use client";

import { useState } from "react";

export default function Home() {
  const [copied, setCopied] = useState(false);

 const actionUrl = "https://blink-market-solana.netlify.app/api/actions/predict";

  const dialectUrl = `https://dial.to/devnet?action=solana-action:${encodeURIComponent(actionUrl)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(dialectUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-5 shadow-xl">
        <div className="space-y-1">
          <span className="inline-block text-xs font-semibold px-2.5 py-1 rounded-full bg-purple-500/20 text-purple-300">
            Devnet - Solana Blink
          </span>
          <h1 className="text-2xl font-bold text-white pt-2">BlinkMarket</h1>
          <p className="text-sm text-slate-400">
            Trade YES/NO outcome tokens directly via Spark pm-AMM and Solana Blinks.
          </p>
        </div>

        <div className="rounded-xl bg-slate-800/70 border border-slate-700/60 p-4 space-y-2">
          <p className="text-xs uppercase tracking-wider text-slate-400">Featured Market</p>
          <h2 className="text-base font-semibold text-white">
            Will SOL hit $300 before Q4 ends?
          </h2>
          <div className="flex items-center justify-between text-xs text-slate-300 pt-2">
            <span>Outcome A: YES</span>
            <span>Outcome B: NO</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="w-full py-3 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 font-medium text-sm text-white transition cursor-pointer"
        >
          {copied ? "Blink Link Copied!" : "Copy Devnet Blink Link"}
        </button>
      </div>
    </main>
  );
}
