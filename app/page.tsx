
"use client";

import { useEffect, useRef, useState } from "react";
import bs58 from "bs58";
import {
  Transaction,
  VersionedTransaction,
  Connection,
  PublicKey,
} from "@solana/web3.js";
import { AnchorProvider } from "@anchor-lang/core/dist/esm/provider.js";
import { PmAmmClient } from "@pm-amm/sdk";
import {
  marketState,
  quoteSwap,
  minOutput,
} from "../lib/pm-amm-market-helpers";

const actionUrl =
  "https://blink-market-solana.netlify.app/api/actions/predict";

const PM_AMM_PROGRAM_ID = new PublicKey(
  "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y"
);

const DEVNET_USDC_MINT = new PublicKey(
  "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ"
);
const YES_MINT = new PublicKey(
  "9d8sZfhSFqvM1qR6Es55Hqbe73QcF78CcFuvspGW9brU"
);

const NO_MINT = new PublicKey(
  "9NvkNCV7TfwGHkHokLniyN7o1temS3hvQRVqxVJUm2u"
);

const DEVNET_RPC = "https://api.devnet.solana.com";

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

type ChainMarketAccount = NonNullable<
  Awaited<ReturnType<PmAmmClient["fetchMarket"]>>
>;

type PhantomProvider = {
  isPhantom?: boolean;
  publicKey?: { toString(): string };

  connect: () => Promise<{ publicKey: { toString(): string } }>;

  signTransaction: <T extends Transaction | VersionedTransaction>(
    transaction: T
  ) => Promise<T>;

  signAllTransactions: <T extends Transaction | VersionedTransaction>(
    transactions: T[]
  ) => Promise<T[]>;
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
  const swapInProgressRef = useRef(false);
  const [swapInProgress, setSwapInProgress] = useState(false);
  const [market, setMarket] = useState<ActionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [walletAddress, setWalletAddress] = useState("");
  const [walletMessage, setWalletMessage] = useState("");
  const [phantomProvider, setPhantomProvider] =
    useState<PhantomProvider | null>(null);
  const [copied, setCopied] = useState(false);
  const [createdMarketAddress, setCreatedMarketAddress] = useState("HkVNA627L4HFRJMsHhZGfVJWVTtuGQNvgBtQWNnSdVoC");

  const [chainMarket, setChainMarket] =
    useState<ChainMarketAccount | null>(null);

  const [chainMarketError, setChainMarketError] = useState("");

  const [tradeDirection, setTradeDirection] =
  useState<
    "usdcToYes" |
    "usdcToNo" |
    "yesToUsdc" |
    "noToUsdc"
  >("usdcToYes");

  const [tradeAmount, setTradeAmount] = useState("1");
  const [tradeMessage, setTradeMessage] = useState("");
  const [yesBalance, setYesBalance] = useState<number | null>(null);
const [noBalance, setNoBalance] = useState<number | null>(null);

  // Load Solana Action market information.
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

  // Fetch the actual PREDICT market account from Solana Devnet.
  useEffect(() => {
    if (!createdMarketAddress) return;

    let cancelled = false;

    async function loadChainMarket() {
      try {
        const connection = new Connection(DEVNET_RPC, "confirmed");

        const client = PmAmmClient.readOnly(
          connection,
          PM_AMM_PROGRAM_ID,
          DEVNET_USDC_MINT
        );

        const account = await client.fetchMarket(
          new PublicKey(createdMarketAddress)
        );

        if (!account) {
          throw new Error("Market not found on Devnet.");
        }

        if (!cancelled) {
          setChainMarket(account);
          setChainMarketError("");

          console.log("LIVE PREDICT MARKET:", account);
          console.log("COLLATERAL MINT CHECK:", {
            actual: account.collateralMint.toBase58(),
            configured: DEVNET_USDC_MINT.toBase58(),
            matches: account.collateralMint.equals(DEVNET_USDC_MINT),
          });
          console.log("LIVE MARKET STATE:", marketState(account));
        }
      } catch (err) {
        if (!cancelled) {
          setChainMarketError(
            err instanceof Error ? err.message : String(err)
          );
        }
      }
    }

    loadChainMarket();

    const interval = window.setInterval(loadChainMarket, 15000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [createdMarketAddress]);
async function refreshShareBalances(
  address: string
): Promise<{ yes: number; no: number }> {
  const connection = new Connection(DEVNET_RPC, "confirmed");
  const owner = new PublicKey(address);

  const [yesAccounts, noAccounts] = await Promise.all([
    connection.getParsedTokenAccountsByOwner(owner, {
      mint: YES_MINT,
    }),
    connection.getParsedTokenAccountsByOwner(owner, {
      mint: NO_MINT,
    }),
  ]);

  const yesRaw = yesAccounts.value.reduce(
    (total, account) =>
      total + Number(account.account.data.parsed.info.tokenAmount.amount),
    0
  );

  const noRaw = noAccounts.value.reduce(
    (total, account) =>
      total + Number(account.account.data.parsed.info.tokenAmount.amount),
    0
  );

  const yes = yesRaw / 1_000_000;
  const no = noRaw / 1_000_000;

  setYesBalance(yes);
  setNoBalance(no);

  return { yes, no };
}
  async function connectWallet() {
    try {
      const provider = window.phantom?.solana ?? window.solana;

      if (!provider) {
        setWalletMessage("Please install or open Phantom Wallet.");
        return;
      }

      const response = await provider.connect();

      setPhantomProvider(provider);
      setWalletAddress(response.publicKey.toString());
setWalletMessage("Phantom wallet connected.");

await refreshShareBalances(response.publicKey.toString());
    } catch {
      setWalletMessage("Wallet connection was cancelled or failed.");
    }
  }

  function createPmAmmClient() {
    if (!phantomProvider || !walletAddress) {
      throw new Error("Connect your Phantom wallet first.");
    }

    const connection = new Connection(DEVNET_RPC, "confirmed");

    const wallet = {
      publicKey: new PublicKey(walletAddress),

      // Phantom signs the transaction after the blockhash is checked.
      signTransaction: async <T extends Transaction | VersionedTransaction>(
        transaction: T
      ): Promise<T> => {
        const blockhash =
          transaction instanceof Transaction
            ? transaction.recentBlockhash
            : transaction.message.recentBlockhash;

        console.log("TRANSACTION BLOCKHASH:", blockhash);

        const genesisHash = await connection.getGenesisHash();
        console.log("APP RPC GENESIS HASH:", genesisHash);

        if (!blockhash) {
          throw new Error("Transaction has no recent blockhash.");
        }

        const validity = await connection.isBlockhashValid(blockhash, {
          commitment: "confirmed",
        });

        console.log(
          "BLOCKHASH VALID BEFORE PHANTOM:",
          validity.value
        );

        if (!validity.value) {
          throw new Error(
            "Transaction blockhash is already invalid. Not signing."
          );
        }

        console.log("Passing transaction to Phantom.");

        const signedTransaction =
          await phantomProvider.signTransaction(transaction);

        const validityAfterSigning = await connection.isBlockhashValid(
          blockhash,
          { commitment: "confirmed" }
        );

        console.log(
          "BLOCKHASH VALID AFTER PHANTOM:",
          validityAfterSigning.value
        );

        if (!validityAfterSigning.value) {
          throw new Error(
            "The transaction blockhash expired while Phantom was signing. Please retry."
          );
        }

        return signedTransaction;
      },

      signAllTransactions: <T extends Transaction | VersionedTransaction>(
        transactions: T[]
      ): Promise<T[]> =>
        phantomProvider.signAllTransactions(transactions),
    };

    const anchorProvider = new AnchorProvider(connection, wallet, {
      preflightCommitment: "confirmed",
      commitment: "confirmed",
    });

    // Replace Anchor's legacy confirmation flow with blockheight-aware
    // confirmation. PREDICT's SDK still builds all swap instructions.
    anchorProvider.sendAndConfirm = async (tx, signers, opts) => {
      if (!(tx instanceof Transaction)) {
        throw new Error(
          "This transaction handler currently supports legacy Solana transactions only."
        );
      }

      const options = opts ?? anchorProvider.opts;

      tx.feePayer = tx.feePayer ?? wallet.publicKey;

      // Preserve both values from the same blockhash response.
      const latestBlockhash = await connection.getLatestBlockhash(
        options.preflightCommitment
      );

      tx.recentBlockhash = latestBlockhash.blockhash;

      if (signers) {
        for (const signer of signers) {
          tx.partialSign(signer);
        }
      }

      console.log(
        "SUBMISSION BLOCKHASH:",
        latestBlockhash.blockhash
      );

      console.log(
        "LAST VALID BLOCK HEIGHT:",
        latestBlockhash.lastValidBlockHeight
      );

      console.log("=== PRE-SIGN TRANSACTION INSPECTION ===");
      console.log("Fee payer:", tx.feePayer?.toBase58());
      console.log("Blockhash:", tx.recentBlockhash);

      tx.instructions.forEach((ix, index) => {
        console.log(`Instruction ${index + 1}`);
        console.log("Program:", ix.programId.toBase58());
        console.log(
          "Accounts:",
          ix.keys.map((key) => ({
            address: key.pubkey.toBase58(),
            signer: key.isSigner,
            writable: key.isWritable,
          }))
        );
        console.log("Data (hex):", Array.from(ix.data, (byte) => byte.toString(16).padStart(2, "0")).join(""));
      });

      console.log("=== END PRE-SIGN INSPECTION ===");
      // Phantom signs the prepared transaction.
      const phantomSignedTransaction = await wallet.signTransaction(tx);

  // Rehydrate Phantom's result into this app's local web3.js Transaction class.
  const signedTransaction = Transaction.from(
    phantomSignedTransaction.serialize({
      requireAllSignatures: false,
      verifySignatures: false,
    })
  );

  if (!(signedTransaction instanceof Transaction)) {
    throw new Error("Failed to normalize Phantom-signed legacy transaction.");
  }

  console.log("NORMALIZED TX IS LEGACY:", signedTransaction instanceof Transaction);
  console.log("NORMALIZED TX BLOCKHASH:", signedTransaction.recentBlockhash);
  console.log("NORMALIZED TX SIGNATURE COUNT:", signedTransaction.signatures.length);

      // TEMPORARY: Simulate the signed legacy transaction before broadcasting.
      console.log("=== SIGNED TRANSACTION SIMULATION ===");

  const diagnosticTx = signedTransaction as any;

  console.log("SIGNED TX CONSTRUCTOR:", diagnosticTx?.constructor?.name);
  console.log("SIGNED TX IS LEGACY:", signedTransaction instanceof Transaction);
  console.log("SIGNED TX IS VERSIONED:", signedTransaction instanceof VersionedTransaction);
  console.log("SIGNED TX KEYS:", Object.keys(diagnosticTx ?? {}));
  console.log("SIGNED TX MESSAGE:", diagnosticTx?.message ?? null);
  console.log("SIGNED TX MESSAGE HEADER:", diagnosticTx?.message?.header ?? null);
  console.log(
    "SIGNED TX BLOCKHASH:",
    diagnosticTx?.recentBlockhash ?? diagnosticTx?.message?.recentBlockhash ?? null
  );
  console.log("SIGNED TX SIGNATURE COUNT:", diagnosticTx?.signatures?.length ?? null);

      const simulation = await connection.simulateTransaction(
        signedTransaction
      );

      console.log("SIMULATION ERROR:", simulation.value.err);
      console.log("SIMULATION LOGS:", simulation.value.logs);

      if (simulation.value.err) {
        throw new Error(
          `Transaction simulation failed: ${JSON.stringify(
            simulation.value.err
          )}\n${simulation.value.logs?.join("\n") ?? ""}`
        );
      }

      console.log("SIMULATION PASSED.");


      // Capture the wallet signature before broadcasting.
      const localSignatureBytes = signedTransaction.signature;

      if (!localSignatureBytes) {
        throw new Error(
          "Signed transaction is missing its fee-payer signature."
        );
      }

      const localSignature = bs58.encode(localSignatureBytes);

      // Submit the signed transaction.
      let signature: string;

      try {
        signature = await connection.sendRawTransaction(
          signedTransaction.serialize(),
          {
            skipPreflight: options.skipPreflight,
            preflightCommitment:
              options.preflightCommitment || options.commitment,
            minContextSlot: options.minContextSlot,
          }
        );

        if (signature !== localSignature) {
          throw new Error(
            `RPC signature mismatch. Local: ${localSignature}; RPC: ${signature}`
          );
        }

        console.log("TRANSACTION SUBMITTED:", signature);
      } catch (broadcastError) {
        console.error("BROADCAST REQUEST ERROR:", broadcastError);

        const statusResult = await connection
          .getSignatureStatuses([localSignature], {
            searchTransactionHistory: true,
          })
          .catch(() => null);

        const status = statusResult?.value[0] ?? null;

        if (status?.err) {
          throw new Error(
            `Transaction failed on-chain: ${JSON.stringify(
              status.err
            )}\nSignature: ${localSignature}`
          );
        }

        if (
          status &&
          (status.confirmationStatus === "confirmed" ||
            status.confirmationStatus === "finalized")
        ) {
          console.log(
            "TRANSACTION CONFIRMED THROUGH BROADCAST RECOVERY:",
            localSignature
          );
          return localSignature;
        }

        const transactionDetails = await connection
          .getTransaction(localSignature, {
            commitment: "confirmed",
            maxSupportedTransactionVersion: 0,
          })
          .catch(() => null);

        if (transactionDetails?.meta) {
          if (transactionDetails.meta.err) {
            throw new Error(
              `Transaction failed on-chain: ${JSON.stringify(
                transactionDetails.meta.err
              )}\nSignature: ${localSignature}\n${
                transactionDetails.meta.logMessages?.join("\n") ?? ""
              }`
            );
          }

          console.log(
            "TRANSACTION CONFIRMED THROUGH BROADCAST TRANSACTION LOOKUP:",
            localSignature
          );
          return localSignature;
        }

        throw new Error(
          `TRANSACTION BROADCAST STATUS IS UNKNOWN.\n` +
          `Signature: ${localSignature}\n` +
          `Do not submit this swap again until this signature has been checked on Devnet.\n` +
          `Broadcast error: ${
            broadcastError instanceof Error
              ? broadcastError.message
              : String(broadcastError)
          }`
        );
      }

      // Confirm using the original blockhash validity window.
      let confirmation: Awaited<
        ReturnType<typeof connection.confirmTransaction>
      >;

      try {
        confirmation = await connection.confirmTransaction(
          {
            signature,
            blockhash: latestBlockhash.blockhash,
            lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
          },
          options.commitment
        );
      } catch (confirmationError) {
        console.error("CONFIRMATION REQUEST ERROR:", confirmationError);

        const statusResult = await connection
          .getSignatureStatuses([signature], {
            searchTransactionHistory: true,
          })
          .catch(() => null);

        const status = statusResult?.value[0] ?? null;

        if (status?.err) {
          throw new Error(
            `Transaction failed on-chain: ${JSON.stringify(
              status.err
            )}\nSignature: ${signature}`
          );
        }

        if (
          status &&
          (status.confirmationStatus === "confirmed" ||
            status.confirmationStatus === "finalized")
        ) {
          console.log(
            "TRANSACTION CONFIRMED THROUGH SIGNATURE STATUS:",
            signature
          );
          return signature;
        }

        const transactionDetails = await connection
          .getTransaction(signature, {
            commitment: "confirmed",
            maxSupportedTransactionVersion: 0,
          })
          .catch(() => null);

        if (transactionDetails?.meta) {
          if (transactionDetails.meta.err) {
            throw new Error(
              `Transaction failed on-chain: ${JSON.stringify(
                transactionDetails.meta.err
              )}\nSignature: ${signature}\n${
                transactionDetails.meta.logMessages?.join("\n") ?? ""
              }`
            );
          }

          console.log(
            "TRANSACTION CONFIRMED THROUGH TRANSACTION LOOKUP:",
            signature
          );
          return signature;
        }

        throw new Error(
          `TRANSACTION SUBMITTED BUT CONFIRMATION IS UNKNOWN.\n` +
          `Signature: ${signature}\n` +
          `Do not submit this swap again until this signature has been checked on Devnet.\n` +
          `Confirmation error: ${
            confirmationError instanceof Error
              ? confirmationError.message
              : String(confirmationError)
          }`
        );
      }

      if (confirmation.value.err) {
        const transactionDetails = await connection
          .getTransaction(signature, {
            commitment: "confirmed",
            maxSupportedTransactionVersion: 0,
          })
          .catch(() => null);

        const logs =
          transactionDetails?.meta?.logMessages?.join("\n") ?? "";

        throw new Error(
          `Transaction failed: ${JSON.stringify(
            confirmation.value.err
          )}\nSignature: ${signature}\n${logs}`
        );
      }

      console.log("TRANSACTION CONFIRMED:", signature);

      return signature;
    };

    return PmAmmClient.fromProvider(
      anchorProvider,
      PM_AMM_PROGRAM_ID,
      DEVNET_USDC_MINT
    );
  }

  async function testPmAmmConnection() {
    try {
      setWalletMessage("Checking PREDICT pm-AMM on Solana Devnet...");

      const connection = new Connection(DEVNET_RPC, "confirmed");

      const client = PmAmmClient.readOnly(
        connection,
        PM_AMM_PROGRAM_ID,
        DEVNET_USDC_MINT
      );

      const markets = await client.fetchAllMarkets();
      const now = Math.floor(Date.now() / 1000);

      const activeMarkets = markets.filter(({ account }) => {
        const start = Number(account.startTs.toString());
        const end = Number(account.endTs.toString());

        return start <= now && end > now && !account.resolved;
      });

      if (!walletAddress) {
        console.log("Connect Phantom to search for your markets.");
      } else {
        const ownedMarkets = markets.filter(
          ({ account }) =>
            account.authority.toBase58() === walletAddress
        );

        console.log("CONNECTED WALLET:", walletAddress);
        console.log(
          "MARKETS CREATED BY THIS WALLET:",
          ownedMarkets.length
        );

        console.table(
          ownedMarkets.map(({ publicKey, account }) => ({
            name: String.fromCharCode(...account.name).replace(/\0/g, ""),
            address: publicKey.toBase58(),
            authority: account.authority.toBase58(),
            collateralMint: account.collateralMint.toBase58(),
            startTs: account.startTs.toString(),
            endTs: account.endTs.toString(),
            reserveYes: account.reserveYes.toString(),
            reserveNo: account.reserveNo.toString(),
            totalLpShares: account.totalLpShares.toString(),
            resolved: account.resolved,
          }))
        );
      }

      setWalletMessage(
        `Connected successfully! Found ${markets.length} total markets and ${activeMarkets.length} unresolved markets within their time window.`
      );
    } catch (error) {
      console.error("pm-AMM connection test failed:", error);

      setWalletMessage(
        `Connection test failed: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  async function createBlinkMarket() {
    try {
      if (!phantomProvider || !walletAddress) {
        throw new Error("Connect your Phantom wallet first.");
      }

      if (createdMarketAddress) {
        throw new Error(
          "A market address is already saved. We won't create another market."
        );
      }

      setWalletMessage(
        "Preparing your BlinkMarket on PREDICT pm-AMM..."
      );

      const client = createPmAmmClient();

      const q4End = Date.UTC(2027, 0, 1, 0, 0, 0);

      const durationSecs = Math.floor(
        (q4End - Date.now()) / 1000
      );

      if (durationSecs <= 0) {
        throw new Error("The Q4 2026 market deadline has passed.");
      }

      setWalletMessage(
        "Review the market creation transaction in Phantom. It will deposit 100 mUSDC if approved."
      );

      const result = await client.send.createMarket({
        name: "Will SOL reach $300 before Q4 2026 ends?",
        durationSecs,
        initialPriceBps: 5000,
        depositUsdc: 100,
      });

      setCreatedMarketAddress(result.marketPda);

      localStorage.setItem(
        "blinkMarketAddress",
        result.marketPda
      );

      setWalletMessage(
        `MARKET CREATED SUCCESSFULLY!\n\n` +
        `Market address: ${result.marketPda}\n` +
        `Market ID: ${result.marketId.toString()}\n` +
        `Transaction: ${result.signature}`
      );

      console.log("BLINKMARKET CREATED:", result);
    } catch (error) {
      console.error("Market creation failed:", error);

      setWalletMessage(
        `Market creation failed: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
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

  const liveMarketState = chainMarket
    ? marketState(chainMarket)
    : null;

  const isSellDirection =
    tradeDirection === "yesToUsdc" ||
    tradeDirection === "noToUsdc";

  const selectedShareName =
    tradeDirection === "usdcToYes" || tradeDirection === "yesToUsdc"
      ? "YES"
      : "NO";

  const selectedShareBalance =
    tradeDirection === "yesToUsdc"
      ? yesBalance
      : tradeDirection === "noToUsdc"
      ? noBalance
      : null;

  const tradeInputLabel = isSellDirection
    ? `Amount of ${selectedShareName} shares to sell`
    : "{tradeInputLabel}";

  const tradeOutputLabel = isSellDirection
    ? "Estimated mUSDC output"
    : `Estimated ${selectedShareName} tokens`;

  const tradeQuote = (() => {
    if (!chainMarket || !liveMarketState) return null;

    const amount = Number(tradeAmount);

    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 1000000
    ) {
      return null;
    }

    if (
      isSellDirection &&
      selectedShareBalance !== null &&
      amount > selectedShareBalance
    ) {
      return {
        error: `You only have ${selectedShareBalance.toFixed(6)} ${selectedShareName} shares available.`,
      };
    }

    try {
      const amountIn = Math.floor(amount * 1_000_000);

      const quote = quoteSwap(
        chainMarket,
        tradeDirection,
        amountIn
      );

      return {
        output: quote.out / 1_000_000,
        fee: quote.fee / 1_000_000,
        minimumOutput: minOutput(quote, 100) / 1_000_000,
        averagePrice: quote.avgPrice,
      };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : String(err),
      };
    }
  })();
  async function executeSwap() {
    if (swapInProgressRef.current) {
      console.log("Swap already in progress. Duplicate request blocked.");
      return;
    }

    swapInProgressRef.current = true;
    setSwapInProgress(true);

    try {
      if (!phantomProvider || !walletAddress) {
        throw new Error("Connect your Phantom wallet first.");
      }

      if (!createdMarketAddress || !chainMarket) {
        throw new Error("The on-chain market is not loaded.");
      }

      const amount = Number(tradeAmount);

      if (
        !Number.isFinite(amount) ||
        amount <= 0 ||
        amount > 1000000
      ) {
        throw new Error("Enter a valid trade amount.");
      }

      if (tradeDirection === "yesToUsdc" || tradeDirection === "noToUsdc") {
        const balances = await refreshShareBalances(walletAddress);

        const available =
          tradeDirection === "yesToUsdc" ? balances.yes : balances.no;

        const shareName =
          tradeDirection === "yesToUsdc" ? "YES" : "NO";

        if (amount > available) {
          throw new Error(
            `You only have ${available.toFixed(6)} ${shareName} shares available.`
          );
        }
      }

      const amountIn = Math.floor(amount * 1_000_000);

      if (amountIn <= 0) {
        throw new Error("Trade amount is too small.");
      }

      const quote = quoteSwap(
        chainMarket,
        tradeDirection,
        amountIn
      );

      const minimumOutputMicro = minOutput(quote, 100);

      setTradeMessage(
        "Preparing swap. Review the transaction in Phantom before approving."
      );

      const client = createPmAmmClient();

      const signature = await client.send.swap(
        new PublicKey(createdMarketAddress),
        tradeDirection,
        amountIn,
        minimumOutputMicro
      );

      setTradeMessage(
        `SWAP CONFIRMED!\n\nTransaction signature:\n${signature}`
      );

      console.log("PREDICT SWAP CONFIRMED:", signature);

      // Refresh the market account after the confirmed swap.
      try {
        const connection = new Connection(DEVNET_RPC, "confirmed");

        const readOnlyClient = PmAmmClient.readOnly(
          connection,
          PM_AMM_PROGRAM_ID,
          DEVNET_USDC_MINT
        );

        const updatedMarket = await readOnlyClient.fetchMarket(
          new PublicKey(createdMarketAddress)
        );

        if (updatedMarket) {
          setChainMarket(updatedMarket);
        }
      } catch (marketRefreshError) {
        console.error(
          "Swap confirmed, but market refresh failed:",
          marketRefreshError
        );

        setWalletMessage(
          "Swap confirmed. Market data could not refresh; please refresh the page."
        );
      }
      try {
  await refreshShareBalances(walletAddress);
} catch (balanceError) {
  console.error("Could not refresh share balances:", balanceError);
  setWalletMessage(
    "Swap confirmed. Please reconnect or refresh to update token balances."
  );
}
    } catch (err) {
      console.error("PREDICT SWAP FAILED:", err);

      const errorMessage =
        err instanceof Error ? err.message : String(err);

      setTradeMessage(
        errorMessage.startsWith(
          "TRANSACTION SUBMITTED BUT CONFIRMATION IS UNKNOWN."
        ) ||
        errorMessage.startsWith(
          "TRANSACTION BROADCAST STATUS IS UNKNOWN."
        )
          ? errorMessage
          : `Swap failed: ${errorMessage}`
      );
    } finally {
      swapInProgressRef.current = false;
      setSwapInProgress(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-5">
      <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-6 shadow-2xl">

        <header className="space-y-2">
          <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full bg-purple-500/20 text-purple-300">
            SOLANA DEVNET
          </span>

          <h1 className="text-3xl font-bold">BlinkMarket</h1>

          <p className="text-sm text-slate-400">
            Explore prediction markets powered by Solana Actions.
          </p>
        </header>

        <section className="rounded-xl bg-slate-800/70 border border-slate-700 p-5 space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-xs uppercase tracking-wider text-slate-400">
              Featured Market
            </p>

            <span className="text-xs text-green-400">Devnet</span>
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

              <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-4 space-y-3">
                <div className="flex justify-between items-center">
                  <h3 className="text-sm font-semibold">
                    On-chain Market Data
                  </h3>

                  {liveMarketState && (
                    <span className="text-xs text-green-400">
                      Live
                    </span>
                  )}
                </div>

                {!createdMarketAddress && (
                  <p className="text-xs text-slate-400">
                    No saved market address found. Your created market will appear here.
                  </p>
                )}

                {createdMarketAddress && !chainMarket && !chainMarketError && (
                  <p className="text-xs text-slate-400">
                    Loading your actual Devnet market...
                  </p>
                )}

                {chainMarketError && (
                  <p className="text-xs text-red-400 break-words">
                    Could not load on-chain market: {chainMarketError}
                  </p>
                )}

                {liveMarketState && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-lg bg-slate-800 p-3">
                        <p className="text-xs text-slate-400">
                          YES probability
                        </p>

                        <p className="text-xl font-bold text-green-300">
                          {(liveMarketState.price * 100).toFixed(2)}%
                        </p>
                      </div>

                      <div className="rounded-lg bg-slate-800 p-3">
                        <p className="text-xs text-slate-400">
                          NO probability
                        </p>

                        <p className="text-xl font-bold text-red-300">
                          {((1 - liveMarketState.price) * 100).toFixed(2)}%
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-slate-400">
                      {liveMarketState.resolved
                        ? `Market resolved. Winner: ${liveMarketState.winner ?? "Not specified"}`
                        : liveMarketState.expired
                        ? "Market has expired."
                        : `Time remaining: ${Math.floor(
                            liveMarketState.secondsLeft / 86400
                          )} days`}
                    </p>

                    <p className="text-xs text-slate-500 break-all">
                      Market address: {createdMarketAddress}
                    </p>

                    {/* Quote preview */}
                    <div className="border-t border-slate-700 pt-4 space-y-3">
                      <div>
                        <h3 className="text-sm font-semibold">
                          Trade Quote Preview
                        </h3>

                        <p className="text-xs text-slate-400 mt-1">
                          Preview an estimated swap using the live pm-AMM market data.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setTradeDirection("usdcToYes")}
                          className={`rounded-lg border p-3 text-sm font-semibold transition ${
                            tradeDirection === "usdcToYes"
                              ? "border-green-500 bg-green-500/20 text-green-300"
                              : "border-slate-700 bg-slate-800 text-slate-300"
                          }`}
                        >
                          Buy YES
                        </button>

                        <button
                          type="button"
                          onClick={() => setTradeDirection("usdcToNo")}
                          className={`rounded-lg border p-3 text-sm font-semibold transition ${
                            tradeDirection === "usdcToNo"
                              ? "border-red-500 bg-red-500/20 text-red-300"
                              : "border-slate-700 bg-slate-800 text-slate-300"
                          }`}
                        >
                          Buy NO
                        </button>

                        <button
                          type="button"
                          onClick={() => setTradeDirection("yesToUsdc")}
                          className={`rounded-lg border p-3 text-sm font-semibold transition ${
                            tradeDirection === "yesToUsdc"
                              ? "border-green-500 bg-green-500/20 text-green-300"
                              : "border-slate-700 bg-slate-800 text-slate-300"
                          }`}
                        >
                          Sell YES
                        </button>

                        <button
                          type="button"
                          onClick={() => setTradeDirection("noToUsdc")}
                          className={`rounded-lg border p-3 text-sm font-semibold transition ${
                            tradeDirection === "noToUsdc"
                              ? "border-red-500 bg-red-500/20 text-red-300"
                              : "border-slate-700 bg-slate-800 text-slate-300"
                          }`}
                        >
                          Sell NO
                        </button>
                      </div>
                      {walletAddress && (
                        <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                          <div className="rounded-lg bg-slate-800 p-3 text-slate-300">
                            YES balance:{" "}
                            {yesBalance === null ? "Loading..." : yesBalance.toFixed(6)}
                          </div>
                          <div className="rounded-lg bg-slate-800 p-3 text-slate-300">
                            NO balance:{" "}
                            {noBalance === null ? "Loading..." : noBalance.toFixed(6)}
                          </div>
                        </div>
                      )}<div className="space-y-1">
                        <label
                          htmlFor="tradeAmount"
                          className="block text-xs text-slate-400"
                        >
                          {tradeInputLabel}
                        </label>

                        <input
                          id="tradeAmount"
                          type="number"
                          min={isSellDirection ? "0.000001" : "0.01"}
                          max={isSellDirection ? (selectedShareBalance ?? 0) : 1000000}
                          step={isSellDirection ? "0.000001" : "0.01"}
                          value={tradeAmount}
                          onChange={(event) =>
                            setTradeAmount(event.target.value)
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-3 text-white outline-none focus:border-purple-500"
                        />
                      </div>

                      {!tradeQuote && (
                        <p className="text-xs text-amber-300">
                          Enter a valid amount greater than zero to calculate a quote.
                        </p>
                      )}

                      {tradeQuote && "error" in tradeQuote && (
                        <p className="text-xs text-red-400 break-words">
                          Quote unavailable: {tradeQuote.error}
                        </p>
                      )}

                      {tradeQuote && !("error" in tradeQuote) && (
                        <div className="rounded-lg bg-slate-800 p-4 space-y-3">
                          <div className="flex justify-between gap-3">
                            <span className="text-xs text-slate-400">
                              {tradeOutputLabel}
                            </span>

                            <span className="text-sm font-semibold text-white text-right">
                              {tradeQuote.output.toFixed(6)}
                            </span>
                          </div>

                          <div className="flex justify-between gap-3">
                            <span className="text-xs text-slate-400">
                              Estimated trading fee
                            </span>

                            <span className="text-sm text-white">
                              {tradeQuote.fee.toFixed(6)} mUSDC
                            </span>
                          </div>

                          <div className="flex justify-between gap-3">
                            <span className="text-xs text-slate-400">
                              Minimum output (1% slippage)
                            </span>

                            <span className="text-sm font-semibold text-white text-right">
                              {tradeQuote.minimumOutput.toFixed(6)} {isSellDirection ? "mUSDC" : selectedShareName}
                            </span>
                          </div>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={executeSwap}
                        disabled={
                          swapInProgress ||
                          !walletAddress ||
                          !phantomProvider ||
                          !chainMarket ||
                          !tradeQuote ||
                          "error" in tradeQuote ||
                          (isSellDirection && (
                            selectedShareBalance === null ||
                            Number(tradeAmount) > selectedShareBalance
                          )) ||
                          liveMarketState?.resolved ||
                          liveMarketState?.expired
                        }
                        className="w-full rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed py-3 px-4 text-sm font-semibold transition"
                      >
                        {swapInProgress
                          ? "Processing Swap..."
                          : walletAddress
                            ? (isSellDirection ? `Review Sell ${selectedShareName} in Phantom` : "Review Swap in Phantom")
                            : "Connect Wallet to Trade"}
                      </button>

                      {tradeMessage && (
                        <p className="text-xs text-slate-300 whitespace-pre-wrap break-all">
                          {tradeMessage}
                        </p>
                      )}

                      <p className="text-xs text-amber-300">
                        Devnet only. Review the amount, estimated output, and network fee in Phantom before approving.
                      </p>
                    </div>
                  </>
                )}
              </div>

              <p className="text-xs text-amber-300">
                Devnet only. Review the trade direction, amount, estimated output, and transaction details in Phantom before approving.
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
            <p className="text-xs text-slate-300 whitespace-pre-wrap">
              {walletMessage}
            </p>
          )}

          <button
            onClick={testPmAmmConnection}
            className="w-full rounded-xl border border-green-600 text-green-300 hover:bg-green-600/10 py-3 px-4 text-sm font-semibold transition"
          >
            Test pm-AMM Devnet Connection
          </button>

          <button
            onClick={createBlinkMarket}
            disabled={!walletAddress || !!createdMarketAddress}
            className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed py-3 px-4 text-sm font-semibold transition"
          >
            {createdMarketAddress
              ? "Market Already Created"
              : "Create BlinkMarket"}
          </button>

          {createdMarketAddress && (
            <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-3">
              <p className="text-sm font-semibold text-blue-300">
                Your Created Market
              </p>

              <p className="mt-2 break-all text-xs text-slate-300">
                {createdMarketAddress}
              </p>
            </div>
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
