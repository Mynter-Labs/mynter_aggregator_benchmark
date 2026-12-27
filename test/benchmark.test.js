import assert from 'node:assert/strict';
import test from 'node:test';
import { ETH, USDC, cases, units } from '../src/config.js';
import { align, compare, forkParams, intrinsic, markdown, needsRefresh, net, normalizeMynter, verify } from '../src/benchmark.js';
import { quote, request } from '../src/providers.js';

const c = cases()[0];
const env = { KYBERSWAP_API_KEY: 'test', UNISWAP_API_KEY: 'test', ZEROX_API_KEY: 'test', ONEINCH_API_KEY: 'test' };
const fetcher = (responses) => async (url, options) => {
  const next = responses.shift();
  assert.ok(next, `Unexpected request ${url}`);
  if (next.validate) next.validate(url, options);
  return { ok: next.status === undefined || next.status === 200, status: next.status || 200, text: async () => JSON.stringify(next.body) };
};

test('matrix covers 24 cases, two directions and exact input/output', () => {
  assert.equal(cases().length, 24);
  assert.equal(new Set(cases().map((c) => c.id)).size, 24);
  assert.equal(cases()[5].amount, units('100', 18).toString());
  assert.equal(cases()[17].amount, units('1000000', 6).toString());
  assert.throws(() => units('0.0000001', 6));
});

test('Mynter normalizes complete output and execution gas; failures stay explicit', () => {
  const raw = { status: 'ok', filled: c.amount, other: '14000000', gas: '200000', quoteGas: '40000', target: '123' };
  const r = normalizeMynter(c, raw, '100');
  assert.equal(r.input, c.amount);
  assert.equal(r.output, '14000000');
  assert.equal(r.gas, (BigInt(raw.gas) + intrinsic({ ...c, target: '123' })).toString());
  assert.equal(normalizeMynter(c, { status: 'reverted', gas: '123', reason: '0x1234' }, '100').status, 'reverted');
  assert.equal(normalizeMynter(c, null, '100').status, 'missing');
});

test('net values convert ETH in either direction and use gas scenarios', () => {
  const reference = 2000n * 10n ** 6n;
  const gas = 10n ** 9n;
  const sellEth = { status: 'ok', output: '1000000000', gas: '100000' };
  assert.equal(net(sellEth, c, gas, reference), 999800000n);
  const buyEth = { status: 'ok', input: '1000000000000000000', gas: '100000' };
  assert.equal(net(buyEth, { exactIn: false, zeroForOne: true }, gas, reference), -2000200000n);
  const sellUsdc = { status: 'ok', output: '1000000000000000000', gas: '100000' };
  assert.equal(net(sellUsdc, { exactIn: true, zeroForOne: false }, gas, reference), 1999800000n);
  const buyEthWithUsdc = { status: 'ok', input: '2000000000', gas: '100000' };
  assert.equal(net(buyEthWithUsdc, { exactIn: false, zeroForOne: false }, gas, reference), -2000200000n);
  assert.deepEqual(compare({ mynter: sellEth, kyber: { status: 'unsupported' } }, c, gas, reference), { kyber: null });
});

test('alignment rejects stale known or unknown provider blocks, but allows known fresh blocks', () => {
  const results = { mynter: { status: 'ok', block: '99' }, kyber: { status: 'ok', block: null }, uniswap: { status: 'ok', block: '101' }, zeroX: { status: 'ok', block: '95' } };
  align(results, '100', 3, '104');
  assert.equal(results.kyber.status, 'stale');
  assert.equal(results.uniswap.comparable, true);
  assert.equal(results.zeroX.status, 'stale');
  assert.equal(results.mynter.status, 'ok');
  assert.equal(needsRefresh('103', '100', 3), false);
  assert.equal(needsRefresh('104', '100', 3), true);
  assert.deepEqual(forkParams('26720512'), ['0x197b900', false]);
});

