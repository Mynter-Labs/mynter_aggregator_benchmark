# Benchmark: Mynter vs agregadores (Ethereum mainnet)

Compara Mynter con **KyberSwap, Uniswap Trading API, 0x y 1inch Classic** para
**ETH nativo / USDC**, exclusivamente en **Ethereum mainnet (chain ID 1)**.
No necesita claves privadas, no firma ni transmite transacciones. Las llamadas
a proveedores son cotizaciones; Mynter ejecuta swaps en un fork aislado con
fondos simulados.

## Requisitos y configuración

- Node.js 20.19+ (para cargar `.env` automáticamente); Foundry `forge` y
  Solidity 0.8.31; acceso a un RPC de Ethereum mainnet (archive para forks
  históricos). Este checkout usa `forge-std` de `../AtlasRouterHook`; mantén
  ese checkout y su submódulo, o ajusta la ruta de `foundry.toml`.
- Sin dependencias npm que instalar.
- Copia `.env.example` a `.env` y completa solo los valores que tengas.
  `.env` está ignorado; no envíes claves por chat ni las subas al repositorio.

| Variable | Para qué |
|---|---|
| `ETH_RPC_URL` | RPC propio de Ethereum mainnet. `BENCHMARK_RPC_URL` es alias. |
| `KYBERSWAP_API_KEY` | Opcional: sin clave usa el [endpoint público y limitado de KyberSwap](https://docs.kyberswap.com/developer-guide/aggregator-api/aggregator-api-specification/evm-swaps); con clave usa el gateway `X-Api-Key` (solicitar al equipo BD). |
| `UNISWAP_API_KEY` | [Dashboard de Uniswap](https://developers.uniswap.org/dashboard), `x-api-key`. |
| `ZEROX_API_KEY` | [Dashboard de 0x](https://dashboard.0x.org/), `0x-api-key`. |
| `ONEINCH_API_KEY` | [1inch Business](https://business.1inch.com/portal/getting-started), `Authorization: Bearer`. |
| `KYBERSWAP_CLIENT_ID` | Identificador público, por defecto `mynter-benchmark`; no es clave. |
| `BENCHMARK_WALLET` | Dirección pública EOA opcional. Usa una propia si el proveedor exige balances/allowance; no se necesita clave privada. Por defecto `0x1111…1111`; el antiguo placeholder `0x000…0001` se sustituye automáticamente porque 0x lo rechaza. |

```sh
npm run check
npm test
npm run benchmark -- --providers mynter --block 26685271
npm run benchmark -- --list-cases
npm run benchmark -- --providers mynter,kyber,uniswap,zeroX,oneInch --rounds 3
npm run benchmark -- --case eth-usdc-exact-in-3 --providers mynter,kyber,uniswap,zeroX,oneInch
```

`check` valida RPC y presencia de claves, sin llamar a los proveedores.
`--providers` admite los nombres `mynter,kyber,uniswap,zeroX,oneInch`;
Mynter es obligatorio como baseline. Por defecto se incluyen todos; si falta
una clave obligatoria se registra `missing_key` y se continúa. KyberSwap no
requiere clave y usa su endpoint público si está vacía. `--block` solo permite
bloques recientes si hay proveedores externos; usa `--providers mynter` para
reproducir un bloque histórico. `--max-drift 3` es el límite por defecto.
Los resultados JSON y Markdown se escriben en `results/` (los nuevos se ignoran por Git);
usa `--output ruta/archivo.json` para una ruta explícita. JSON conserva los
importes enteros como strings; no guarda claves ni respuestas completas.

## Qué se compara

- Matriz de **24 casos**: ETH→USDC y USDC→ETH, cada una en `exact input` y
  `exact output`; tamaños equivalentes: `0.01, 0.1, 1, 5, 10, 100 ETH` y
  `10, 100, 1000, 10000, 100000, 1000000 USDC`.
- Una ronda toma un bloque ancla; cada caso de Mynter parte del mismo estado
  inicial (snapshot/revert), con la implementación desplegada, no el código
  local del hook. Con proveedores en vivo, cada caso usa un fork propio para
  reducir drift; las APIs externas se consultan en paralelo y los fallos
  transitorios se reintentan una vez. El reporte conserva el bloque de cada fila. Las APIs
  se consultan al momento y no pueden reproducir bloques históricos. Los
  resultados con drift excesivo se excluyen del neto.
  Kyber y 1inch no devuelven bloque en las cotizaciones aquí usadas: si el
  head RPC se mueve más del límite, se marcan como `stale`.
- El precio ETH/USDC es el de la pool estándar v4 en el fork (fee `500`, tick
  spacing `10`, sin hook), y se usa únicamente para convertir gas/ETH a USDC.
  Es una referencia, no una cotización de competidor adicional. No se
  descuenta MEV, aprobaciones, firmas, latencia de inclusión o fluctuaciones
  posteriores; no hay transacciones reales.
- Gas: Mynter mide `gasleft()` de ejecución del router (incluye settlement) y
  añade `21.000 + calldata` de EIP-2028 para esa transacción; cotización del
  target se guarda aparte, no se suma al neto. Los proveedores reportan sus
  propias estimaciones y su alcance se guarda por caso. No son mediciones
  equivalentes de gas ejecutado: 0x puede reportar un gas limit, Kyber pide
  `enableGasEstimation=true` al construir y 1inch reporta estimación de quote.
  Si Kyber no puede simular por fondos/allowance del wallet público, conserva
  el output y gas de ruta y advierte explícitamente que no hubo simulación.
  Para exact-output 0x se usa `estimatedNetSellAmount` y `maxSellAmount` queda
  como techo. No se ejecutan las transacciones externas ni se simula su
  calldata en fork.
- Neto: `output - gas` (exact input) o `-(input + gas)` (exact output), en
  micro-USDC. Gas se valora a `0.2`, `1` y `10` gwei; la base fee del bloque
  se registra por separado. Ventaja positiva = Mynter mejor. Los importes se
  comparan únicamente si el modo y cantidad especificada coinciden, hay
  liquidez completa y existe gas. `partial`, `reverted`, `quote_failed`,
  `no_liquidity`, `unsupported`, `stale`, `missing_key` y `error` se
  distinguen; no se rellenan con ceros ni se interpretan como empate.
- Las `--rounds` cuentan por caso/ronda; no son repeticiones con el mismo
  estado externo si el mercado cambia. Para una evaluación defendible usa
  varias horas/bloques y gas distintos, conserva los JSON y revisa mediana,
  dispersión y cobertura. El reporte marca la falta de muestras, no infiere
  significancia ni garantía.

## Adaptadores y límites

| Servicio | Adaptador | Límites / fees |
|---|---|---|
| [KyberSwap](https://docs.kyberswap.com/developer-guide/aggregator-api/aggregator-api-specification/evm-swaps) | v1 `GET /routes` + `POST /route/build`; público sin clave, gateway con clave opcional. | Solo exact input; exact output queda `unsupported`. El endpoint público tiene límites de uso; `x-client-id` se envía siempre. `gasInclude=true`, sin fee de integrador, slippage 0,5%. La plataforma publica 0% en same-chain, pero puede aplicar positive slippage/dust; [fee schedule](https://docs.kyberswap.com/getting-started/fee-schedule). |
| [Uniswap](https://developers.uniswap.org/docs/api-reference/aggregator_quote) | `POST /quote`, `CLASSIC`, protocolos `V4,V3,V2`, hooks inclusivos. | Exact input/output. No se compara UniswapX; la API de approvals proporcionada es otro endpoint, no una cotización. Permit2 puede requerir firma en una integración real. Si existe fee de integrador, se descuenta del output en exact input; en exact output se aproxima el equivalente de entrada al precio medio de la cotización y se indica. |
| [0x](https://docs.0x.org/api-reference/evm-ap-is/swap/allowanceholder-getquote) | Firm quote `GET /swap/allowance-holder/quote`, `0x-version: v2`. | Exact input/output. Usa `buyAmount` como output reportado y `estimatedNetSellAmount` en exact output; no resta otra vez la fee reportada. [Pricing](https://0x.org/pricing): Standard EVM 0,15%, trade surplus y RFQ sujeto al plan. |
| [1inch](https://business.1inch.com/portal/assets/docs-v2/apis/swap/classic-swap/introduction.md) | [Classic v6.1](https://business.1inch.com/portal/assets/docs-v2/apis/swap/classic-swap/quick-start.md), `GET /swap/v6.1/1/quote`. | Solo exact input; no se compara Fusion/intent o cross-chain. No se pide `/swap` calldata. `dstAmount` ya descuenta la fee indicada por la API; [infrastructure fees](https://business.1inch.com/portal/documentation/faq/infrastructure-fee) según plan y tipo de token. |

Mynter: hook `0x52bf1A8075581C2E40854D3ECe7181e1Fb41258B`, pool ETH/USDC
fee `0`, tick spacing `1`. Usa `estimateTarget` del contrato desplegado;
el target **no es un límite duro**, el router puede ajustarlo. El perfil
configura fuentes v4/v3 y puente USDT. La licencia del repositorio no
equivale al permiso de interactuar con el contrato desplegado; consulta los
términos antes de distribuir el software. El benchmark no afirma que las APIs
de los competidores incluyan automáticamente Mynter como fuente de liquidez.

## Resultados y análisis

El informe interpretado de la corrida más reciente está en
[ANALISIS_RESULTADOS.md](ANALISIS_RESULTADOS.md)
([English version](ANALYSIS_RESULTS.md)). Incluye cobertura, output y
gas por tamaño, ventajas y desventajas de Mynter frente a cada servicio y las
limitaciones de los datos.

El reporte generado termina con cobertura, ventaja bruta/neta por tamaño y
escenario de gas, y ventajas/desventajas de cada servicio. Sin cotizaciones
externas válidas, el reporte indica expresamente que no hay comparación y no
afirma una victoria de Mynter.

Se ejecutó también un baseline histórico de Mynter en el bloque `26685271`:
[JSON](results/historical-mynter-26685271.json) y
[Markdown](results/historical-mynter-26685271.md). Completó **24/24** casos.
Ejemplos: vender `1 ETH` devolvió `1.466,243407 USDC` con `553.810` gas total
estimado; vender `5 ETH` devolvió `7.329,075069 USDC` con `578.886` gas; comprar
exactamente `1 ETH` costó `1.467,987620 USDC` con `425.252` gas. Estos números
son del fork, no de una transacción enviada ni de una comparación con los
cuatro servicios. La [comparativa previa frente a pool estándar](../AtlasRouterHook/COMPARATIVA_MAINNET_ETH_USDC.md)
no debe confundirse con esta comparación externa. Para concluir sobre
competidores hacen falta más rondas contemporáneas y validación de gas
ejecutado; la corrida más reciente obtuvo cotizaciones de los cuatro servicios.
