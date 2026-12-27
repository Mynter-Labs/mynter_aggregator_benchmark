# Mynter vs. aggregators: Ethereum mainnet benchmark results and analysis

**Run date:** December 27, 2026, 09:24:11 UTC (initial block `26720751`).
**Scope:** Native ETH/USDC, chain ID `1`, one round and 24 cases. Data came
from the deployed hook and the KyberSwap, Uniswap, 0x, and 1inch APIs. No
transactions were submitted and no orders were signed.

[Versión en español](ANALISIS_RESULTADOS.md)

## 1. Executive summary

Mynter shows evidence of value as a **specialized, composable liquidity
source**, not as a universal replacement for aggregators. In this run it
completed all 24 cases, obtained comparable quotes from all four services, and
showed concrete advantages, but **no service was uniformly better**.

- **KyberSwap** returned 12/12 exact-input cases without a key and won gross
  in 11/12. Mynter won net in 3/6 small and 1/6 medium/large cases at 1 gwei;
  it won 4/6 medium/large cases at 10 gwei, but route gas can explain part of
  that reversal. The endpoint is **public and rate-limited**; the optional key
  enables the gateway. Not requiring a Mynter key is not an exclusive advantage.
- **Uniswap Classic** returned 24/24. It was better in all 12 small cases at
  1 gwei; Mynter won only 2/12 medium/large cases at 1 gwei and 1/12 at 10 gwei.
  The advantage depends on size, direction, and mode; there is no overall win.
- **0x** returned 24/24. Mynter won 9/12 small and 11/12 medium/large cases
  at 1 gwei. However, 0x reports a **transaction
  gas limit**, not executed gas; some of Mynter's net advantage depends on
  that limit. This is not proof of actual gas savings.
- **1inch Classic** returned 12/12 exact-input cases. Mynter won all six
  medium/large cases at all three gas prices; among the six small cases it
  won four at 1 gwei and three at 10 gwei. The API returned a **0.30%** fee and
  its gas is a routing estimate; its calldata was not executed.
- **Mynter retains an architectural advantage:** public access through a
  Uniswap v4 `PoolKey`, without registration or a Mynter-owned routing API.
  Integrators can use it inside existing contracts, vaults, or routers. Its
  disadvantages are reliance on configured profiles and pools, variable gas,
  and the need for integrators to enforce price limits.

It cannot be concluded that Mynter is always cheaper, faster, or best for any
size. This run is a single-round sample with a fork per case and no external
transactions executed. It also does not prove that the aggregators already
include Mynter's pool as a liquidity source.

## 2. Methodology and scope

| Element | Configuration |
|---|---|
| Pair and network | Native ETH / Ethereum USDC, chain ID `1`; USDC `0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48`. |
| Mynter | Hook `0x52bf1A8075581C2E40854D3ECe7181e1Fb41258B`, pool fee `0`, tick spacing `1`; the deployed contract was executed on a fork with simulated funds. |
| Matrix | ETH→USDC and USDC→ETH, each in exact-input and exact-output mode. Amounts: `0.01 / 0.1 / 1 / 5 / 10 / 100 ETH` and `10 / 100 / 1,000 / 10,000 / 100,000 / 1,000,000 USDC`. |
| Blocks | `26720751`–`26720763`; the run used 10 distinct blocks, one per case when needed. External calls are parallel and transient failures are retried once. A difference greater than three blocks invalidates the comparison. |
| Reference price | Standard Uniswap v4 ETH/USDC pool, fee `500`, tick spacing `10`; initial price `1,598.144258 USDC/ETH`. It is a reference for converting ETH/gas, not a fifth competitor. |
| Gas scenarios | `0.2`, `1`, and `10` gwei; initial base fee `47,445,240 wei` (~`0.04744524 gwei`). The scenarios do not predict the inclusion price. |
| Net value and sign | Exact input: output minus gas. Exact output: minus `(input + gas)`. All values are expressed in micro-USDC; positive favors Mynter. |
| Mynter gas | Fork execution gas for the router/settlement, plus estimated intrinsic gas (`21,000 + calldata`). `estimateTarget` is recorded separately and is not added to the net value. |
| External gas | Kyber: route estimate or an estimate requested when building; Uniswap: routing estimate; 0x: transaction gas limit; 1inch: quote estimate. **These are not homogeneous measurements of executed gas.** |
| Exclusions | Approvals, signatures, MEV, actual inclusion, confirmation latency, and aggregator transactions are not included. UniswapX, 1inch Fusion/intent, and cross-chain products are not compared. |

