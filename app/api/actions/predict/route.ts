
import type {
  ActionGetResponse,
  ActionPostRequest,
  ActionPostResponse,
} from "@solana/actions";

import {
  Connection,
  PublicKey,
  Transaction,
  clusterApiUrl,
} from "@solana/web3.js";

import {
  MARKET_ADDRESS,
  createPmAmmSwapInstructions,
} from "./pmAmm";

import {
  minOutput,
  quoteSwap,
} from "../../../../lib/pm-amm-market-helpers";

import type { SwapDirection } from "@pm-amm/sdk";

type BlinkActionPostRequest = ActionPostRequest & {
  data?: Record<string, string | string[]>;
};

export const ACTIONS_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Content-Encoding, Accept-Encoding, x-action-version, x-blockchain-ids",
  "Access-Control-Expose-Headers":
    "x-action-version, x-blockchain-ids",
  "x-action-version": "2.4.0",
  "x-blockchain-ids":
    "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG",
};

const JSON_HEADERS = {
  ...ACTIONS_CORS_HEADERS,
  "Content-Type": "application/json",
};

const MARKET_TITLE = "Will SOL hit $300 before Q4 ends?";

const connection = new Connection(
  clusterApiUrl("devnet"),
  "confirmed"
);

function jsonResponse(
  body: unknown,
  status = 200
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: JSON_HEADERS,
  });
}

function parseUsdcAmount(value: string): number {
  if (!/^(?:0|[1-9]\d*)(?:\.\d{1,6})?$/.test(value)) {
    throw new Error(
      "Enter a valid mUSDC amount with up to six decimal places."
    );
  }

  const amount = Number(value);

  if (!Number.isFinite(amount) || amount <= 0 || amount > 100) {
    throw new Error(
      "Trade amount must be greater than zero and no more than 100 mUSDC."
    );
  }

  const microUnits = Math.round(amount * 1_000_000);

  if (!Number.isSafeInteger(microUnits) || microUnits <= 0) {
    throw new Error("Invalid mUSDC amount.");
  }

  return microUnits;
}

function isTemplateValue(value: string | null): boolean {
  return !!value && /^\{[^{}]+\}$/.test(value);
}

function getDataValue(
  value: string | string[] | undefined
): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[0];
  return undefined;
}

export async function GET() {
  const payload: ActionGetResponse = {
    type: "action",
    icon: "https://blink-market-solana.netlify.app/blinkmarket-icon.svg",
    title: `BlinkMarket - ${MARKET_TITLE}`,
    description:
      "Trade YES and NO prediction shares using PREDICT pm-AMM on Solana Devnet. Transactions include live quotes and slippage protection.",
    label: "Trade mUSDC",
    links: {
      actions: [
        {
          type: "transaction",
          label: "Buy YES (1 mUSDC)",
          href: "/api/actions/predict?choice=yes&amount=1",
        },
        {
          type: "transaction",
          label: "Buy NO (1 mUSDC)",
          href: "/api/actions/predict?choice=no&amount=1",
        },
        {
          type: "transaction",
          label: "Custom Trade",
          href: "/api/actions/predict?choice={choice}&amount={amount}",
          parameters: [
            {
              name: "choice",
              label: "Choose YES or NO",
              type: "select",
              required: true,
              options: [
                { label: "YES", value: "yes" },
                { label: "NO", value: "no" },
              ],
            },
            {
              name: "amount",
              label: "Amount in mUSDC (up to 100)",
              type: "number",
              min: 0.000001,
              max: 100,
              required: true,
            },
          ],
        },
      ],
    },
  };

  return jsonResponse(payload);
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

    const body = (await request.json()) as BlinkActionPostRequest;

    const urlChoice = url.searchParams.get("choice");
    const urlAmount = url.searchParams.get("amount");

    const bodyChoice = getDataValue(body.data?.choice);
    const bodyAmount = getDataValue(body.data?.amount);

    const rawChoice = isTemplateValue(urlChoice)
      ? bodyChoice
      : urlChoice || bodyChoice;

    const rawAmount = isTemplateValue(urlAmount)
      ? bodyAmount
      : urlAmount || bodyAmount;

    const choice = rawChoice?.trim().toLowerCase();

    if (choice !== "yes" && choice !== "no") {
      return jsonResponse(
        {
          message:
            "Invalid choice. Choose yes or no using the Custom Trade outcome selector.",
        },
        400
      );
    }

    const amountParam = rawAmount?.trim() || "1";
    const amountIn = parseUsdcAmount(amountParam);

    if (!body.account) {
      return jsonResponse(
        { message: "Wallet account is required." },
        400
      );
    }

    let user: PublicKey;

    try {
      user = new PublicKey(body.account);
    } catch {
      return jsonResponse(
        { message: "Invalid Solana wallet address." },
        400
      );
    }

    const marketAccount = await (async () => {
      const { PmAmmClient } = await import("@pm-amm/sdk");

      const readOnlyClient = PmAmmClient.readOnly(
        connection,
        new PublicKey(
          "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y"
        ),
        new PublicKey(
          "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ"
        )
      );

      return readOnlyClient.fetchMarket(MARKET_ADDRESS);
    })();

    if (!marketAccount) {
      return jsonResponse(
        { message: "The PREDICT market could not be found." },
        404
      );
    }

    if (marketAccount.resolved) {
      return jsonResponse(
        {
          message:
            "This prediction market has already been resolved.",
        },
        400
      );
    }

    const direction: SwapDirection =
      choice === "yes" ? "usdcToYes" : "usdcToNo";

    const quote = quoteSwap(
      marketAccount,
      direction,
      amountIn
    );

    if (
      !quote ||
      !Number.isSafeInteger(quote.out) ||
      quote.out <= 0
    ) {
      return jsonResponse(
        { message: "Unable to calculate a valid market quote." },
        400
      );
    }

    const minimumOutput = minOutput(quote, 100);

    const instructions = await createPmAmmSwapInstructions(
      user,
      MARKET_ADDRESS,
      direction,
      amountIn,
      minimumOutput
    );

    const latestBlockhash = await connection.getLatestBlockhash(
      "confirmed"
    );

    const transaction = new Transaction();

    transaction.add(...instructions);
    transaction.feePayer = user;
    transaction.recentBlockhash = latestBlockhash.blockhash;

    const serializedTransaction = Buffer.from(
      transaction.serialize({
        requireAllSignatures: false,
        verifySignatures: false,
      })
    ).toString("base64");

    const outputShares = quote.out / 1_000_000;
    const minimumShares = minimumOutput / 1_000_000;
    const amountUsdc = amountIn / 1_000_000;

    const payload: ActionPostResponse = {
      type: "transaction",
      transaction: serializedTransaction,
      message:
        `Buy ${choice.toUpperCase()} with ${amountUsdc} mUSDC. ` +
        `Estimated output: ${outputShares.toFixed(6)} shares. ` +
        `Minimum output with 1% slippage protection: ${minimumShares.toFixed(6)} shares.`,
    };

    return jsonResponse(payload);
  } catch (error) {
    console.error("BlinkMarket Action POST error:", error);

    const message =
      error instanceof Error
        ? error.message
        : "An unexpected error occurred.";

    return jsonResponse(
      {
        message:
          `Unable to build the PREDICT swap transaction: ${message}`,
      },
      500
    );
  }
}
