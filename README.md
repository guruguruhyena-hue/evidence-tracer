## Browser regression gate

Push builds run headless Chromium with fictional evidence, local snapshot reload, extracted ZIP integrity/restore and mocked (not live) SOL provider responses. Browser checks use test-only Playwright, not a runtime dependency. Existing forensic core tests also run before deployment.

## Universal review and local continuity

Opt-in one-case IndexedDB snapshot (unencrypted, same-origin accessible; avoid shared devices), verified extracted-folder restoration, archived previous checks rather than fresh claims, connected-record SVG with bounded layout, and dual-provider SOL signature pagination audit. History is bounded (200 signatures/page, 1–10 pages/provider); empty or equal results do not establish absence or completeness. All raw successful/error observations and stop reasons are retained in the case export. `npm run universal:review:test`.

## Universal expansion

Original PDF text-layer / UTF-8 text identifier extraction, document line-count comparison (not semantic diff), timeline search, connected-record network up to three expansions, explicit native SOL and XRP individual transaction rechecks with two fixed providers and raw response preservation. No full history, SPL tokens, image OCR, legal attribution or automatic cross-chain linking. PDF.js is vendored by CI. Previous extraction/comparison results are cleared on case mutations. Tests: `npm run universal:plus:test`.

## Evidence Tracer Universal (experimental, JA / EN)

[One-page workspace](./universal.html): blank case, file SHA-256 registration, manual timeline and strict standard CSV import, source-linked selected record and reported transfer diagram, structural warnings, explicit BTC/EVM API recheck, optional advanced forensic JSON, case JSON/CSV, browser print/PDF, evidence ZIP and extracted-folder verification. Interface and report headings switch JA/EN; original evidence stays unchanged. Case JSON restore resets checks and requires original file reattachment by hash; no persistent browser storage. PDFs/images/email contents are not automatically parsed. Live and audit limitations remain as below. `npm run universal:test`. No real case data bundled.

## Extended Forensic Audit (experimental)

Optional `sweepScopes`: id, chain, asset, depositAddress, aggregationAddress, start, end, optional openingBalance, closingBalance, observedFee (same asset only). Contiguous groups up to 8 each; overlapping candidates, max 500 per scope. Scope totals include all eligible imported incoming/outgoing; no automatic attribution. `loans`: id, chain, asset, principal, profit, start, end, wallets; `backingCandidates`: loanId, transferRow (1-based), kind, source. Candidate receipts are not proven profits. [Live recheck](./forensic-live.html) explicitly sends individual TxID/contract to fixed providers, saves raw response text/hash. BTC dual-provider vout; EVM top-level native or ERC20 receipt with historical decimals. No SOL/XRP live, internal traces, history completeness or protocol yield proof yet. Run `npm run forensic:extended:test`. All data examples fictional.

## Forensic Audit (experimental)

[Open local audit](./forensic-audit.html). Import the explicit JSON schema shown in [fictional example](./examples/forensic-audit.example.json). EVM chain keys use `evm:1` etc.; native assets use an explicit empty contract in both registry and transfer. Event index must identify a unique transfer within a transaction (log index / vout / instruction identifier normalized to an integer). Registry is user supplied and must be independently verified. ISO timestamps with offsets or JST `YYYY-MM-DD HH:mm:ss`; amounts must be decimal strings. Equal-amount later sweep candidates only, no partial/combined attribution. Merchant order groups are not bank verification. ZIP includes selected original bytes, report, input, SHA-256 manifest; verify the extracted directory locally. No live queries from this page. Not a complete forensic or legal determination. Run `npm run forensic:test` (Node 22+).

### Real-record reconciliation compatibility (November 2026)

The **[four-stream reconciliation page](./flow-reconcile.html)** also accepts an optional *pre-existing audit journal CSV* containing `kind`, `asset`, `raw_amount`, and `wallet_delta`. This is an alternative to uploading separate deposit/exchange/lending/withdrawal files. It maps eight documented journal kinds into the standardized flow types and preserves zero-quantity deposit records, exact scientific-notation amounts, linked swap pairs, and pending withdrawal fee *quotes*.