Small cases are the first three amounts in each mode; medium/large cases are
the last three. `stale`, `unsupported`, `error`, and missing gas results are
not counted as ties or filled with zero. Aggregates count valid cases per
service, not real trades or statistically independent repetitions.

For 0x exact output, `estimatedNetSellAmount` is used as the expected input;
`maxSellAmount` is a ceiling and is not confused with expected cost. The API
reported a volume fee; it is not subtracted again from the output it already
reports.

## 3. Coverage and sample quality

| Service | Valid | Not comparable | Observation |
|---|---:|---|---|
| Mynter | 24/24 | 0 | Completed all fork modes and amounts. |
| KyberSwap | 12/12 exact input | 12 unsupported exact output | Public endpoint without a key. Eight of 12 valid cases used route gas/output because the build could not simulate due to reference-wallet funds/allowance. No timeout or stale result. |
| Uniswap Classic | 24/24 | 0 | Both modes; 12 warned that a Permit2 signature might be required. The `401` and stale results observed in earlier runs were corrected. |
| 0x | 24/24 | 0 | Firm quotes for both modes. Twelve warned about taker balance and twelve about allowance; the public reference wallet does not have simulated test funds. No stale results. |
| 1inch Classic | 12/12 exact input | 12 unsupported exact output | Quote v6.1 only; `/swap` was not requested and calldata was not executed. No stale results or network errors. |

The `USDC→ETH, exact input` cases for `100`, `1,000`, and `10,000 USDC`,
previously excluded for drift or timeout, were comparable in this run. The
maximum `100 ETH` and `1,000,000 USDC` cases were also recovered. All 24
Uniswap and 0x cases and all 12 Kyber and 1inch exact-input cases had no
availability errors. `unsupported` is an endpoint limitation, not a test failure.

## 4. Output and gas: concrete examples

The table shows **Mynter's net advantage in USDC at 1 gwei**. `—` means no
valid comparison, not a tie. Mynter amounts are shown in the token received
(exact input) or spent (exact output).

| Operation | Mynter | Mynter gas | Kyber | Uniswap | 0x | 1inch |
|---|---:|---:|---:|---:|---:|---:|
| Sell 0.01 ETH | 16.001331 USDC | 406,611 | −0.145033 | −0.441179 | −0.217924 | −0.299954 |
| Sell 1 ETH | 1,598.071846 USDC | 639,619 | −1.333547 | −1.454830 | +1.197014 | +2.813396 |
| Sell 5 ETH | 7,992.546988 USDC | 1,029,130 | −4.063729 | −1.697181 | +9.412148 | +18.845316 |
| Sell 10 ETH | 15,982.495244 USDC | 1,089,683 | −6.497797 | −3.159204 | +18.918579 | +36.358432 |
| Sell 100 ETH | 159,651.625603 USDC | 1,304,420 | −289.908940 | +9.880590 | +98.702753 | +154.588326 |
| Sell 100,000 USDC | 62.42232883 ETH | 1,268,979 | −29.765344 | −13.725613 | +135.156051 | +251.225047 |
| Sell 1,000,000 USDC | 622.83538302 ETH | 1,971,302 | −2,324.871949 | −318.044245 | +442.238781 | +75.018338 |
| Buy exactly 1 ETH | 1,601.461151 USDC | 425,938 | — | −0.199940 | +5.004700 | — |
| Buy exactly 100,000 USDC | 62.61112068 ETH | 1,208,701 | — | +3.737766 | +85.691446 | — |
| Buy exactly 1,000,000 USDC | 628.84307665 ETH | 1,810,738 | — | −60.793936 | −419.563565 | — |

Notable contrasts:

