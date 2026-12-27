# Benchmark Mynter vs agregadores — Ethereum mainnet

Bloque inicial: **26720751**; base fee: **47445240 wei**. Precio de referencia inicial ETH/USDC (pool estándar v4, fee 500): **1598.144258 USDC**. Si se refresca el fork, cada fila conserva su propio bloque y referencia.

El gas externo es una estimación de proveedor; Mynter es ejecución en fork más gas intrínseco calculado. Los resultados no son transacciones reales ni garantías. El signo positivo en la ventaja neta favorece a Mynter. Las filas no disponibles no se comparan.

## Cobertura

| Servicio | Estado / número |
|---|---|
| Mynter | ok: 24 |
| 0x | ok: 24 |
| 1inch | ok: 12, unsupported: 12 |
| Uniswap | ok: 24 |
| KyberSwap | ok: 12, unsupported: 12 |

## Casos

| Ronda | Caso | Bloque | Mynter output/input | Mynter gas | 0,2 gwei: ventaja USDC vs Kyber / Uniswap / 0x / 1inch | 1 gwei | 10 gwei |
|---:|---|---:|---:|---:|---|---|---|
| 1 | eth-usdc-exact-in-0 | 26720751 | 16.001331 | 406611 | -0.024837 / -0.078124 / -0.013736 / -0.011507 | -0.145033 / -0.441179 / -0.217924 / -0.299954 | -1.497236 / -4.525546 / -2.515037 / -3.544984 |
| 1 | eth-usdc-exact-in-1 | 26720751 | 159.878696 | 435259 | -0.11355 / -0.086577 / 0.290229 / 0.332898 | -0.247961 / -0.437866 / 0.486898 / 0.170531 | -1.760092 / -4.389879 / 2.699424 / -1.656105 |
| 1 | eth-usdc-exact-in-2 | 26720751 | 1598.071846 | 639619 | -1.803737 / -1.298008 / 1.032256 / 3.035036 | -1.333547 / -1.45483 / 1.197014 / 2.813396 | 3.956098 / -3.219071 / 3.050546 / 0.319951 |
| 1 | eth-usdc-exact-in-3 | 26720752 | 7992.546988 | 1029130 | -5.823005 / -0.91147 / 8.866992 / 19.26812 | -4.063729 / -1.697181 / 9.412148 / 18.845316 | 15.728138 / -10.536421 / 15.545157 / 14.088785 |
| 1 | eth-usdc-exact-in-4 | 26720753 | 15982.495244 | 1089683 | -11.148736 / -2.352965 / 16.991767 / 36.206978 | -6.497797 / -3.159204 / 18.918579 / 36.358432 | 45.825277 / -12.229385 / 40.595222 / 38.062299 |
| 1 | eth-usdc-exact-in-5 | 26720754 | 159651.625603 | 1304420 | -297.463216 / 10.405605 / 95.552012 / 152.367863 | -289.90894 / 9.88059 / 98.702753 / 154.588326 | -204.923335 / 3.974176 / 134.148593 / 179.568538 |
| 1 | eth-usdc-exact-out-0 | 26720756 | 0.006252765513053019 | 335700 | — / -0.06017 / 0.022008 / — | — / -0.303402 / 0.0707 / — | — / -3.039774 / 0.618481 / — |
| 1 | eth-usdc-exact-out-1 | 26720756 | 0.062541600206526057 | 402803 | — / -0.091701 / 0.272797 / — | — / -0.40967 / 0.85929 / — | — / -3.986828 / 7.457332 / — |
| 1 | eth-usdc-exact-out-2 | 26720756 | 0.625515661639299079 | 615293 | — / -0.214526 / 1.384646 / — | — / -0.565299 / 2.439817 / — | — / -4.511486 / 14.310492 / — |
| 1 | eth-usdc-exact-out-3 | 26720756 | 6.256388001363978075 | 641949 | — / -0.860115 / 11.641184 / — | — / -1.144378 / 15.109773 / — | — / -4.342344 / 54.131388 / — |
| 1 | eth-usdc-exact-out-4 | 26720756 | 62.611120682899774277 | 1208701 | — / 4.552106 / 79.181592 / — | — / 3.737766 / 85.691446 / — | — / -5.423554 / 158.927308 / — |
| 1 | eth-usdc-exact-out-5 | 26720757 | 628.843076650732939588 | 1810738 | — / -60.068 / -429.073472 / — | — / -60.793936 / -419.563565 / — | — / -68.96072 / -312.577123 / — |
| 1 | usdc-eth-exact-in-0 | 26720759 | 0.006246748716625565 | 348108 | 0.077458 / -0.04819 / -0.031577 / -0.017743 | 0.420804 / -0.224237 / -0.184364 / -0.196471 | 4.283452 / -2.20476 / -1.903209 / -2.207159 |
| 1 | usdc-eth-exact-in-1 | 26720759 | 0.062465918353135212 | 356754 | 0.066349 / -0.040832 / 0.104614 / 0.251419 | 0.567637 / -0.132899 / 0.159111 / 0.293281 | 6.207127 / -1.168652 / 0.772198 / 0.764226 |
| 1 | usdc-eth-exact-in-2 | 26720759 | 0.624502345547644818 | 356757 | 0.445396 / -0.314834 / 1.951237 / 2.521494 | 4.286531 / -0.171621 / 5.736697 / 3.471698 | 47.499292 / 1.439524 / 48.323111 / 14.161493 |
| 1 | usdc-eth-exact-in-3 | 26720759 | 6.245134282934738172 | 424216 | -1.925893 / -1.957495 / 12.78305 / 27.810722 | 2.507876 / -1.825782 / 15.467207 / 30.410815 | 52.387775 / -0.344006 / 45.663987 / 59.661875 |
| 1 | usdc-eth-exact-in-4 | 26720760 | 62.422328831051339127 | 1268979 | -39.904397 / -12.782749 / 128.187854 / 249.190854 | -29.765344 / -13.725613 / 135.156051 / 251.225047 | 84.299 / -24.332833 / 213.548268 / 274.109725 |
| 1 | usdc-eth-exact-in-5 | 26720761 | 622.835383018353323215 | 1971302 | -2332.211946 / -316.955684 / 431.533301 / 70.66946 | -2324.871949 / -318.044245 / 442.238781 / 75.018338 | -2242.296977 / -330.290556 / 562.675434 / 123.943214 |
| 1 | usdc-eth-exact-out-0 | 26720763 | 16.011431 | 425913 | — / -0.079188 / -0.004982 / — | — / -0.372553 / -0.098291 / — | — / -3.672921 / -1.148014 / — |
| 1 | usdc-eth-exact-out-1 | 26720763 | 160.142396 | 425938 | — / -0.147647 / 0.212052 / — | — / -0.429916 / 0.400391 / — | — / -3.605444 / 2.519195 / — |
| 1 | usdc-eth-exact-out-2 | 26720763 | 1601.461151 | 425938 | — / -0.314016 / 2.644733 / — | — / -0.19994 / 5.0047 / — | — / 1.083416 / 31.55433 / — |
| 1 | usdc-eth-exact-out-3 | 26720763 | 8007.522478 | 434621 | — / -0.552747 / 11.88833 / — | — / -0.540872 / 14.888448 / — | — / -0.407275 / 48.639778 / — |
| 1 | usdc-eth-exact-out-4 | 26720763 | 16015.558786 | 434596 | — / -1.459138 / 23.600498 / — | — / -1.447301 / 28.508134 / — | — / -1.314135 / 83.719042 / — |
| 1 | usdc-eth-exact-out-5 | 26720763 | 160223.450655 | 1253549 | — / -25.532271 / 193.416321 / — | — / -26.453527 / 198.947347 / — | — / -36.817661 / 261.171392 / — |

