import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAS_PRICES, HOOK, POOL_MANAGER, PROVIDERS, USDC, cases, decimal, signed } from './config.js';
import { quote } from './providers.js';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export async function rpc(env, method, params = [], fetchImpl = fetch) {
  const url = env.ETH_RPC_URL || env.BENCHMARK_RPC_URL;
  if (!url) throw new Error('Set ETH_RPC_URL to an Ethereum mainnet RPC (archive access needed for historical forks).');
  const response = await fetchImpl(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(15000) });
  const body = await response.json();
  if (!response.ok || body.error || body.result === undefined) throw new Error(`RPC ${method}: ${body.error?.message || response.status}`);
  return body.result;
}

function number(value) { return BigInt(value); }

export async function latest(env, fetchImpl = fetch) {
  const chain = await rpc(env, 'eth_chainId', [], fetchImpl);
  if (number(chain) !== 1n) throw new Error(`RPC chain ID is ${chain}, expected Ethereum mainnet (1).`);
  const block = await rpc(env, 'eth_getBlockByNumber', ['latest', false], fetchImpl);
  if (!block?.number || !block?.baseFeePerGas) throw new Error('RPC latest block has no number/base fee.');
  return { number: number(block.number).toString(), baseFee: number(block.baseFeePerGas).toString(), timestamp: number(block.timestamp).toString() };
}

function word(value) { return BigInt(value).toString(16).padStart(64, '0'); }

export function intrinsic(c) {
  if (!c.target || c.target === '0') return null;
  // execute(PoolKey,SwapParams): selector + 8 ABI words (native value is not calldata).
  const data = `2eafbc9f${word(0)}${word(USDC)}${word(0)}${word(1)}${word(HOOK)}${word(c.zeroForOne ? 1 : 0)}${word(BigInt.asUintN(256, c.exactIn ? -BigInt(c.amount) : BigInt(c.amount)))}${word(c.target)}`;
  const zeroBytes = data.match(/../g).filter((byte) => byte === '00').length;
  return 21000n + 4n * BigInt(zeroBytes) + 16n * BigInt(data.length / 2 - zeroBytes);
}

export function normalizeMynter(c, raw, block) {
  if (!raw) return { status: 'missing', message: 'Foundry did not produce a result for this case.' };
  if (raw.status !== 'ok') return { status: raw.status, message: raw.reason || raw.status, filled: raw.filled, gas: raw.gas, quoteGas: raw.quoteGas, block, target: raw.target };
  const gas = BigInt(raw.gas) + intrinsic({ ...c, target: raw.target });
  return { status: 'ok', input: c.exactIn ? c.amount : raw.other, output: c.exactIn ? raw.other : c.amount, gas: gas.toString(), gasScope: 'fork execution + estimated intrinsic transaction gas (router/settlement included)', gasPrice: null, block, quoteGas: raw.quoteGas, executionGas: raw.gas, target: raw.target, filled: raw.filled, quoteType: 'onchain fork swap', warnings: ['estimateTarget is not a hard price limit; the router can adjust it.'], latencyMs: null };
}

export async function mynter(block, env, project = root, caseId = '') {
  const child = spawn('forge', ['test', '--root', project, '--match-contract', 'AggregatorsMynterTest', '--match-test', 'testBenchmark', '-vv'], {
    env: { ...process.env, ...env, ETH_RPC_URL: env.ETH_RPC_URL || env.BENCHMARK_RPC_URL, BENCHMARK_BLOCK: block, BENCHMARK_CASE: caseId },
    cwd: project, stdio: ['ignore', 'pipe', 'pipe']
  });
  let stdout = '', stderr = '';
  child.stdout.on('data', (data) => { stdout += data; });
  child.stderr.on('data', (data) => { stderr += data; });
  const exit = await new Promise((resolve, reject) => { child.on('error', reject); child.on('close', resolve); });
  if (exit !== 0) throw new Error(`Foundry failed (${exit}): ${(stdout + '\n' + stderr).split('\n').filter((line) => /error|revert|failed|RPC|panicked/i.test(line)).slice(-14).join('\n')}`);
  const rows = {};
  let reference = null;
  for (const line of stdout.split('\n')) {
    const price = line.match(/BENCH_REFERENCE\s+(\d+)/);
    if (price) reference = (BigInt(price[1]) * BigInt(price[1]) * 10n ** 18n / 2n ** 192n).toString();
    const match = line.match(/BENCH_RESULT\s+([^|]+)\|([^|]+)\|([^|]+)\|([^|]+)\|([^|]+)\|([^|]+)\|([^|]+)\|(\S*)/);
    if (match) {
      const [, id, status, filled, other, gas, quoteGas, target, reason] = match;
      rows[id] = { status, filled, other, gas, quoteGas, target, reason: reason === '0x' ? null : reason };
    }
  }
  const expected = caseId ? 1 : cases().length;
  if (Object.keys(rows).length !== expected) throw new Error(`Foundry produced ${Object.keys(rows).length}/${expected} cases; inspect forge output.`);
  if (!reference) throw new Error('Foundry did not produce a standard-pool reference price.');
  return { rows, reference };
}