- Selling **1 ETH**: Mynter had better gross output than 0x by `0.991066 USDC`
  and than 1inch by `3.090446 USDC`; it lost to Kyber by `1.921285 USDC` and
  to Uniswap by `1.258803 USDC`. At 1 gwei the net difference remains negative
  against Kyber and Uniswap.
- Selling **100 ETH**: Mynter lost gross to Kyber (`299.351785 USDC`), but won
  against Uniswap (`10.536858 USDC`), 0x (`94.764326 USDC`), and 1inch
  (`151.812747 USDC`). Gas does not change those signs at 1 gwei.
- Selling **1,000,000 USDC**: Mynter lost gross by `2,334.046945 USDC` to
  Kyber and `316.683543 USDC` to Uniswap. It won gross by `428.856929 USDC`
  against 0x and `69.582239 USDC` against 1inch.
- Buying exactly **1,000,000 USDC**: Mynter spent `628.84307665 ETH` versus
  `628.80563021 ETH` from Uniswap and `628.57329467 ETH` from 0x. It lost
  gross to 0x by `431.450947 USDC`. This exception prevents extrapolating the
  pattern seen at intermediate sizes.

### Gas: what it means and what it does not

Where a valid quote exists, the difference between reported and executed gas
is a central limitation. Examples when selling 100 ETH:

| Service | Reported gas | Type |
|---|---:|---|
| Mynter | 1,304,420 | Fork execution + estimated intrinsic gas |
| KyberSwap | 7,208,937 | Route/provider estimate; build failed due to funds |
| Uniswap Classic | 894,062 | Routing estimate |
| 0x | 3,767,079 | Transaction limit |
| 1inch Classic | 3,039,962 | Quote estimate |

0x gas can exceed expected gas because it includes fallback routes; Kyber gas
can come from the route if its build could not simulate. In both cases, high
external gas can artificially improve Mynter's net advantage at higher gas
prices. **Gross output** evidence must be read separately. The medians of
Mynter's additional gas per service must not be advertised as demonstrated gas
savings.

## 5. Results by size and gas scenario

These figures are **Mynter wins/losses** among valid comparisons; there were
no ties in this run. Small sizes are the first three amounts; medium/large
are the last three. They are not probabilities of winning in production.

| Service | Small: 0.2 gwei | Small: 1 gwei | Small: 10 gwei | Medium/large: 0.2 gwei | Medium/large: 1 gwei | Medium/large: 10 gwei |
|---|---:|---:|---:|---:|---:|---:|
| KyberSwap | 3/3 | 3/3 | 4/2 | 0/6 | 1/5 | 4/2 |
| Uniswap Classic | 0/12 | 0/12 | 2/10 | 2/10 | 2/10 | 1/11 |
| 0x | 9/3 | 9/3 | 9/3 | 11/1 | 11/1 | 11/1 |
| 1inch Classic | 4/2 | 4/2 | 3/3 | 6/0 | 6/0 | 6/0 |

Before gas, Mynter won **1/12** against Kyber, **5/24** against Uniswap,
**23/24** against 0x, and **12/12** against 1inch, counting only valid cases.
Against 0x, the gross win in 23 cases is stronger evidence than net advantage
alone; it does not remove gas, fee, or sampling limitations. Against 1inch,
the sample contains only 12 exact-input cases and the observed `0.30%` fee
contributes to the difference.

## 6. Mynter's advantages and disadvantages against each service

| Service | Mynter advantage | Mynter disadvantage or limitation |
|---|---|---|
| **KyberSwap** | Direct onchain integration without a Mynter-owned API or backend; an aggregator can incorporate the pool as another source. | Kyber won gross in 11/12 comparable cases; it has a public, rate-limited API, RFQ, and `0%` platform fee for same-chain swaps. Mynter not requiring its own key is not an exclusive advantage. |
| **Uniswap Classic** | Can combine v3/v4 routes and a USDT bridge from its v4 pool; it delivered better gross output in 5/24 comparisons. | Uniswap won 19/24 cases and all 12 small cases at 1 gwei. It offers v2/v3/v4, tooling, and an API; we did not demonstrate that its routing automatically includes Mynter. |
| **0x** | Won gross in 23/24 cases in this sample; direct contract access and a low profile fee. | 0x offers firm quotes, both modes, aggregated sources, and its Standard plan publishes `0.15%` EVM fees; the gas it returns is a transaction limit. Its features and coverage are not replicated by the hook. |
| **1inch Classic** | Won gross in 12/12 valid comparisons; composable integration without a Mynter API or a quote/integration charge. | Only exact input and 12 cases were measured. 1inch offers routes, infrastructure, and additional products such as Fusion, which were not compared. The observed `0.30%` fee contributes to the difference; not everything should be attributed to routing. |