## Análisis de resultados

Se comparan solo pares completos, contemporáneos y con gas disponible. Los indicadores siguientes cuentan cada ronda y cada caso por separado; no son porcentajes de ahorro ni pruebas de significancia.

### KyberSwap
- pequeño / 0.2 gwei: Mynter gana 3, pierde 3, empata 0; mediana bruta -0.06946 USDC; mediana de gas adicional Mynter -318015 (negativo = menos gas).
- pequeño / 1 gwei: Mynter gana 3, pierde 3, empata 0; mediana bruta -0.06946 USDC; mediana de gas adicional Mynter -318015 (negativo = menos gas).
- pequeño / 10 gwei: Mynter gana 4, pierde 2, empata 0; mediana bruta -0.06946 USDC; mediana de gas adicional Mynter -318015 (negativo = menos gas).
- mediano/grande / 0.2 gwei: Mynter gana 0, pierde 6, empata 0; mediana bruta -27.375315 USDC; mediana de gas adicional Mynter -4684633 (negativo = menos gas).
- mediano/grande / 1 gwei: Mynter gana 1, pierde 5, empata 0; mediana bruta -27.375315 USDC; mediana de gas adicional Mynter -4684633 (negativo = menos gas).
- mediano/grande / 10 gwei: Mynter gana 4, pierde 2, empata 0; mediana bruta -27.375315 USDC; mediana de gas adicional Mynter -4684633 (negativo = menos gas).