export function net(result, c, gasWei, reference) {
  if (result.status !== 'ok' || !result.gas || !reference) return null;
  reference = BigInt(reference);
  const gasCost = BigInt(result.gas) * BigInt(gasWei);
  const usdcGas = (gasCost * reference + 10n ** 18n - 1n) / 10n ** 18n;
  if (c.exactIn) {
    const output = c.zeroForOne ? BigInt(result.output) : (BigInt(result.output) * reference) / 10n ** 18n;
    return output - usdcGas;
  }
  const input = c.zeroForOne ? (BigInt(result.input) * reference) / 10n ** 18n : BigInt(result.input);
  return -(input + usdcGas);
}

export function compare(results, c, gasWei, reference) {
  const baseline = net(results.mynter, c, gasWei, reference);
  if (baseline === null) return null;
  return Object.fromEntries(Object.entries(results).filter(([name]) => name !== 'mynter').map(([name, result]) => {
    const value = net(result, c, gasWei, reference);
    return [name, value === null ? null : baseline - value];
  }));
}

export function align(results, anchor, maxDrift, end) {
  const stale = (block) => block !== null && Math.abs(Number(block) - Number(anchor)) > maxDrift;
  for (const [name, result] of Object.entries(results)) {
    if (result.status !== 'ok' || name === 'mynter') continue;
    const known = result.block !== null && result.block !== undefined;
    const staleKnown = known && stale(result.block);
    if (staleKnown || (!known && stale(end))) {
      result.status = 'stale';
      result.message = known ? `Provider block ${result.block} differs from fork ${anchor} by more than ${maxDrift}.` : `RPC moved from ${anchor} to ${end}; provider has no block field.`;
      result.comparable = false;
    } else result.comparable = true;
  }
}

export function verify(result, c) {
  if (result.status !== 'ok') return result;
  const specified = c.exactIn ? result.input : result.output;
  if (specified !== c.amount) return { ...result, status: 'partial', message: `Provider specified amount ${specified}, requested ${c.amount}.` };
  if (BigInt(c.exactIn ? result.output : result.input) <= 0n) return { ...result, status: 'no_liquidity', message: 'Provider returned zero counter amount.' };
  return result;
}

export function needsRefresh(current, anchor, maxDrift) {
  return BigInt(current) > BigInt(anchor) + BigInt(maxDrift);
}

export function forkParams(anchor) {
  return [`0x${BigInt(anchor).toString(16)}`, false];
}

