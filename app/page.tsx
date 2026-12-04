"use client";

import { useEffect, useState } from "react";

const actionUrl =
  "https://blink-market-solana.netlify.app/api/actions/predict";

type Action = {
  label: string;
  href: string;
};

type ActionData = {
  title: string;
  description: string;
  links: {
    actions: Action[];
  };
};

type PhantomProvider = {
  isPhantom?: boolean;
  publicKey?: { toString(): string };
  connect: () => Promise<{ publicKey: { toString(): string } }>;
};

declare global {
  interface Window {
    phantom?: {
      solana?: PhantomProvider;
    };
    solana?: PhantomProvider;
  }
}

export default function Home() {
  const [market, setMarket] = useState<ActionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [walletAddress, setWalletAddress] = useState("");
  const [walletMessage, setWalletMessage] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function loadMarket() {
      try {
        const response = await fetch(actionUrl);

        if (!response.ok) {
          throw new Error("Could not load the market.");
        }

        const data: ActionData = await response.json();
        setMarket(data);
      } catch {
        setError("Unable to load BlinkMarket. Please refresh the page.");
      } finally {
        setLoading(false);
      }
    }

    loadMarket();
  }, []);

  async function connectWallet() {
    try {
      const provider =
        window.phantom?.solana ?? window.solana;

      if (!provider) {
        setWalletMessage("Please install or open Phantom Wallet.");
        return;
      }

      const response = await provider.connect();

      setWalletAddress(response.publicKey.toString());
      setWalletMessage("Phantom wallet connected.");
    } catch {
      setWalletMessage("Wallet connection was cancelled or failed.");
    }
  }

  async function copyActionUrl() {
    try {
      await navigator.clipboard.writeText(actionUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const yesAction = market?.links?.actions?.find((action) =>
    action.label.toUpperCase().includes("YES")
  );

  const noAction = market?.links?.actions?.find((action) =>
    action.label.toUpperCase().includes("NO")
  );

  return (
    <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-5">
      <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-6 shadow-2xl">

        <header className="space-y-2">
          <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full bg-purple-500/20 text-purple-300">
            SOLANA DEVNET
          </span>

          <h1 className="text-3xl font-bold">
            BlinkMarket
          </h1>

          <p className="text-sm text-slate-400">
            Explore prediction markets powered by Solana Actions.
          </p>
        </header>

        <section className="rounded-xl bg-slate-800/70 border border-slate-700 p-5 space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-xs uppercase tracking-wider text-slate-400">
              Featured Market
            </p>

            <span className="text-xs text-green-400">
              Devnet
            </span>
          </div>

          {loading && (
            <p className="text-sm text-slate-400">
              Loading market...
            </p>
          )}

          {error && (
            <p className="text-sm text-red-400">{error}</p>
          )}

          {market && (
            <>
              <h2 className="text-xl font-semibold">
                {market.title.replace("BlinkMarket - ", "")}
              </h2>

              <p className="text-sm text-slate-400">
                {market.description}
              </p>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  disabled
                  className="rounded-xl bg-green-700/40 border border-green-600/40 p-4 text-left opacity-80 cursor-not-allowed"
                >
                  <span className="block text-xs text-green-300">
                    OUTCOME A
                  </span>
                  <span className="block text-2xl font-bold mt-1">
                    YES
                  </span>
                  <span className="block text-xs text-slate-300 mt-2">
                    {yesAction?.label ?? "Buy YES"}
                  </span>
                </button>

                <button
                  disabled
                  className="rounded-xl bg-red-700/40 border border-red-600/40 p-4 text-left opacity-80 cursor-not-allowed"
                >
                  <span className="block text-xs text-red-300">
                    OUTCOME B
                  </span>
                  <span className="block text-2xl font-bold mt-1">
                    NO
                  </span>
                  <span className="block text-xs text-slate-300 mt-2">
                    {noAction?.label ?? "Buy NO"}
                  </span>
                </button>
              </div>

              <p className="text-xs text-amber-300">
                Trading is temporarily disabled while the Spark
                market integration is being verified.
              </p>
            </>
          )}
        </section>

        <section className="rounded-xl border border-slate-800 p-4 space-y-3">
          <div>
            <h3 className="font-semibold">Your Wallet</h3>
            <p className="text-xs text-slate-400 mt-1">
              Connect your Phantom wallet on Solana Devnet.
            </p>
          </div>

          <button
            onClick={connectWallet}
            className="w-full rounded-xl bg-purple-600 hover:bg-purple-500 py-3 px-4 text-sm font-semibold transition"
          >
            {walletAddress
              ? "Wallet Connected"
              : "Connect Phantom Wallet"}
          </button>

          {walletAddress && (
            <p className="text-xs text-green-400 break-all">
              {walletAddress}
            </p>
          )}

          {walletMessage && (
            <p className="text-xs text-slate-300">
              {walletMessage}
            </p>
          )}
        </section>

        <button
          onClick={copyActionUrl}
          className="w-full rounded-xl border border-slate-700 hover:bg-slate-800 py-3 text-sm font-medium transition"
        >
          {copied ? "Action URL Copied!" : "Copy Solana Action URL"}
        </button>

        <p className="text-center text-xs text-slate-500">
          BlinkMarket · Built on Solana
        </p>

      </div>
    </main>
  );
}