### Uniswap
- pequeño / 0.2 gwei: Mynter gana 0, pierde 12, empata 0; mediana bruta -0.015011 USDC; mediana de gas adicional Mynter 205287 (negativo = menos gas).
- pequeño / 1 gwei: Mynter gana 0, pierde 12, empata 0; mediana bruta -0.015011 USDC; mediana de gas adicional Mynter 205287 (negativo = menos gas).
- pequeño / 10 gwei: Mynter gana 2, pierde 10, empata 0; mediana bruta -0.015011 USDC; mediana de gas adicional Mynter 205287 (negativo = menos gas).
- mediano/grande / 0.2 gwei: Mynter gana 2, pierde 10, empata 0; mediana bruta -1.72626 USDC; mediana de gas adicional Mynter 590761 (negativo = menos gas).
- mediano/grande / 1 gwei: Mynter gana 2, pierde 10, empata 0; mediana bruta -1.72626 USDC; mediana de gas adicional Mynter 590761 (negativo = menos gas).
- mediano/grande / 10 gwei: Mynter gana 1, pierde 11, empata 0; mediana bruta -1.72626 USDC; mediana de gas adicional Mynter 590761 (negativo = menos gas).

### 0x
- pequeño / 0.2 gwei: Mynter gana 9, pierde 3, empata 0; mediana bruta 0.14557 USDC; mediana de gas adicional Mynter -137982 (negativo = menos gas).
- pequeño / 1 gwei: Mynter gana 9, pierde 3, empata 0; mediana bruta 0.14557 USDC; mediana de gas adicional Mynter -137982 (negativo = menos gas).
- pequeño / 10 gwei: Mynter gana 9, pierde 3, empata 0; mediana bruta 0.14557 USDC; mediana de gas adicional Mynter -137982 (negativo = menos gas).
- mediano/grande / 0.2 gwei: Mynter gana 11, pierde 1, empata 0; mediana bruta 19.441826 USDC; mediana de gas adicional Mynter -3272054 (negativo = menos gas).
- mediano/grande / 1 gwei: Mynter gana 11, pierde 1, empata 0; mediana bruta 19.441826 USDC; mediana de gas adicional Mynter -3272054 (negativo = menos gas).
- mediano/grande / 10 gwei: Mynter gana 11, pierde 1, empata 0; mediana bruta 19.441826 USDC; mediana de gas adicional Mynter -3272054 (negativo = menos gas).

### 1inch
- pequeño / 0.2 gwei: Mynter gana 4, pierde 2, empata 0; mediana bruta 0.307221 USDC; mediana de gas adicional Mynter 133321 (negativo = menos gas).
- pequeño / 1 gwei: Mynter gana 4, pierde 2, empata 0; mediana bruta 0.307221 USDC; mediana de gas adicional Mynter 133321 (negativo = menos gas).
- pequeño / 10 gwei: Mynter gana 3, pierde 3, empata 0; mediana bruta 0.307221 USDC; mediana de gas adicional Mynter 133321 (negativo = menos gas).
- mediano/grande / 0.2 gwei: Mynter gana 6, pierde 0, empata 0; mediana bruta 52.875676 USDC; mediana de gas adicional Mynter -1662462 (negativo = menos gas).
- mediano/grande / 1 gwei: Mynter gana 6, pierde 0, empata 0; mediana bruta 52.875676 USDC; mediana de gas adicional Mynter -1662462 (negativo = menos gas).
- mediano/grande / 10 gwei: Mynter gana 6, pierde 0, empata 0; mediana bruta 52.875676 USDC; mediana de gas adicional Mynter -1662462 (negativo = menos gas).

### Ventajas y desventajas de Mynter

- **Mynter:** routing y ejecución onchain en Uniswap v4, sin API key propia para integrarse al contrato; composable para vaults y agregadores. Depende de pools/perfiles configurados, consume gas adicional en algunas rutas y `estimateTarget` no es un límite duro. No hay garantía de fill ni de mejor precio; la licencia del repositorio no equivale al permiso de interactuar con el contrato.
- **KyberSwap:** agrega rutas y RFQ, API v1 con cotización/encodificación; no cobra fee de plataforma en swaps de la misma cadena, pero puede capturar positive slippage. Su API v1 aquí usada admite exact input, no exact output. «Gratis por API» no es una ventaja exclusiva de Mynter.
- **Uniswap:** aquí se comparan rutas CLASSIC v2/v3/v4 con hooks inclusivos, no UniswapX. Su API ofrece exact input/output y estimación de gas; las cotizaciones pueden incluir fees de integrador o requerir Permit2. No se asume que el router incluya Mynter aunque se permitan hooks.
- **0x:** cotización firme, exact input/output y fuentes agregadas; el plan Standard publica 0,15% en EVM y captura trade surplus; RFQ puede estar restringido al plan. El gas publicado puede ser límite de transacción; no se debe tratar como gas ejecutado.
- **1inch:** Classic v6.1 ofrece cotización exact input, rutas y estimación; Fusion/intent y cross-chain son productos distintos no comparados aquí. Publica infraestructura por plan y clase de token; `dstAmount` ya descuenta la fee indicada.

Conclusión: esta corrida solo respalda conclusiones en las filas comparables. Si faltan proveedores o bloques contemporáneos, completar muestras antes de decidir. La comparativa previa frente a una pool estándar no demuestra superioridad frente a estos agregadores.
