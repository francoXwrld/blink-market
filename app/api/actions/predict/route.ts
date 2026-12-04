import {
  ActionGetResponse,
  ActionPostRequest,
  ActionPostResponse,
} from "@solana/actions";
import {
  clusterApiUrl,
  Connection,
  LAMPORTS_PER_SOL,
  PublicKey,
  Transaction,
} from "@solana/web3.js";
import { createPmAmmSwapInstruction } from "./pmAmm";

// Explicit CORS headers required by Dialect for Netlify & custom domains
export const ACTIONS_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Content-Encoding, Accept-Encoding, x-action-version, x-blockchain-ids",
  "Access-Control-Expose-Headers": "x-action-version, x-blockchain-ids",
  "x-action-version": "2.4.0",
  "x-blockchain-ids": "solana:EtWTRABZaYqXxICM2mg5vy1V4n84C1w6", // Devnet genesis hash
};

const JSON_HEADERS = {
  ...ACTIONS_CORS_HEADERS,
  "Content-Type": "application/json",
};

const DEFAULT_MARKET_ID = new PublicKey(
  "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin"
);

export async function GET(request: Request) {
  const url = new URL(request.url);
  const marketSlug = url.searchParams.get("market") || "sol-300";
  const customTitle =
    url.searchParams.get("title") || "Will SOL hit $300 before Q4 ends?";

  const encodedTitle = encodeURIComponent(customTitle);
  const encodedMarket = encodeURIComponent(marketSlug);

  const payload: ActionGetResponse = {
    type: "action",
    icon: "https://solana.com/favicon.ico",
    title: `BlinkMarket - ${customTitle}`,
    description:
      "Trade YES/NO outcome tokens directly on-chain via Spark pm-AMM & Solana Blinks.",
    label: "Trade Outcome",
    links: {
      actions: [
        {
          type: "transaction",
          label: "Buy YES (0.1 SOL)",
          href: `/api/actions/predict?choice=yes&amount=0.1&market=${encodedMarket}&title=${encodedTitle}`,
        },
        {
          type: "transaction",
          label: "Buy NO (0.1 SOL)",
          href: `/api/actions/predict?choice=no&amount=0.1&market=${encodedMarket}&title=${encodedTitle}`,
        },
        {
          type: "transaction",
          label: "Custom Trade",
          href: `/api/actions/predict?choice={choice}&amount={amount}&market=${encodedMarket}&title=${encodedTitle}`,
          parameters: [
            {
              name: "choice",
              label: "Outcome (yes or no)",
              required: true,
            },
            {
              name: "amount",
              label: "Amount in SOL (e.g. 0.05)",
              required: true,
            },
          ],
        },
      ],
    },
  };

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: JSON_HEADERS,
  });
}

export async function OPTIONS() {
  return new Response(null, {
    status: 200,
    headers: ACTIONS_CORS_HEADERS,
  });
}

export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    const choice = url.searchParams.get("choice")?.toLowerCase();
    const amountParam = url.searchParams.get("amount") || "0.1";
    const amountSol = parseFloat(amountParam);

    if (choice !== "yes" && choice !== "no") {
      return new Response(
        JSON.stringify({ message: "Invalid choice. Please enter 'yes' or 'no'." }),
        { status: 400, headers: JSON_HEADERS }
      );
    }

    if (isNaN(amountSol) || amountSol <= 0) {
      return new Response(
        JSON.stringify({ message: "Invalid SOL amount." }),
        { status: 400, headers: JSON_HEADERS }
      );
    }

    const body: ActionPostRequest = await request.json();
    const voter = new PublicKey(body.account);
    const amountLamports = Math.round(amountSol * LAMPORTS_PER_SOL);
    const isYesOutcome = choice === "yes";

    const swapInstruction = await createPmAmmSwapInstruction(
      voter,
      DEFAULT_MARKET_ID,
      isYesOutcome,
      amountLamports
    );

    const connection = new Connection(clusterApiUrl("devnet"), "confirmed");
    const latestBlockhash = await connection.getLatestBlockhash();

    const transaction = new Transaction().add(swapInstruction);
    transaction.feePayer = voter;
    transaction.recentBlockhash = latestBlockhash.blockhash;

    const serializedTransaction = Buffer.from(
      await transaction.serialize({
        requireAllSignatures: false,
        verifySignatures: false,
      })
    ).toString("base64");

    const payload: ActionPostResponse = {
      type: "transaction",
      transaction: serializedTransaction,
      message: `Swapped ${amountSol} SOL for ${choice.toUpperCase()} shares via Spark pm-AMM!`,
    };

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: JSON_HEADERS,
    });
  } catch (err) {
    console.error("BlinkMarket POST error:", err);
    return new Response(
      JSON.stringify({ message: "Failed to build pm-AMM swap transaction." }),
      { status: 500, headers: JSON_HEADERS }
    );
  }
}
