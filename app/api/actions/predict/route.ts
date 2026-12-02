import {
  ActionGetResponse,
  ActionPostRequest,
  ActionPostResponse,
  ACTIONS_CORS_HEADERS,
} from "@solana/actions";
import {
  clusterApiUrl,
  Connection,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import { NextResponse } from "next/server";

export async function GET() {
  const payload: ActionGetResponse = {
    type: "action",
    icon: "https://solana.com/favicon.ico",
    title: "BlinkMarket - Will SOL hit $300 in 2026?",
    description: "Predict the outcome on-chain using Solana blinks.",
    label: "Vote Yes",
    links: {
      actions: [
        {
          type: "transaction",
          label: "Vote Yes (0.1 SOL)",
          href: "/api/actions/predict?choice=yes",
        },
        {
          type: "transaction",
          label: "Vote No (0.1 SOL)",
          href: "/api/actions/predict?choice=no",
        },
      ],
    },
  };

  return NextResponse.json(payload, {
    headers: ACTIONS_CORS_HEADERS,
  });
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: ACTIONS_CORS_HEADERS,
  });
}

export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    const choice = url.searchParams.get("choice");

    if (choice !== "yes" && choice !== "no") {
      return NextResponse.json(
        { message: "Invalid choice" },
        {
          status: 400,
          headers: ACTIONS_CORS_HEADERS,
        }
      );
    }

    const body: ActionPostRequest = await request.json();
    const voter = new PublicKey(body.account);
    const treasury = new PublicKey(
      "EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV"
    );

    const connection = new Connection(clusterApiUrl("devnet"));
    const latestBlockhash = await connection.getLatestBlockhash();

    const transaction = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: voter,
        toPubkey: treasury,
        lamports: Math.round(0.1 * LAMPORTS_PER_SOL),
      })
    );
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
      message: `Submitted ${choice.toUpperCase()} vote (0.1 SOL) on BlinkMarket`,
    };

    return NextResponse.json(payload, {
      headers: ACTIONS_CORS_HEADERS,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { message: "An unknown error occurred" },
      {
        status: 500,
        headers: ACTIONS_CORS_HEADERS,
      }
    );
  }
}