Optional merchant-conversion/return adjustment CSV supports only `merchant_out`, `merchant_refund`, `adjustment_in`, and `adjustment_out`; these are separately sourced accounting adjustments, **not independently verified on-chain transfers**. Without them, an apparent service balance may be incomplete. Never upload private case journals or merchant evidence to this **public** code repository; select files in your local browser.

## Beginner guide: PDF to chain evidence (Japanese)

**[Open the public, one-page illustrated user guide](./guide.html)** · [GitHub Pages guide](https://guruguruhyena-hue.github.io/evidence-tracer/guide.html)

User workflow: save original IZAKA-YA account-history PDFs → normalize PDF/CSV locally → calculate per-asset service ledger and independent JPY reference valuations → scan the user's **public** sending-wallet address → reconcile imported deposit records with TxID, network, asset, amount, destination and timestamp → export JSON/CSV/print evidence. The guide is mobile-responsive and has an A4-oriented print stylesheet. No wallet seed phrase, private key, or identifying case CSV belongs in the public repository.

**Reconciliation limitations:** The four-ledger [flow dashboard](./flow-reconcile.html) accepts deposit and lending text PDFs, but complex exchange two-leg records and pending withdrawal status require correctly normalized CSVs; exported HTML is not guaranteed to reproduce every site PDF layout. The wallet-scanning tools consult external public blockchain APIs and do not prove the operator's legal custody of funds. "Sent" on a service receipt is not an independent blockchain receipt, and calculated JPY is not established legal damages.

# Evidence Tracer

Open-source, local-first blockchain evidence generator. Each case is entered by the user. No default victim, wallet, or case profile is bundled.

> **MVP status:** v0.1.x is an experimental evidence-assistance tool. Independently verify exported transaction facts before police/legal use.

## Privacy invariants
- No app account or login
- No wallet connection
- No server-side application storage
- No analytics / telemetry
- Wallet trace caching and target-address storage use browser localStorage (user-controlled; not encrypted)
- Public addresses only
- API keys remain in page memory only
- Evidence exports are generated in the browser

External blockchain/RPC providers can observe queries made to them. For stronger privacy, use a user-controlled RPC where supported. The hosting CDN may receive ordinary page requests, but wallet values are not sent to Evidence Tracer infrastructure.

## MVP chains
- Bitcoin — Blockstream Esplora direct browser query
- EVM — Etherscan V2 API direct browser query (Ethereum, BNB, Polygon, Arbitrum, OP Mainnet, Base, Avalanche, Linea, Scroll, zkSync Era, HyperEVM, opBNB)
- Solana — JSON-RPC `getSignaturesForAddress` + `getTransaction`
- XRP Ledger — JSON-RPC `account_tx`

## Evidence model
The app separates blockchain facts from address attribution. `IZAKAYA_DEPOSIT` means a deposit address backed by the case-profile evidence. `RELATED_WALLET` is never presented as a customer deposit address.


## Historical JPY Valuation / 入金時点の円時価評価

Open the standalone [`valuation.html`](./valuation.html) page for an **open-source, local-first crypto-to-JPY historical valuation tool**. It accepts a user-supplied transaction CSV, fetches historical **Binance USDT-quoted daily candles** and **Frankfurter USD/JPY daily reference rates** from external public APIs, then computes an **estimated JPY reference price**, accepts independently sourced price CSV files, and exports a per-row valuation CSV with price provenance. **No personal transactions, recipient addresses, or case records are bundled with the public app.**

- **Large CSV support:** Web Worker-based chunked browser-side reading (512 KiB slices), up to 500 MiB per CSV and 1,000,000 rows (whichever limit is reached first); table view shows 100 rows at a time and CSV exports are constructed in batches. Actual performance is device-memory dependent; extremely large CSV files may still require splitting.
- **Per-asset summary table:** Above the deposit ledger, shows overall estimated JPY subtotal, asset count and names, coverage, excluded/unpriced counts, and per-asset included quantities, priced quantities, row counts and JPY subtotals. It uses decimal-string BigInt accumulation, with no cross-asset quantity sum. Downloadable `asset_valuation_summary.csv` uses the same definitions. Figures represent only selected rows and available reference rates, not legally established damages.
- Sample input: [`examples/valuation-transactions.example.csv`](./examples/valuation-transactions.example.csv) (fictional example only)
- Required input columns: `datetime_jst,asset,amount`; optional columns: `txid,address,category,notes,id`.
- Historical-price input columns: `date_utc,asset,price_jpy,source`.
- Data is processed in the browser, without uploading CSV files to this repository or a project backend. **External quote API calls disclose symbols and requested dates to the quote provider**, and website hosting may record ordinary access logs.
- Valuations multiply decimal strings with **BigInt**, round **each transaction** half-up to 0.01 JPY, then sum the rounded cents; no JavaScript binary floating-point multiplication is used. Imported quote precision is limited to that actually provided by the market API or price CSV.
- API-derived JPY values are **approximate USDT-market-to-JPY conversions**: Binance close for COIN/USDT × Frankfurter USD/JPY reference exchange rate, treating USDT as if 1 USDT = 1 USD. USDT-only uses USD/JPY under the same assumption. The spot USDT/USD exchange rate may diverge from 1, so this is **not** a verified crypto/JPY trade price or second-by-second deposit value. For holidays, the most recent prior reference FX date is recorded. Distinguish the quote method in official submissions.
- Prices are **UTC daily closes**, not the exact price at the deposit second. Missing/unsupported historical prices remain empty. Classifications such as refund, service credit, zero amount, or suspected duplicates must be reviewed manually.
- **A valuation is not evidence of acquisition cost, returned principal, or final legal damages.** Keep bank transaction records, exchange receipts, chain TxIDs, original CSV/PDF files, and quote-source evidence separately.
- The valuation page uses a restrictive Content Security Policy (same-origin Web Worker only) and displays CSV text using safe text-only DOM APIs. No CSV files are uploaded to an application server. API lookups are still subject to CORS/geographic blocks and provider rate limits. The legacy keyless CryptoCompare endpoint stopped working in 2026; do not rely on it. Manual quote CSV import remains supported.
- The tool is part of this repository and is distributed under the [MIT License](./LICENSE).

For GitHub Pages deployments using the repository root as the publishing source, the direct path is `/valuation.html`. If Pages is not enabled, users can download the repository and open the standalone HTML file locally.

## Shared IZAKA-YA historical rate database / 共通過去価格DB

The **primary** valuation action is now **共有価格DBと照合**. It reads public annual reference-rate snapshots from this website, rather than making repeated per-user requests to third-party crypto market APIs. The optional **外部APIから直接取得（予備）** button remains available when the shared cache is incomplete.

- **Only eight assets** receive automated historical reference quotes: `BTC`, `ETH`, `SOL`, `XRP`, `USDC`, `USDT`, `SHIB`, `OP`. Independent-token symbols `AKC` and `IZKY` are **unpriced pending documented evidence**.
- Coverage begins **2025-01-01 UTC** and runs to the most recent completed UTC day; no invented prices for out-of-range or missing dates.
- Static files: `prices/manifest.json`, `prices/<ASSET>/<YEAR>.json` and corresponding `.csv` documents. Cached prices have source URLs, source FX day, retrieval date and formula.
- Data producer: `scripts/build-shared-price-cache.py`. GitHub Actions refreshes daily at 03:27 UTC and on website deployment; this requires repository Actions, workflow-write permission and enabled GitHub Pages.
- **First-run condition:** The files are only usable after GitHub Actions **successfully collects and publishes the dataset**. Source being committed does **not** prove the cache is populated. If `prices/manifest.json` returns HTTP 404, inspect the [deployment workflow](https://github.com/guruguruhyena-hue/evidence-tracer/actions/workflows/publish-pages.yml).
- Cached rates are **estimated**: public Binance close in USDT × Frankfurter USD/JPY reference; USDT/USD parity is an explicit assumption. They are not confirmed JPY purchase prices or proof of damages. Evidence exports preserve this distinction.
- Privacy: the shared static database contains no victim transaction history or wallet addresses. Reading asset/year cache files does not upload the user's CSV; ordinary access logs and API activity from the optional direct-fallback action still apply.

Price provenance, refresh rules, third-party usage terms and the precise dataset layout are documented in [`prices/README.md`](./prices/README.md). These market prices are third-party information; this repository's MIT license applies to its code, not automatically to underlying market data.

## IZAKA-YA history PDF / CSV converter (local browser)
Open [`history-import.html`](./history-import.html) to import a **user-supplied IZAKA-YA account-history PDF or CSV**. The converter uses the already-bundled PDF.js text extractor (not OCR), never uploads the original, calculates SHA-256 for the source file, and preserves its filename and source page when producing normalized rows.

- Recognizes textual records using *content*, not filename: deposit, sent withdrawal, lending start and end, and basic exchange statements. Unsupported layouts and image-only PDF scans need manual review.
- Supports two independent input files, editable comma-separated CSV **column order**, CSV/JSON downloads, an **import format for the JPY valuation page** (deposits only), and a preliminary per-asset deposit versus withdrawal-history comparison.
- **Important:** a PDF filename that says "withdrawal" can still contain *deposit* tab records; classify using the visible content. A "sent" label is only a provider assertion, **not independent wallet receipt verification**.
- Cross-page printed entries are reconstructed by concatenating page text and removing repeated print-only headers. On the source 6-page deposit and 9-page lending PDF layouts, the earlier page-wise parser skipped 2 and 5 entries respectively; tests now cover the page-break case. Still review the original count and each extracted record.
- Source documents are processed only in your browser. Cross-file duplicate SHA-256 is rejected to avoid double-counting, but different files may still contain overlapping events. The simple comparison deliberately does **not** claim final customer balances or legal damages: internal exchanges, accrued interest, network fees, refunds, and partial transfers must be reconciled separately.
- Pages fetched from the service website should first be saved/printed as local **PDF** files and loaded in the importer; direct URL scraping is not required, and browser cross-origin restrictions may prohibit it. Printed/scanned image PDFs require OCR elsewhere before import.

## Local use
No build step is required. Serve the repository as static files:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`. Running directly as `file://` may be blocked by browser module/fetch security rules.

## Privacy test

```bash
npm run privacy:test
```

## Documentation
- `docs/PRIVACY.md`
- `docs/THREAT-MODEL.md`
- `docs/FORENSIC-METHODOLOGY.md`
- `docs/EVIDENCE-FORMAT.md`
- `docs/POLICE-GUIDE-JA.md`

## Status / limitations
v0.1.x MVP. Before a v1.0 police-use release, chain parsers need fixture tests against known transactions, pagination/source hardening, exact decimal-safe token math, Solana SPL support, XRPL delivered-amount handling, and independent review.

## Police Evidence Pack (separate page)
Open `report.html` to prepare a generic police submission summary. This page ships without individual case data, stores nothing persistently, computes local SHA-256 of selected files and accepts an optional reconciliation JSON. It is an evidence-organizing tool, not a forensic certification. The user must preserve originals separately.

**Historical exposure:** Earlier public commits accidentally contained case-specific details. Removing files from the current Git tree does not remove public commit history, clones, archives or caches; consider restricting the old repository and moving the cleaned code to a new public repository with no inherited history.
