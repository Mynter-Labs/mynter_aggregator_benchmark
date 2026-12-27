import { ADDRESS, DEFAULT_WALLET, ETH, USDC, native, tokenFor } from './config.js';

export function required(value, label) {
  if (value === undefined || value === null || value === '' || !['string', 'number', 'object'].includes(typeof value)) {
    throw new Error(`Missing/invalid ${label}`);
  }
  return value;
}

function quantity(value, label) {
  if (!/^\d+$/.test(String(required(value, label)))) throw new Error(`Invalid ${label}: ${value}`);
  return String(value);
}

function address(value) {
  if (!ADDRESS.test(String(value))) throw new Error('Invalid benchmark wallet address');
  return value;
}

function headers(key, name, extra = {}) {
  if (!key) throw new Error(`Missing ${name}`);
  return { Accept: 'application/json', ...extra };
}

export async function request(url, options = {}, fetchImpl = fetch) {
  const start = performance.now();
  for (let attempt = 0; attempt < 2; ++attempt) {
    let response;
    try {
      response = await fetchImpl(url, { ...options, signal: AbortSignal.timeout(15000) });
    } catch (error) {
      if (attempt === 0 && (error.name === 'TimeoutError' || error.name === 'AbortError' || error.message === 'fetch failed' || error.cause?.code === 'ECONNRESET')) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        continue;
      }
      throw error;
    }
    if (attempt === 0 && [408, 429, 500, 502, 503, 504].includes(response.status)) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      continue;
    }
    const text = await response.text();
    let body;
    try { body = JSON.parse(text); } catch { throw new Error(`HTTP ${response.status}: invalid JSON (${text.slice(0, 180)})`); }
    if (!response.ok) {
      const message = body.message || body.detail || body.error || body.description || body.errorCode || text.slice(0, 180);
      const details = body.data?.details || body.details || body.errors;
      const extra = details ? ` (${JSON.stringify(details).slice(0, 400)})` : '';
      throw new Error(`HTTP ${response.status}: ${typeof message === 'string' ? message : JSON.stringify(message).slice(0, 180)}${extra}`);
    }
    return { body, latencyMs: Math.round(performance.now() - start), attempts: attempt + 1 };
  }
}

function get(url, params) {
  const target = new URL(url);
  for (const [key, value] of Object.entries(params)) if (value !== undefined) target.searchParams.set(key, value);
  return target;
}

function result({ input, output, gas, gasPrice, block, latencyMs, quoteType = 'quote', fee = null, minimum = null, maximum = null, warnings = [], providerId = null, gasScope = 'provider estimate (scope unspecified)' }) {
  if (gas !== null && gas !== undefined && String(gas) === '0') warnings = [...warnings, 'Provider returned zero gas; gas is unavailable.'];
  return {
    status: 'ok', input: quantity(input, 'input'), output: quantity(output, 'output'),
    gas: gas === null || gas === undefined || String(gas) === '0' ? null : quantity(gas, 'gas'),
    gasPrice: gasPrice === null || gasPrice === undefined ? null : quantity(gasPrice, 'gasPrice'),
    block: block === null || block === undefined ? null : quantity(block, 'block'), latencyMs,
    quoteType, fee, minimum, maximum, warnings, providerId, gasScope
  };
}

const failure = (status, message) => ({ status, message });

function tokenWarnings(actual, expected) {
  if (!actual || String(actual).toLowerCase() === expected.toLowerCase()) return [];
  if (native(actual) && native(expected)) return ['Provider reports WETH instead of native ETH; verify wrap/unwrap and its gas separately.'];
  return [`Unexpected token: ${actual}; expected ${expected}.`];
}

let kyberLastRequest = 0;

async function kyberRequest(url, options, env, fetchImpl) {
  if (!env.KYBERSWAP_API_KEY) {
    const delay = 1100;
    const wait = delay - (Date.now() - kyberLastRequest);
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    kyberLastRequest = Date.now();
  }
  return request(url, options, fetchImpl);
}

