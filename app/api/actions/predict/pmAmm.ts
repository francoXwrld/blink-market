import {
  createAssociatedTokenAccountInstruction,
  getAssociatedTokenAddress,
} from "@solana/spl-token";

import {
  ComputeBudgetProgram,
  Connection,
  PublicKey,
  TransactionInstruction,
  clusterApiUrl,
} from "@solana/web3.js";

import {
  CU,
  PmAmmClient,
  PROTOCOL_DAO,
  SwapDirection,
} from "@pm-amm/sdk";

export const PM_AMM_PROGRAM_ID = new PublicKey(
  "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y"
);

export const DEVNET_USDC_MINT = new PublicKey(
  "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ"
);

export const MARKET_ADDRESS = new PublicKey(
  "HkVNA627L4HFRJMsHhZGfVJWVTtuGQNvgBtQWNnSdVoC"
);

export const connection = new Connection(
  clusterApiUrl("devnet"),
  "confirmed"
);

const client = PmAmmClient.readOnly(
  connection,
  PM_AMM_PROGRAM_ID,
  DEVNET_USDC_MINT
);

async function ensureAtaInstruction(
  payer: PublicKey,
  owner: PublicKey,
  mint: PublicKey,
  allowOwnerOffCurve = false
): Promise<TransactionInstruction | null> {
  const ata = await getAssociatedTokenAddress(
    mint,
    owner,
    allowOwnerOffCurve
  );

  const accountInfo = await connection.getAccountInfo(ata);

  if (accountInfo) {
    return null;
  }

  return createAssociatedTokenAccountInstruction(
    payer,
    ata,
    owner,
    mint
  );
}

export async function createPmAmmSwapInstructions(
  user: PublicKey,
  market: PublicKey,
  direction: SwapDirection,
  amountIn: number,
  minOutput: number
): Promise<TransactionInstruction[]> {
  if (!Number.isSafeInteger(amountIn) || amountIn <= 0) {
    throw new Error("Invalid swap input amount.");
  }

  if (!Number.isSafeInteger(minOutput) || minOutput <= 0) {
    throw new Error("Invalid minimum swap output.");
  }

  if (!market.equals(MARKET_ADDRESS)) {
    throw new Error("Unsupported prediction market.");
  }

  const marketAccount = await client.fetchMarket(market);

  if (!marketAccount) {
    throw new Error("PREDICT market was not found on Devnet.");
  }

  if (!marketAccount.collateralMint.equals(DEVNET_USDC_MINT)) {
    throw new Error("Unexpected collateral mint for this market.");
  }

  const authority = marketAccount.authority;

  const preInstructions: TransactionInstruction[] = [];

  // Create the user's YES, NO and collateral token accounts if missing.
  for (const mint of [
    client.yesMint(market),
    client.noMint(market),
    marketAccount.collateralMint,
  ]) {
    const instruction = await ensureAtaInstruction(
      user,
      user,
      mint
    );

    if (instruction) {
      preInstructions.push(instruction);
    }
  }

  // Ensure the protocol DAO can receive its share of swap fees.
  const daoInstruction = await ensureAtaInstruction(
    user,
    PROTOCOL_DAO,
    marketAccount.collateralMint,
    true
  );

  if (daoInstruction) {
    preInstructions.push(daoInstruction);
  }

  // Ensure the market creator can receive its share of swap fees.
  if (!authority.equals(user)) {
    const creatorInstruction = await ensureAtaInstruction(
      user,
      authority,
      marketAccount.collateralMint,
      true
    );

    if (creatorInstruction) {
      preInstructions.push(creatorInstruction);
    }
  }

  // Build the actual swap using the official PREDICT SDK.
  const swapInstruction = await client.ix.swap({
    signer: user,
    market,
    direction,
    amountIn,
    minOutput,
    creatorAuthority: authority,
    collateralMint: marketAccount.collateralMint,
  });

  return [
    ComputeBudgetProgram.setComputeUnitLimit({
      units: CU.HEAVY,
    }),
    ...preInstructions,
    swapInstruction,
  ];
}