export async function run(options = {}, env = process.env, fetchImpl = fetch) {
  const all = cases();
  const selected = options.case ? all.filter((c) => c.id === options.case) : all;
  if (options.case && selected.length !== 1) throw new Error(`Unknown case: ${options.case}`);
  const providers = options.providers || Object.keys(PROVIDERS);
  for (const name of providers) if (!PROVIDERS[name]) throw new Error(`Unknown provider: ${name}`);
  if (!providers.includes('mynter')) throw new Error('mynter is required as the baseline; select providers with mynter included.');
  const rounds = options.rounds || 1;
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 20) throw new Error('rounds must be between 1 and 20');
  const maxDrift = options.maxDrift ?? 3;
  if (!Number.isInteger(maxDrift) || maxDrift < 0) throw new Error('max-drift must be a non-negative integer');
  const liveExternal = !options.block && providers.some((name) => name !== 'mynter');
  const start = await latest(env, fetchImpl);
  let anchor = options.block ? String(options.block) : start.number;
  if (options.block && BigInt(options.block) > BigInt(start.number)) throw new Error('Requested block is newer than the RPC head.');
  if (options.block && providers.some((name) => name !== 'mynter') && BigInt(start.number) - BigInt(anchor) > BigInt(maxDrift)) throw new Error('Historical fork is stale for live providers; use --providers mynter for historical-only or omit --block.');
  let fork = await rpc(env, 'eth_getBlockByNumber', forkParams(anchor), fetchImpl);
  if (number(fork.number).toString() !== anchor) throw new Error(`RPC returned block ${fork.number} instead of requested fork ${anchor}.`);
  let block = { number: anchor, baseFee: number(fork.baseFeePerGas).toString(), timestamp: number(fork.timestamp).toString() };
  let { rows: data, reference } = liveExternal ? { rows: {}, reference: null } : await mynter(anchor, env, root, selected.length === 1 ? selected[0].id : '');
  const report = { version: 1, chainId: 1, pair: 'native ETH / USDC', addresses: { hook: HOOK, poolManager: POOL_MANAGER, usdc: USDC }, block, referencePrice: reference, providers, rounds, maxDrift, gasPricesGwei: GAS_PRICES, results: [] };
  for (let round = 1; round <= rounds; ++round) {
    for (const c of selected) {
      if (liveExternal) {
        const head = await latest(env, fetchImpl);
        anchor = head.number;
        fork = await rpc(env, 'eth_getBlockByNumber', forkParams(anchor), fetchImpl);
        block = { number: anchor, baseFee: number(fork.baseFeePerGas).toString(), timestamp: number(fork.timestamp).toString() };
        ({ rows: data, reference } = await mynter(anchor, env, root, c.id));
        if (!report.referencePrice) {
          report.block = block;
          report.referencePrice = reference;
        }
      } else if (!options.block) {
        const head = await latest(env, fetchImpl);
        if (needsRefresh(head.number, anchor, maxDrift)) {
          anchor = head.number;
          fork = await rpc(env, 'eth_getBlockByNumber', forkParams(anchor), fetchImpl);
          block = { number: anchor, baseFee: number(fork.baseFeePerGas).toString(), timestamp: number(fork.timestamp).toString() };
          ({ rows: data, reference } = await mynter(anchor, env));
        }
      }
      const results = { mynter: normalizeMynter(c, data[c.id], anchor) };
      const order = providers.filter((name) => name !== 'mynter');
      if (round % 2 === 0) order.reverse();
      await Promise.all(order.map(async (name) => {
        if (PROVIDERS[name].env && !PROVIDERS[name].optional && !env[PROVIDERS[name].env]) results[name] = { status: 'missing_key', message: `Set ${PROVIDERS[name].env}.` };
        else results[name] = verify(await quote(name, c, env, fetchImpl), c);
      }));
      const end = await latest(env, fetchImpl);
      align(results, anchor, maxDrift, end.number);
      const comparisons = {};
      for (const gwei of GAS_PRICES) comparisons[gwei] = compare(results, c, BigInt(Math.round(gwei * 1e9)), BigInt(reference));
      report.results.push({ round, ...c, block, referencePrice: reference, results, comparisons, observedEndBlock: end.number });
    }
  }
  return report;
}

export async function save(report, output) {
  const path = resolve(output);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(report, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2) + '\n');
  return path;
}

export function summary(report) {
  const counts = {};
  for (const row of report.results) {
    for (const [name, result] of Object.entries(row.results)) {
      counts[name] ||= {};
      counts[name][result.status] = (counts[name][result.status] || 0) + 1;
    }
  }
  return counts;
}