test('specified amount mismatches and zero output cannot enter comparisons', () => {
  assert.equal(verify({ status: 'ok', input: '1', output: '100' }, c).status, 'partial');
  assert.equal(verify({ status: 'ok', input: c.amount, output: '0' }, c).status, 'no_liquidity');
  assert.equal(verify({ status: 'ok', input: c.amount, output: '100' }, c).status, 'ok');
});

test('Kyber sends v1 exact input, builds calldata, and rejects exact output', async () => {
  const mock = fetcher([
    { validate: (url, o) => { assert.equal(url.pathname, '/swap/ethereum/api/v1/routes'); assert.equal(url.searchParams.get('amountIn'), c.amount); assert.equal(o.headers['X-Api-Key'], 'test'); }, body: { data: { routeSummary: { amountIn: c.amount, amountOut: '14000000', gas: '200000', gasPrice: '100', routeID: 'route' } } } },
    { validate: (url, o) => { assert.equal(new URL(url).pathname, '/swap/ethereum/api/v1/route/build'); const b = JSON.parse(o.body); assert.equal(b.slippageTolerance, 50); assert.equal(b.enableGasEstimation, true); }, body: { data: { amountIn: c.amount, amountOut: '14000001', gas: '220000', data: '0x1234' } } }
  ]);
  const r = await quote('kyber', c, env, mock);
  assert.equal(r.output, '14000001');
  assert.equal(r.gas, '220000');
  assert.equal(r.warnings.length, 1);
  assert.equal((await quote('kyber', cases()[6], env, mock)).status, 'unsupported');
});

test('Kyber uses the public rate-limited endpoint when no key is configured', async () => {
  const mock = fetcher([
    { validate: (url, o) => { assert.equal(url.origin, 'https://aggregator-api.kyberswap.com'); assert.equal(url.pathname, '/ethereum/api/v1/routes'); assert.equal(o.headers['X-Api-Key'], undefined); assert.equal(o.headers['x-client-id'], 'mynter-benchmark'); }, body: { data: { routeSummary: { amountIn: c.amount, amountOut: '14000000', gas: '200000', gasPrice: '100' } } } },
    { validate: (url, o) => { assert.equal(new URL(url).origin, 'https://aggregator-api.kyberswap.com'); assert.equal(o.headers['X-Api-Key'], undefined); }, body: { data: { amountIn: c.amount, amountOut: '14000000', gas: '200000', data: '0x1234' } } }
  ]);
  const r = await quote('kyber', c, {}, mock);
  assert.equal(r.status, 'ok');
  assert.equal(r.output, '14000000');
});

test('Kyber reports a route fallback when the public wallet cannot simulate', async () => {
  const mock = fetcher([
    { body: { data: { routeSummary: { amountIn: c.amount, amountOut: '14000000', gas: '200000' } } } },
    { status: 422, body: { message: 'estimate gas failed: EVM error: OutOfFunds' } }
  ]);
  const r = await quote('kyber', c, env, mock);
  assert.equal(r.status, 'ok');
  assert.equal(r.output, '14000000');
  assert.match(r.warnings[0], /OutOfFunds/);
  assert.match(r.gasScope, /not onchain simulation/);
});

test('Uniswap requests classic protocols and subtracts exact-input output fee once', async () => {
  const mock = fetcher([{ validate: (url, o) => { assert.equal(url, 'https://trade-api.gateway.uniswap.org/v1/quote'); const b = JSON.parse(o.body); assert.deepEqual(b.protocols, ['V4', 'V3', 'V2']); assert.equal(b.tokenInChainId, 1); assert.equal(b.tokenOutChainId, 1); }, body: { routing: 'CLASSIC', quote: { input: { amount: c.amount }, output: { amount: '100', token: USDC }, portionAmount: '3', gasUseEstimate: '200000', blockNumber: '100' } } }]);
  const r = await quote('uniswap', c, env, mock);
  assert.equal(r.output, '97');
  assert.equal(r.gas, '200000');
});

