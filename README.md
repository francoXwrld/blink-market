⚡ BlinkMarket

A Solana prediction-market trading experience powered by Spark's PREDICT pm-AMM and Solana Actions.

BlinkMarket lets users trade YES and NO outcome shares in a prediction market using a wallet-connected web interface or a Solana Actions-compatible Blink client.

The project integrates directly with Spark's PREDICT pm-AMM SDK to fetch market state, calculate swap quotes, construct on-chain swap instructions, and prepare wallet-signable transactions.

«Network: Solana Devnet
Status: Working prototype with tested swaps and a deployed Blink Action API
Live app: https://blink-market-solana.netlify.app/
Repository: https://github.com/francoXwrld/blink-market»

---

Why BlinkMarket?

Prediction markets need more than a way to display probabilities. Users need a straightforward way to acquire and trade outcome shares.

BlinkMarket focuses on making that interaction accessible through two interfaces:

- A wallet-connected web application for trading YES and NO shares.
- A Solana Actions endpoint that exposes prediction-market trades to compatible Blink clients.

Spark's PREDICT pm-AMM is central to the product: it provides the market and on-chain swap functionality that BlinkMarket uses rather than relying on a simulated trading engine.

Features

Web trading interface

- Connect a Phantom wallet.
- Load the configured PREDICT market.
- View wallet balances for collateral, YES shares and NO shares.
- Buy YES and buy NO shares.
- Sell YES and sell NO shares.
- Calculate market-aware quotes before trading.
- Apply minimum-output protection to swap transactions.
- Review and approve transactions in the connected wallet.
- Receive transaction-submission and confirmation feedback.

Solana Actions integration

BlinkMarket exposes a Solana Actions API at:

"/api/actions/predict"

The endpoint provides:

- Buy YES with a predefined amount.
- Buy NO with a predefined amount.
- Custom YES or NO purchase amounts.
- Market-state validation.
- Wallet-address validation.
- Quote calculation and minimum-output protection.
- Wallet-signable Solana transactions.

The Actions manifest is available at:

"/actions.json"

The current Blink endpoint supports buying YES and NO. The web interface supports all four swap directions, including selling outcome shares.

Spark PREDICT pm-AMM integration

BlinkMarket uses the official "@pm-amm/sdk" package.

The integration is not limited to reading market prices. It constructs actual pm-AMM swap instructions through the SDK:

"client.ix.swap(...)"

The application uses the SDK to fetch market accounts and build transactions for the configured market.

Market-aware quote calculations

The project includes a market helper module that accounts for the pm-AMM's time-dependent liquidity accrual when calculating swap output.

It handles:

- Effective liquidity and reserve rescaling.
- The pm-AMM curve calculations.
- The 2% fee on the USDC leg.
- Quotes for all six swap directions supported by the helper.
- Minimum-output calculations for slippage protection.

The Blink endpoint applies a 1% minimum-output tolerance when constructing its purchase transactions.

Transaction construction

Before building a swap, the application checks for the user's required associated token accounts and includes account-creation instructions when necessary.

The SDK constructs the actual swap instruction. The connected wallet signs the transaction; BlinkMarket does not take custody of user funds or hold users' private keys.

Technical architecture

                 WEB APPLICATION
                       |
                 Phantom Wallet
                       |
              Market State + Quotes
                       |
                 PREDICT SDK
                       |
               pm-AMM Swap Instruction
                       |
                  Solana Devnet


                BLINK INTEGRATION
                       |
                /actions.json
                       |
              /api/actions/predict
                       |
             Validate Wallet + Inputs
                       |
                Fetch Market State
                       |
                Calculate Quote
                       |
              Build pm-AMM Transaction
                       |
              Compatible Blink Client
                       |
                 Wallet Approval
                       |
                  Solana Devnet

Deployed market

Item| Address
Network| Solana Devnet
pm-AMM program| "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y"
Market| "HkVNA627L4HFRJMsHhZGfVJWVTtuGQNvgBtQWNnSdVoC"
Collateral mint| "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ"
YES mint| "9d8sZfhSFqvM1qR6Es55Hqbe73QcF78CcFuvspGW9brU"
NO mint| "9NvkNCV7TfwGHkHokLniyN7o1temS3hvQRVqxVJUm2u"

All addresses above refer to the project's current Devnet configuration.

Devnet transaction evidence

The following transactions were confirmed during end-to-end testing of the web trading interface:

Test| Transaction
Buy YES| "View on Solana Explorer" (https://explorer.solana.com/tx/3wvZQeX9qKVJ6MsLKtPv1TSHewusnwV2zvPa3csRQZyLbneGNBLKZTzF2qMenr1goTEsTZ4ifzBAMiB5YbZSGJ8i?cluster=devnet)
Buy NO| "View on Solana Explorer" (https://explorer.solana.com/tx/3Zp4tHGtMqxv3CriHB7Qa3nRqPErM9pWdLFuiWuiZXsp4RvrXxCmGZDFRr2qyqgQfcRj2KXS61qefvW3CHoCEJMh?cluster=devnet)
Sell YES| "View on Solana Explorer" (https://explorer.solana.com/tx/tDVK8mtAXhRebaXpsUTqT6oGG2QKwMYU7QH9dQbepiyBzQZ8dYP5w5i38baZ7bjxHMah2aU396URQGLRZe4TeR4?cluster=devnet)
Sell NO| "View on Solana Explorer" (https://explorer.solana.com/tx/5XN1ZWrv2nHFUxFzCHhhfGTdaorosdEsWjysobSdn44pSVFQkWBag25MiYN4efaMwVBjiWvRm55egASR4P2kpitK?cluster=devnet)

These are Devnet test transactions, not evidence of mainnet volume or independent user traction.

Run locally

Requirements

- Node.js 20.9 or later.
- npm.
- Phantom wallet browser extension.
- A Solana Devnet wallet with Devnet SOL and the required test collateral.

Installation

Clone the repository:

git clone https://github.com/francoXwrld/blink-market.git
cd blink-market

Install dependencies:

npm install

Start the development server:

npm run dev

Open:

"http://localhost:3000"

Connect Phantom using a Devnet wallet to interact with the configured market.

Available scripts

Command| Purpose
"npm run dev"| Start the development server
"npm run build"| Build the production application
"npm start"| Start the production server
"npm run lint"| Run ESLint

Project structure

blink-market/
├── app/
│   ├── api/
│   │   └── actions/
│   │       └── predict/
│   │           ├── route.ts
│   │           └── pmAmm.ts
│   ├── actions.json/
│   │   └── route.ts
│   └── page.tsx
├── lib/
│   └── pm-amm-market-helpers.ts
├── public/
├── package.json
└── README.md

Current scope and limitations

BlinkMarket is currently a Devnet prototype.

- It uses a configured PREDICT market rather than offering unrestricted market creation.
- The Blink Action endpoint currently constructs YES and NO purchase transactions; selling is available through the web interface.
- Compatible Blink clients are required to present and execute the Actions integration.
- Devnet tokens have no real monetary value.
- Mainnet deployment, independent-user traction and production-scale operation have not been established.

Vision

BlinkMarket aims to make prediction-market participation easier to access by bringing outcome trading closer to the places where people discover and discuss events.

By combining Spark's PREDICT pm-AMM with Solana Actions, the project explores how prediction-market trades can become accessible through both dedicated applications and compatible social interfaces.

Built on Solana. Powered by Spark's PREDICT pm-AMM.