export function markdown(report) {
  const counts = summary(report);
  const lines = ['# Benchmark Mynter vs agregadores — Ethereum mainnet', '', `Bloque inicial: **${report.block.number}**; base fee: **${report.block.baseFee} wei**. Precio de referencia inicial ETH/USDC (pool estándar v4, fee 500): **${report.referencePrice ? decimal(report.referencePrice) : 'no disponible'} USDC**. Si se refresca el fork, cada fila conserva su propio bloque y referencia.`, '', 'El gas externo es una estimación de proveedor; Mynter es ejecución en fork más gas intrínseco calculado. Los resultados no son transacciones reales ni garantías. El signo positivo en la ventaja neta favorece a Mynter. Las filas no disponibles no se comparan.', '', '## Cobertura', '', '| Servicio | Estado / número |', '|---|---|'];
  for (const [name, states] of Object.entries(counts)) lines.push(`| ${PROVIDERS[name].name} | ${Object.entries(states).map(([status, count]) => `${status}: ${count}`).join(', ')} |`);
  lines.push('', '## Casos', '', '| Ronda | Caso | Bloque | Mynter output/input | Mynter gas | 0,2 gwei: ventaja USDC vs Kyber / Uniswap / 0x / 1inch | 1 gwei | 10 gwei |', '|---:|---|---:|---:|---:|---|---|---|');
  for (const row of report.results) {
    const value = row.results.mynter;
    const advantages = GAS_PRICES.map((price) => ['kyber', 'uniswap', 'zeroX', 'oneInch'].map((name) => {
      const difference = row.comparisons[price]?.[name];
      return difference === undefined || difference === null ? '—' : signed(BigInt(difference));
    }).join(' / '));
    lines.push(`| ${row.round} | ${row.id} | ${row.block?.number ?? report.block.number} | ${value.status === 'ok' ? `${decimal(row.exactIn ? value.output : value.input, row.zeroForOne === row.exactIn ? 6 : 18)}` : value.status} | ${value.gas ?? '—'} | ${advantages.join(' | ')} |`);
  }
  lines.push('', '## Análisis de resultados', '', 'Se comparan solo pares completos, contemporáneos y con gas disponible. Los indicadores siguientes cuentan cada ronda y cada caso por separado; no son porcentajes de ahorro ni pruebas de significancia.');
  for (const name of report.providers.filter((name) => name !== 'mynter')) {
    const buckets = {};
    for (const row of report.results) {
      const result = row.results[name];
      const base = row.results.mynter;
      if (base.status !== 'ok' || result?.status !== 'ok' || !result.gas) continue;
      const size = Number(row.id.split('-').at(-1)) >= 3 ? 'mediano/grande' : 'pequeño';
      const reference = BigInt(row.referencePrice ?? report.referencePrice);
      const raw = row.exactIn ? (row.zeroForOne ? BigInt(base.output) - BigInt(result.output) : (BigInt(base.output) - BigInt(result.output)) * reference / 10n ** 18n) : (row.zeroForOne ? (BigInt(result.input) - BigInt(base.input)) * reference / 10n ** 18n : BigInt(result.input) - BigInt(base.input));
      const gasDifference = BigInt(base.gas) - BigInt(result.gas);
      for (const price of GAS_PRICES) {
        const key = `${size} / ${price} gwei`;
        const delta = row.comparisons[price]?.[name];
        if (delta === null || delta === undefined) continue;
        const bucket = buckets[key] ||= { wins: 0, losses: 0, ties: 0, raw: [], gas: [] };
        if (BigInt(delta) > 0n) ++bucket.wins; else if (BigInt(delta) < 0n) ++bucket.losses; else ++bucket.ties;
        bucket.raw.push(raw);
        bucket.gas.push(gasDifference);
      }
    }
    lines.push('', `### ${PROVIDERS[name].name}`);
    if (!Object.keys(buckets).length) {
      lines.push('', 'Sin comparaciones válidas. No se puede afirmar ventaja, desventaja ni equivalencia.');
      continue;
    }
    for (const [key, bucket] of Object.entries(buckets)) {
      const median = (values) => { const ordered = values.sort((a, b) => a < b ? -1 : a > b ? 1 : 0); const n = ordered.length; return n % 2 ? ordered[Math.floor(n / 2)] : (ordered[n / 2 - 1] + ordered[n / 2]) / 2n; };
      lines.push(`- ${key}: Mynter gana ${bucket.wins}, pierde ${bucket.losses}, empata ${bucket.ties}; mediana bruta ${signed(median(bucket.raw))} USDC; mediana de gas adicional Mynter ${median(bucket.gas)} (negativo = menos gas).`);
    }
  }
  lines.push('', '### Ventajas y desventajas de Mynter', '', '- **Mynter:** routing y ejecución onchain en Uniswap v4, sin API key propia para integrarse al contrato; composable para vaults y agregadores. Depende de pools/perfiles configurados, consume gas adicional en algunas rutas y `estimateTarget` no es un límite duro. No hay garantía de fill ni de mejor precio; la licencia del repositorio no equivale al permiso de interactuar con el contrato.', '- **KyberSwap:** agrega rutas y RFQ, API v1 con cotización/encodificación; no cobra fee de plataforma en swaps de la misma cadena, pero puede capturar positive slippage. Su API v1 aquí usada admite exact input, no exact output. «Gratis por API» no es una ventaja exclusiva de Mynter.', '- **Uniswap:** aquí se comparan rutas CLASSIC v2/v3/v4 con hooks inclusivos, no UniswapX. Su API ofrece exact input/output y estimación de gas; las cotizaciones pueden incluir fees de integrador o requerir Permit2. No se asume que el router incluya Mynter aunque se permitan hooks.', '- **0x:** cotización firme, exact input/output y fuentes agregadas; el plan Standard publica 0,15% en EVM y captura trade surplus; RFQ puede estar restringido al plan. El gas publicado puede ser límite de transacción; no se debe tratar como gas ejecutado.', '- **1inch:** Classic v6.1 ofrece cotización exact input, rutas y estimación; Fusion/intent y cross-chain son productos distintos no comparados aquí. Publica infraestructura por plan y clase de token; `dstAmount` ya descuenta la fee indicada.', '', 'Conclusión: esta corrida solo respalda conclusiones en las filas comparables. Si faltan proveedores o bloques contemporáneos, completar muestras antes de decidir. La comparativa previa frente a una pool estándar no demuestra superioridad frente a estos agregadores.');
  return lines.join('\n') + '\n';
}