test('0x uses firm exact output quote and estimated net sell amount', async () => {
  const exactOut = cases()[6];
  const mock = fetcher([{ validate: (url) => { assert.equal(url.pathname, '/swap/allowance-holder/quote'); assert.equal(url.searchParams.get('buyAmount'), exactOut.amount); assert.equal(url.searchParams.get('sellAmount'), null); }, body: { liquidityAvailable: true, sellToken: ETH, buyToken: USDC, estimatedNetSellAmount: '9000', maxSellAmount: '9500', buyAmount: exactOut.amount, transaction: { gas: '250000' }, blockNumber: '100' } }]);
  const r = await quote('zeroX', exactOut, env, mock);
  assert.equal(r.input, '9000');
  assert.equal(r.maximum, '9500');
  assert.equal(r.gas, '250000');
  assert.ok(r.warnings.some((w) => w.includes('estimatedNetSellAmount')));
});

test('reserved placeholder is replaced for 0x and explicitly warned', async () => {
  const mock = fetcher([{ validate: (url) => { assert.equal(url.searchParams.get('taker'), '0x1111111111111111111111111111111111111111'); }, body: { liquidityAvailable: true, sellAmount: c.amount, buyAmount: '100', transaction: { gas: '200000' } } }]);
  const r = await quote('zeroX', c, { ...env, BENCHMARK_WALLET: '0x0000000000000000000000000000000000000001' }, mock);
  assert.equal(r.status, 'ok');
  assert.ok(r.warnings.some((warning) => warning.includes('Reserved benchmark wallet')));
});

test('1inch uses v6.1 exact input and never subtracts fee twice', async () => {
  const mock = fetcher([{ validate: (url) => { assert.equal(url.pathname, '/swap/v6.1/1/quote'); assert.equal(url.searchParams.get('includeGas'), 'true'); }, body: { dstAmount: '14000000', gas: 240000, feeAmount: '100', feeToken: ETH } }]);
  const r = await quote('oneInch', c, env, mock);
  assert.equal(r.output, '14000000');
  assert.equal(r.fee.alreadyDeducted, true);
  assert.equal((await quote('oneInch', cases()[6], env, mock)).status, 'unsupported');
});

test('missing key, HTTP failure and no-liquidity remain explicit', async () => {
  assert.equal((await quote('uniswap', c, {}, fetcher([]))).status, 'error');
  assert.match((await quote('uniswap', c, env, fetcher([{ status: 400, body: { message: 'invalid input' } }]))).message, /400/);
  assert.equal((await quote('zeroX', c, env, fetcher([{ body: { liquidityAvailable: false } }]))).status, 'no_liquidity');
});

test('transient HTTP and network failures are retried once without retrying invalid input', async () => {
  const recovered = await request('https://example.test', {}, fetcher([{ status: 503, body: {} }, { body: { ok: true } }]));
  assert.equal(recovered.attempts, 2);
  const failed = fetcher([{ status: 429, body: { message: 'rate limited' } }, { status: 429, body: { message: 'rate limited' } }]);
  await assert.rejects(request('https://example.test', {}, failed), /429/);
  let attempts = 0;
  const network = await request('https://example.test', {}, async () => {
    if (++attempts === 1) throw new TypeError('fetch failed');
    return { ok: true, status: 200, text: async () => '{"ok":true}' };
  });
  assert.equal(network.attempts, 2);
  const invalid = fetcher([{ status: 400, body: { message: 'invalid input' } }]);
  await assert.rejects(request('https://example.test', {}, invalid), /400/);
});

test('markdown reports data and limitations without inventing comparisons', () => {
  const text = markdown({ block: { number: '100', baseFee: '1' }, referencePrice: '2000000000', providers: ['mynter', 'kyber'], results: [{ round: 1, ...c, results: { mynter: { status: 'ok', output: '3', gas: '10' }, kyber: { status: 'missing_key' } }, comparisons: { 0.2: { kyber: null } } }] });
  assert.match(text, /missing_key: 1/);
  assert.match(text, /Sin comparaciones válidas/);
  assert.match(text, /no es un límite duro/);
});
