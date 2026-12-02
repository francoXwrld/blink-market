# ⚡ BlinkMarket

> **Decentralized Solana prediction markets embedded directly into your social feed.**

BlinkMarket brings outcome trading straight to where users hang out. Powered by **Solana Blinks (`@solana/actions`)** and **Spark's `$PREDICT` pm-AMM**, BlinkMarket allows anyone to swap YES/NO outcome tokens natively inside social posts or wallet interfaces.

---

## 💡 Why Spark's pm-AMM?

- **Outcome Token Efficiency:** Unlike standard constant-product ($x \cdot y = k$) AMMs which treat pairs as unbounded assets, Spark's pm-AMM is specifically engineered for bounded probability markets ($0 to $1).
- **Guaranteed Liquidity:** Avoids order-book illiquidity in niche prediction topics while eliminating costly off-chain calculation loops required by LMSR models.
- **Direct Protocol Integration:** Interacts directly with on-chain program contract `EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV` for non-custodial swaps.

---

## 🌟 Key Features

- **Native Social Trading:** Trade prediction outcomes inline on X/Twitter or any platform supporting Solana Blinks.
- **Sub-Second Finality:** Lightning-fast order execution using Solana's high-throughput architecture.
- **Zero-Redirect UX:** Complete wallet authorization and trade execution without leaving your current tab.

---

## 🏗️ Technical Architecture

```text
User Social Feed (Blink) ──> Action API (/api/actions/trade) ──> Spark pm-AMM Contract ──> Solana Network
