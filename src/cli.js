import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { ADDRESS, PROVIDERS, cases } from './config.js';
import { latest, markdown, run, save } from './benchmark.js';

const help = `Uso: npm run benchmark -- [opciones]
  --providers mynter,kyber,uniswap,zeroX,oneInch  (por defecto: todos)
  --case <id>                                  (un caso; ver --list-cases)
  --rounds <1-20>                              (por defecto: 1)
  --block <número>                             (solo bloque actual; histórico: --providers mynter)
  --max-drift <bloques>                        (por defecto: 3)
  --output <archivo.json>                      (por defecto: results/run-<fecha>.json)
  --list-cases                                 (imprime IDs)
  check                                        (valida configuración y RPC, sin APIs)
`;

function options(args) {
  const o = {};
  for (let i = 0; i < args.length; ++i) {
    const key = args[i];
    if (key === 'check' || key === '--help' || key === '--list-cases') { o[key.replace(/^--/, '')] = true; continue; }
    if (!['--providers', '--case', '--rounds', '--block', '--max-drift', '--output'].includes(key)) throw new Error(`Unknown argument: ${key}`);
    if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error(`Missing value for ${key}`);
    const value = args[++i];
    if (key === '--providers') o.providers = value.split(',');
    else if (key === '--case') o.case = value;
    else if (key === '--rounds') o.rounds = Number(value);
    else if (key === '--max-drift') o.maxDrift = Number(value);
    else if (key === '--block') { if (!/^\d+$/.test(value)) throw new Error('Invalid block'); o.block = value; }
    else if (key === '--output') o.output = value;
  }
  return o;
}

async function main() {
  const o = options(process.argv.slice(2));
  if (o.help) { console.log(help); return; }
  if (o['list-cases']) { for (const c of cases()) console.log(`${c.id}\t${c.human} ${c.specifiedToken}`); return; }
  if (o.check) {
    console.log('Ethereum chain ID: 1');
    for (const p of Object.values(PROVIDERS)) console.log(`${p.name}: ${p.env ? (process.env[p.env] ? 'configured' : p.optional ? 'public endpoint; optional API key not configured' : `missing ${p.env}`) : 'onchain; no API key'}`);
    if (process.env.BENCHMARK_WALLET && !ADDRESS.test(process.env.BENCHMARK_WALLET)) throw new Error('Invalid BENCHMARK_WALLET');
    const block = await latest(process.env);
    console.log(`RPC: connected; latest ${block.number}; base fee ${block.baseFee} wei`);
    return;
  }
  const report = await run(o);
  const path = o.output || `results/run-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  const json = await save(report, path);
  const md = resolve(dirname(json), `${json.split('/').at(-1).replace(/\.json$/, '')}.md`);
  await mkdir(dirname(md), { recursive: true });
  await writeFile(md, markdown(report));
  console.log(`JSON: ${json}\nMarkdown: ${md}`);
  for (const [name, statuses] of Object.entries(Object.fromEntries(Object.keys(PROVIDERS).filter((name) => report.providers.includes(name)).map((name) => [name, {}])))) {
    for (const row of report.results) {
      const status = row.results[name]?.status;
      if (status) statuses[status] = (statuses[status] || 0) + 1;
    }
    console.log(`${PROVIDERS[name].name}: ${JSON.stringify(statuses)}`);
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
