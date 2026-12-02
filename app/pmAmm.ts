import { Connection, PublicKey, TransactionInstruction } from "@solana/web3.js";

// Spark pm-AMM program ID on devnet
export const PM_AMM_PROGRAM_ID = new PublicKey(
  "EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV"
);

/**
 * Generates the instruction for swapping outcome tokens (YES/NO) 
 * via the Spark pm-AMM liquidity pool.
 */
export async function createPmAmmSwapInstruction(
  userPublicKey: PublicKey,
  marketId: PublicKey,
  isYesOutcome: boolean,
  amountIn: number
): Promise<TransactionInstruction> {
  const buffer = Buffer.alloc(33);
  buffer.writeUInt8(isYesOutcome ? 1 : 0, 0);
  buffer.writeBigUInt64LE(BigInt(amountIn), 1);

  const instruction = new TransactionInstruction({
    keys: [
      { pubkey: userPublicKey, isSigner: true, isWritable: true },
      { pubkey: marketId, isSigner: false, isWritable: true },
    ],
    programId: PM_AMM_PROGRAM_ID,
    data: buffer,
  });

  return instruction;
}
