# Benchmark Mynter vs agregadores — Ethereum mainnet

Bloque: **26685271**; base fee: **193212179 wei**. Precio de referencia ETH/USDC (pool estándar v4, fee 500): **1466.78887 USDC**.

El gas externo es una estimación de proveedor; Mynter es ejecución en fork más gas intrínseco calculado. Los resultados no son transacciones reales ni garantías. El signo positivo en la ventaja neta favorece a Mynter. Las filas no disponibles no se comparan.

## Cobertura

| Servicio | Estado / número |
|---|---|
| Mynter | ok: 24 |

## Casos

| Ronda | Caso | Mynter output/input | Mynter gas | 0,2 gwei: ventaja USDC vs Kyber / Uniswap / 0x / 1inch | 1 gwei | 10 gwei |
|---:|---|---:|---:|---|---|---|
| 1 | eth-usdc-exact-in-0 | 14.667189 | 340467 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | eth-usdc-exact-in-1 | 146.646521 | 373196 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | eth-usdc-exact-in-2 | 1466.243407 | 553810 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | eth-usdc-exact-in-3 | 7329.075069 | 578886 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | eth-usdc-exact-in-4 | 14653.357401 | 689212 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | eth-usdc-exact-in-5 | 146215.13703 | 1162612 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | eth-usdc-exact-out-0 | 0.006817756701548126 | 335173 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | eth-usdc-exact-out-1 | 0.068187586943373932 | 366712 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | eth-usdc-exact-out-2 | 0.68199693878692001 | 547318 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | eth-usdc-exact-out-3 | 6.822964501227207503 | 924405 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | eth-usdc-exact-out-4 | 68.331988494511352957 | 1085309 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | eth-usdc-exact-out-5 | 686.834113138524907903 | 2302015 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | usdc-eth-exact-in-0 | 0.006814826489717581 | 438560 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | usdc-eth-exact-in-1 | 0.068123490566863916 | 438539 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | usdc-eth-exact-in-2 | 0.681207113390502063 | 438541 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | usdc-eth-exact-in-3 | 6.811741561834737739 | 447232 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | usdc-eth-exact-in-4 | 68.089749719755972958 | 721039 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | usdc-eth-exact-in-5 | 678.663396067100876669 | 2534026 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | usdc-eth-exact-out-0 | 14.675774 | 425223 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | usdc-eth-exact-out-1 | 146.794166 | 425251 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | usdc-eth-exact-out-2 | 1467.98762 | 425252 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | usdc-eth-exact-out-3 | 7340.168545 | 433943 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | usdc-eth-exact-out-4 | 14680.876909 | 433906 | — / — / — / — | — / — / — / — | — / — / — / — |
| 1 | usdc-eth-exact-out-5 | 146894.782791 | 706913 | — / — / — / — | — / — / — / — | — / — / — / — |

## Análisis de resultados

Se comparan solo pares completos, contemporáneos y con gas disponible. Los indicadores siguientes cuentan cada ronda y cada caso por separado; no son porcentajes de ahorro ni pruebas de significancia.

### Ventajas y desventajas de Mynter

- **Mynter:** routing y ejecución onchain en Uniswap v4, sin API key propia para integrarse al contrato; composable para vaults y agregadores. Depende de pools/perfiles configurados, consume gas adicional en algunas rutas y `estimateTarget` no es un límite duro. No hay garantía de fill ni de mejor precio; la licencia del repositorio no equivale al permiso de interactuar con el contrato.
- **KyberSwap:** agrega rutas y RFQ, API v1 con cotización/encodificación; no cobra fee de plataforma en swaps de la misma cadena, pero puede capturar positive slippage. Su API v1 aquí usada admite exact input, no exact output. «Gratis por API» no es una ventaja exclusiva de Mynter.
- **Uniswap:** aquí se comparan rutas CLASSIC v2/v3/v4 con hooks inclusivos, no UniswapX. Su API ofrece exact input/output y estimación de gas; las cotizaciones pueden incluir fees de integrador o requerir Permit2. No se asume que el router incluya Mynter aunque se permitan hooks.
- **0x:** cotización firme, exact input/output y fuentes agregadas; el plan Standard publica 0,15% en EVM y captura trade surplus; RFQ puede estar restringido al plan. El gas publicado puede ser límite de transacción; no se debe tratar como gas ejecutado.
- **1inch:** Classic v6.1 ofrece cotización exact input, rutas y estimación; Fusion/intent y cross-chain son productos distintos no comparados aquí. Publica infraestructura por plan y clase de token; `dstAmount` ya descuenta la fee indicada.

Conclusión: esta corrida solo respalda conclusiones en las filas comparables. Si faltan proveedores o bloques contemporáneos, completar muestras antes de decidir. La comparativa previa frente a una pool estándar no demuestra superioridad frente a estos agregadores.