export async function quote(provider, c, env, fetchImpl = fetch) {
  const configuredWallet = address(env.BENCHMARK_WALLET || DEFAULT_WALLET);
  const placeholder = configuredWallet.toLowerCase() === '0x0000000000000000000000000000000000000001';
  const wallet = placeholder ? DEFAULT_WALLET : configuredWallet;
  const walletWarnings = placeholder ? ['Reserved benchmark wallet replaced with a public placeholder; set BENCHMARK_WALLET to your EOA for balance/allowance checks.'] : [];
  const sell = tokenFor(provider, c.zeroForOne ? 'ETH' : 'USDC');
  const buy = tokenFor(provider, c.zeroForOne ? 'USDC' : 'ETH');
  try {
    if (provider === 'kyber') {
      if (!c.exactIn) return failure('unsupported', 'Kyber v1 GET only supports exact input (amountIn); no exact-output API is assumed.');
      const h = { Accept: 'application/json', 'Content-Type': 'application/json', 'x-client-id': env.KYBERSWAP_CLIENT_ID || 'mynter-benchmark' };
      if (env.KYBERSWAP_API_KEY) h['X-Api-Key'] = env.KYBERSWAP_API_KEY;
      const base = env.KYBERSWAP_API_KEY ? 'https://api.kyberswap.com/swap/ethereum/api/v1' : 'https://aggregator-api.kyberswap.com/ethereum/api/v1';
      const route = await kyberRequest(get(`${base}/routes`, { tokenIn: sell, tokenOut: buy, amountIn: c.amount, gasInclude: 'true', origin: wallet }), { headers: h }, env, fetchImpl);
      const data = required(route.body.data, 'Kyber route data');
      const summary = required(data.routeSummary, 'Kyber routeSummary');
      const tokenWarning = [...tokenWarnings(summary.tokenIn, sell), ...tokenWarnings(summary.tokenOut, buy)];
      if (tokenWarning.some((warning) => warning.startsWith('Unexpected token'))) throw new Error(tokenWarning.join(' '));
      const gas = summary.gas;
      const routeOutput = quantity(summary.amountOut, 'Kyber amountOut');
      if (env.KYBER_BUILD === 'false') return result({ input: summary.amountIn, output: routeOutput, gas, gasPrice: summary.gasPrice, block: null, latencyMs: route.latencyMs, quoteType: 'route', gasScope: 'route gas estimate (not onchain simulation)', providerId: summary.routeID, warnings: tokenWarning });
      let build;
      try {
        build = await kyberRequest(`${base}/route/build`, { method: 'POST', headers: h, body: JSON.stringify({ routeSummary: summary, sender: wallet, recipient: wallet, origin: wallet, slippageTolerance: 50, enableGasEstimation: true }) }, env, fetchImpl);
      } catch (error) {
        if (!/estimate gas failed.*(?:OutOfFunds|TRANSFER_FROM_FAILED|insufficient funds|insufficient allowance)/i.test(error.message)) throw error;
        return result({ input: summary.amountIn, output: routeOutput, gas, gasPrice: summary.gasPrice, block: null, latencyMs: route.latencyMs, quoteType: 'route (build simulation unavailable)', gasScope: 'route gas estimate (not onchain simulation)', providerId: summary.routeID, warnings: [...walletWarnings, ...tokenWarning, `Kyber build simulation failed: ${error.message}. Route gas/output used; no transaction was sent.`] });
      }
      const encoded = required(build.body.data, 'Kyber build data');
      if (typeof encoded.data !== 'string' || !encoded.data.startsWith('0x')) throw new Error('Kyber build returned no calldata');
      const output = quantity(encoded.amountOut, 'Kyber build amountOut');
      return result({ input: encoded.amountIn, output, gas: encoded.gas ?? gas, gasPrice: summary.gasPrice, block: null, latencyMs: route.latencyMs + build.latencyMs, quoteType: 'encoded quote', gasScope: 'RPC estimation requested; otherwise provider gas', providerId: summary.routeID, warnings: [...tokenWarning, ...(routeOutput !== output ? ['Route and build outputs differ; build output is used.'] : [])] });
    }
    if (provider === 'uniswap') {
      const h = headers(env.UNISWAP_API_KEY, 'UNISWAP_API_KEY', { 'Content-Type': 'application/json', 'x-api-key': env.UNISWAP_API_KEY });
      const { body, latencyMs } = await request('https://trade-api.gateway.uniswap.org/v1/quote', {
        method: 'POST', headers: h, body: JSON.stringify({ tokenIn: sell, tokenOut: buy, tokenInChainId: 1, tokenOutChainId: 1, type: c.exactIn ? 'EXACT_INPUT' : 'EXACT_OUTPUT', amount: c.amount, swapper: wallet, slippageTolerance: 0.5, routingPreference: 'BEST_PRICE', protocols: ['V4', 'V3', 'V2'], hooksOptions: 'V4_HOOKS_INCLUSIVE' })
      }, fetchImpl);
      if (body.routing !== 'CLASSIC') return failure('unsupported', `Unexpected Uniswap routing: ${body.routing}; only CLASSIC is compared.`);
      const q = required(body.quote, 'Uniswap quote');
      const tokenWarning = [...tokenWarnings(q.input?.token, sell), ...tokenWarnings(q.output?.token, buy)];
      if (tokenWarning.some((warning) => warning.startsWith('Unexpected token'))) throw new Error(tokenWarning.join(' '));
      if (q.txFailureReasons?.length || q.txFailureReason) return failure('simulation_failed', String(q.txFailureReason || q.txFailureReasons.join(', ')));
      const input = BigInt(quantity(q.input?.amount, 'Uniswap input'));
      const output = BigInt(quantity(q.output?.amount, 'Uniswap output'));
      const fee = q.portionAmount ? BigInt(quantity(q.portionAmount, 'Uniswap fee')) : 0n;
      const token = q.output?.token?.toLowerCase();
      if (fee && token !== USDC.toLowerCase() && token !== ETH) throw new Error('Uniswap fee token cannot be compared to this pair');
      const netOutput = output - (c.exactIn && token === buy.toLowerCase() ? fee : 0n);
      const feeInput = !c.exactIn && fee && token === buy.toLowerCase() ? (input * fee + output - 1n) / output : 0n;
      const netInput = input + feeInput;
      if (netOutput < 0n) throw new Error('Uniswap fee exceeds output');
      return result({ input: netInput.toString(), output: netOutput.toString(), gas: q.gasUseEstimate, gasPrice: q.maxFeePerGas || q.gasPrice, block: q.blockNumber, latencyMs, quoteType: 'CLASSIC quote', fee: fee ? { amount: fee.toString(), token: q.output.token, kind: 'integrator', inputEquivalentEstimated: feeInput ? feeInput.toString() : null } : null, gasScope: 'routing gas-use estimate', providerId: body.requestId, warnings: [...tokenWarning, ...(body.permitData ? ['Permit2 signature may be required; not broadcast.'] : []), ...(feeInput ? ['Exact-output fee converted to input using the quoted average price.'] : [])] });
    }
    if (provider === 'zeroX') {
      const h = headers(env.ZEROX_API_KEY, 'ZEROX_API_KEY', { '0x-api-key': env.ZEROX_API_KEY, '0x-version': 'v2' });
      const params = { chainId: '1', sellToken: sell, buyToken: buy, taker: wallet, slippageBps: '50', [c.exactIn ? 'sellAmount' : 'buyAmount']: c.amount };
      const { body, latencyMs } = await request(get('https://api.0x.org/swap/allowance-holder/quote', params), { headers: h }, fetchImpl);
      if (body.liquidityAvailable === false) return failure('no_liquidity', '0x reports liquidityAvailable=false');
      const tokenWarning = [...tokenWarnings(body.sellToken, sell), ...tokenWarnings(body.buyToken, buy)];
      if (tokenWarning.some((warning) => warning.startsWith('Unexpected token'))) throw new Error(tokenWarning.join(' '));
      const input = c.exactIn ? body.sellAmount : body.estimatedNetSellAmount;
      const output = body.buyAmount;
      const warnings = [...walletWarnings, ...tokenWarning];
      if (body.issues?.simulationIncomplete) warnings.push('0x simulation incomplete');
      if (body.issues?.allowance) warnings.push('Allowance may be required');
      if (body.issues?.balance) warnings.push('Taker balance issue; fork funds are simulated, not live.');
      if (!c.exactIn) warnings.push('estimatedNetSellAmount used; maxSellAmount is a ceiling, not the expected input.');
      return result({ input, output, gas: body.transaction?.gas ?? body.gas, gasPrice: body.transaction?.gasPrice ?? body.gasPrice, block: body.blockNumber, latencyMs, quoteType: 'firm quote', fee: body.fees?.zeroExFee ?? null, minimum: body.minBuyAmount, maximum: body.maxSellAmount, warnings, gasScope: 'transaction gas limit (may exceed expected gas)', providerId: body.zid });
    }
    if (provider === 'oneInch') {
      if (!c.exactIn) return failure('unsupported', '1inch Classic v6.1 quote/swap only accepts input amount; exact output is not supported here.');
      const h = headers(env.ONEINCH_API_KEY, 'ONEINCH_API_KEY', { Authorization: `Bearer ${env.ONEINCH_API_KEY}` });
      const params = { src: sell, dst: buy, amount: c.amount, includeGas: 'true', includeProtocols: 'true' };
      const { body, latencyMs } = await request(get('https://api.1inch.com/swap/v6.1/1/quote', params), { headers: h }, fetchImpl);
      const tokenWarning = [...tokenWarnings(body.srcToken?.address, sell), ...tokenWarnings(body.dstToken?.address, buy)];
      if (tokenWarning.some((warning) => warning.startsWith('Unexpected token'))) throw new Error(tokenWarning.join(' '));
      return result({ input: c.amount, output: body.dstAmount, gas: body.gas, gasPrice: null, block: null, latencyMs, quoteType: 'quote', fee: body.feeAmount ? { amount: body.feeAmount, token: body.feeToken, percent: body.feePercent, alreadyDeducted: true } : null, gasScope: 'routing gas estimate', warnings: [...tokenWarning, 'Quote gas is an estimate; no /swap calldata requested.'] });
    }
    throw new Error(`Unknown provider: ${provider}`);
  } catch (error) {
    return failure('error', error.message);
  }
}