Mynter's current profile declares `FEE_SHIFT = 14` (approximately `0.0061%`
of the unspecified token); routing donates it to the hook pool. This does not
mean “zero commission per swap.” No fee was observed in Uniswap's response in
this run; that does not prove it is always zero. 0x reported a `0.15%` volume
fee in the observed data; 1inch reported `0.30%` of the source in all 12
valid cases and `dstAmount` already deducts it. Kyber publishes `0%` platform
fee for same-chain swaps but can capture positive slippage/dust. Integrator
fees are distinct from provider fees and must not be added twice.

## 7. Next steps

1. **Repeat across multiple windows** and at variable real gas prices; run at
   least three rounds per window, with a nearby anchor block and drift control.
   This run contains only one round; it recovered the intermediate USDC→ETH
   exact-input sizes but remains a point-in-time sample.
2. **Measure executed competitor gas** where possible: simulate calldata on a
   fork with balances/allowances and overrides for private liquidity sources,
   or use authorized transaction receipts when appropriate. Separate quoted
   gas, gas limit, and actual gas. Do not present 0x gas as savings if it is
   only a limit.
3. **Monitor Uniswap availability:** an earlier run returned `401` and this
   one returned 24 valid quotes; log status and latency without exposing
   keys. Use your own public EOA if simulations need balances/allowances;
   no private key is needed.
4. **Publish an SDK and clear terms:** `PoolKey`, ABIs, addresses, examples
   for vaults and aggregators, fee policy, and a distinction between public
   interaction with the deployed contract and the repository license.
   `estimateTarget` is not a hard limit; document minimum output and maximum
   input.
5. **Position by evidence:** offer Mynter as an additional source for
   integrators, not as “best for every swap.” Prioritize ETH/USDC and keep
   measuring price and gas before expanding to other pairs.

## 8. Reproducibility and sources

- [JSON for the run used](results/analisis-live.json) and
  [complete automated report](results/analisis-live.md).
- [Historical Mynter baseline, block 26685271](results/historical-mynter-26685271.md):
  24/24; it contains no aggregator quotes and must not be mixed with the
  current run.
- [Previous comparison against a standard pool](../AtlasRouterHook/COMPARATIVA_MAINNET_ETH_USDC.md):
  different evidence; it does not prove superiority against aggregators.
- [Hook profile](../AtlasRouterHook/src/contracts/config/profiles/Mainnet/ethusdc.sol),
  [fee calculation](../AtlasRouterHook/src/contracts/routing/SwapRoutes.sol),
  and [donation/settlement](../AtlasRouterHook/src/contracts/routing/Settlement.sol).
- Documentation: [KyberSwap](https://docs.kyberswap.com/developer-guide/aggregator-api),
  [Uniswap quote](https://developers.uniswap.org/docs/api-reference/aggregator_quote),
  [0x](https://docs.0x.org/docs/introduction/welcome), and
  [1inch](https://business.1inch.com/portal/getting-started).
- Fees: [KyberSwap](https://docs.kyberswap.com/getting-started/fee-schedule),
  [0x](https://0x.org/pricing), and
  [1inch](https://business.1inch.com/portal/documentation/faq/infrastructure-fee).

Verification from this session: `npm test` passed **15/15**; `npm run check`
connected to the Ethereum mainnet RPC; `npm run benchmark -- --rounds 1
--output results/analisis-live.json` completed all 24 Mynter cases and saved
external results with their statuses. To correct earlier `stale` results, each
case now has its own fork, different providers are called in parallel, and
transient failures are retried once. Unit tests do not replace validation of
services or executed gas.
