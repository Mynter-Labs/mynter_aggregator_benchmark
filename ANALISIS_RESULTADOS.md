# Mynter frente a agregadores: análisis de resultados en Ethereum mainnet

**Fecha de la corrida:** 27 de diciembre de 2026, 09:24:11 UTC (bloque inicial
`26720751`). **Alcance:** ETH nativo/USDC, chain ID `1`, una ronda y 24 casos.
Los datos se obtuvieron del hook desplegado y de las APIs de KyberSwap,
Uniswap, 0x y 1inch; no se enviaron transacciones ni se firmaron órdenes.

[English version](ANALYSIS_RESULTS.md)

## 1. Conclusión ejecutiva

Mynter tiene evidencia de utilidad como **fuente de liquidez especializada y
composable**, no como sustituto universal de los agregadores. En esta corrida
completó los 24 casos, obtuvo cotizaciones comparables de los cuatro servicios
y mostró ventajas concretas, pero **ningún servicio fue uniformemente mejor**.

- **KyberSwap** devolvió 12/12 casos exact-input, sin clave: ganó bruto 11/12.
  Mynter ganó neto 3/6 pequeños y 1/6 medianos/grandes a 1 gwei; cuatro de
  seis medianos/grandes a 10 gwei, pero el gas de ruta puede explicar parte
  de esa inversión. El endpoint es **público y limitado**; la clave opcional
  habilita el gateway. No es una ventaja exclusiva de Mynter.
- **Uniswap Classic** devolvió 24/24. Fue mejor en los 12 casos pequeños a
  1 gwei; Mynter ganó solo 2/12 medianos/grandes a 1 gwei y 1/12 a 10 gwei.
  La ventaja depende del tamaño, dirección y modo; no hay una victoria general.
- **0x** devolvió 24/24. Mynter ganó 9/12 pequeñas y 11/12 medianas/grandes
  a 1 gwei. Sin embargo, el gas de 0x es un **límite
  de transacción**, no gas ejecutado; parte de la ventaja neta depende de ese
  límite. La comparación no es una prueba de ahorro real de gas.
- **1inch Classic** devolvió 12/12 exact-input. Mynter ganó las seis
  medianas/grandes a los tres precios de gas; entre las seis pequeñas ganó
  cuatro a 1 gwei y tres a 10 gwei. La API devolvió una fee del **0,30%** y su gas es
  una estimación de routing; no se ejecutó su calldata.
- **Mynter conserva una ventaja arquitectónica:** acceso público por
  `PoolKey` de Uniswap v4, sin registro ni API propia para routing; los
  integradores pueden usarlo dentro de contratos, vaults o routers existentes.
  Su desventaja es la dependencia de perfiles y pools configuradas, gas
  variable y la necesidad de que el integrador aplique límites de precio.

No se puede concluir que Mynter sea siempre más barato, más rápido ni el mejor
para cualquier tamaño. La corrida es una muestra de una sola ronda, con
fork por caso y sin transacciones externas ejecutadas. Tampoco demuestra
que los agregadores incluyan ya la pool de Mynter como fuente de liquidez.

## 2. Metodología y alcance

| Elemento | Configuración |
|---|---|
| Par y red | ETH nativo / USDC de Ethereum, chain ID `1`; USDC `0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48`. |
| Mynter | Hook `0x52bf1A8075581C2E40854D3ECe7181e1Fb41258B`, fee de pool `0`, tick spacing `1`; se ejecutó el contrato desplegado en fork con fondos simulados. |
| Matriz | ETH→USDC y USDC→ETH, cada una en exact input y exact output. Importes: `0,01 / 0,1 / 1 / 5 / 10 / 100 ETH` y `10 / 100 / 1.000 / 10.000 / 100.000 / 1.000.000 USDC`. |
| Bloques | `26720751`–`26720763`; la corrida usó 10 bloques distintos, por caso. Las llamadas externas se hicieron en paralelo; los fallos transitorios se reintentan una vez. Una diferencia mayor de tres bloques invalida la comparación. |
| Precio de referencia | Pool estándar Uniswap v4 ETH/USDC, fee `500`, tick spacing `10`; precio inicial `1.598,144258 USDC/ETH`. Es una referencia de conversión de ETH/gas, no un quinto competidor. |
| Escenarios de gas | `0,2`, `1` y `10` gwei; la base fee inicial fue `47.445.240 wei` (~`0,04744524 gwei`). Los escenarios no predicen el precio de inclusión. |
| Neto y signo | Entrada exacta: output menos gas. Salida exacta: menos `(input + gas)`. Todo se expresa en micro-USDC; positivo favorece a Mynter. |
| Gas de Mynter | Gas de ejecución en fork del router/settlement, más gas intrínseco calculado (`21.000 + calldata`). `estimateTarget` se guarda aparte y no se suma al neto. |
| Gas externo | Kyber: estimación de ruta o estimación solicitada al construir; Uniswap: estimación de routing; 0x: gas limit de la transacción; 1inch: estimación de quote. **No son mediciones homogéneas de gas ejecutado.** |
| Exclusiones | No se incluyen aprobaciones, firmas, MEV, inclusión real, latencia de confirmación ni transacciones de los agregadores. No se comparan UniswapX, Fusion/intent de 1inch ni cross-chain. |

Los casos pequeños son los tres primeros importes de cada modo; los
medianos/grandes son los tres últimos. Los resultados `stale`, `unsupported`,
`error` y sin gas no se cuentan como empates ni se rellenan con cero. Los
agregados de la corrida cuentan casos válidos por servicio, no operaciones
reales ni repeticiones estadísticamente independientes.

En 0x exact output se usa `estimatedNetSellAmount` como entrada esperada;
`maxSellAmount` es un techo y no se confunde con el coste esperado. La API
devolvió una fee de volumen; no se vuelve a restar del output que ya reporta.

## 3. Cobertura y calidad de la muestra

| Servicio | Válidos | No comparables | Observación |
|---|---:|---|---|
| Mynter | 24/24 | 0 | Completó todos los modos e importes del fork. |
| KyberSwap | 12/12 exact input | 12 exact output no soportados | Endpoint público sin clave. Ocho de 12 válidos usaron gas/output de ruta porque el build no pudo simular por fondos/allowance del wallet de referencia. No hubo timeout ni stale. |
| Uniswap Classic | 24/24 | 0 | Ambos modos; 12 avisaron que podría requerirse firma Permit2. Se corrigieron los `401` y stale observados en corridas anteriores. |
| 0x | 24/24 | 0 | Firm quotes en ambos modos. 12 avisaron de balance del taker y 12 de allowance; la wallet pública de referencia no tiene fondos de la prueba. No hubo stale. |
| 1inch Classic | 12/12 exact input | 12 exact output no soportados | Solo quote v6.1; no se pidió `/swap` ni se ejecutó calldata. No hubo stale ni errores de red. |

Los casos `USDC→ETH, exact input` de `100`, `1.000` y `10.000 USDC`, que
se habían excluido por drift o timeout, quedaron comparables en esta corrida.
También se recuperaron los tamaños máximos de `100 ETH` y `1.000.000 USDC`.
Los 24 casos de Uniswap y 0x y los 12 exact-input de Kyber y 1inch quedaron
sin errores de disponibilidad. Los `unsupported` son limitaciones del endpoint,
no fallos de la prueba.

## 4. Output y gas: ejemplos concretos

La tabla muestra **ventaja neta de Mynter en USDC a 1 gwei**. `—` significa
que no hubo comparación válida, no empate. Los importes de Mynter se muestran
en el token recibido (exact input) o gastado (exact output).

| Operación | Mynter | Gas Mynter | Kyber | Uniswap | 0x | 1inch |
|---|---:|---:|---:|---:|---:|---:|
| Vender 0,01 ETH | 16,001331 USDC | 406.611 | −0,145033 | −0,441179 | −0,217924 | −0,299954 |
| Vender 1 ETH | 1.598,071846 USDC | 639.619 | −1,333547 | −1,454830 | +1,197014 | +2,813396 |
| Vender 5 ETH | 7.992,546988 USDC | 1.029.130 | −4,063729 | −1,697181 | +9,412148 | +18,845316 |
| Vender 10 ETH | 15.982,495244 USDC | 1.089.683 | −6,497797 | −3,159204 | +18,918579 | +36,358432 |
| Vender 100 ETH | 159.651,625603 USDC | 1.304.420 | −289,908940 | +9,880590 | +98,702753 | +154,588326 |
| Vender 100.000 USDC | 62,42232883 ETH | 1.268.979 | −29,765344 | −13,725613 | +135,156051 | +251,225047 |
| Vender 1.000.000 USDC | 622,83538302 ETH | 1.971.302 | −2.324,871949 | −318,044245 | +442,238781 | +75,018338 |
| Comprar exactamente 1 ETH | 1.601,461151 USDC | 425.938 | — | −0,199940 | +5,004700 | — |
| Comprar exactamente 100.000 USDC | 62,61112068 ETH | 1.208.701 | — | +3,737766 | +85,691446 | — |
| Comprar exactamente 1.000.000 USDC | 628,84307665 ETH | 1.810.738 | — | −60,793936 | −419,563565 | — |

Algunos contrastes importantes:

- Al vender **1 ETH**, Mynter tuvo mejor output bruto que 0x por `0,991066
  USDC` y que 1inch por `3,090446 USDC`; perdió frente a Kyber por
  `1,921285 USDC` y frente a Uniswap por `1,258803 USDC`. A 1 gwei la
  diferencia neta sigue siendo negativa frente a Kyber y Uniswap.
- Al vender **100 ETH**, Mynter perdió bruto frente a Kyber (`299,351785
  USDC`), pero ganó frente a Uniswap (`10,536858 USDC`), 0x (`94,764326
  USDC`) y 1inch (`151,812747 USDC`). Los signos se mantienen a 1 gwei.
- Al vender **1.000.000 USDC**, Mynter perdió bruto `2.334,046945 USDC`
  frente a Kyber y `316,683543 USDC` frente a Uniswap. Ganó bruto
  `428,856929 USDC` frente a 0x y `69,582239 USDC` frente a 1inch.
- Al comprar exactamente **1.000.000 USDC**, Mynter gastó
  `628,84307665 ETH` frente a `628,80563021 ETH` de Uniswap y
  `628,57329467 ETH` de 0x. Perdió bruto frente a 0x por `431,450947 USDC`.
  Esta excepción evita extrapolar el patrón de los tamaños intermedios.

### Gas: qué significa y qué no

En los casos con cotización válida, la diferencia entre gas reportado y gas
ejecutado es una limitación central. Ejemplos al vender 100 ETH:

| Servicio | Gas reportado | Tipo |
|---|---:|---|
| Mynter | 1.304.420 | Ejecución fork + intrínseco estimado |
| KyberSwap | 7.208.937 | Ruta/estimación de proveedor; el build falló por fondos |
| Uniswap Classic | 894.062 | Estimación de routing |
| 0x | 3.767.079 | Límite de transacción |
| 1inch Classic | 3.039.962 | Estimación de quote |

El gas de 0x puede exceder el esperado por incluir rutas de respaldo; el de
Kyber puede ser de ruta si su build no pudo simular. En ambos casos, un gas
externo alto puede mejorar artificialmente la ventaja neta de Mynter a gas
elevado. La evidencia de **output bruto** debe leerse por separado. Las
medianas de gas adicional de Mynter por servicio no deben anunciarse como
ahorro de gas demostrado.

## 5. Resultados por tamaño y escenario de gas

Las cifras son **victorias/derrotas de Mynter** entre comparaciones válidas;
no hay empates en esta corrida. Los tamaños pequeños son los tres primeros
importes; medianos/grandes son los tres últimos. No equivalen a probabilidades
de ganar en producción.

| Servicio | Pequeños: 0,2 gwei | Pequeños: 1 gwei | Pequeños: 10 gwei | Medianos/grandes: 0,2 gwei | Medianos/grandes: 1 gwei | Medianos/grandes: 10 gwei |
|---|---:|---:|---:|---:|---:|---:|
| KyberSwap | 3/3 | 3/3 | 4/2 | 0/6 | 1/5 | 4/2 |
| Uniswap Classic | 0/12 | 0/12 | 2/10 | 2/10 | 2/10 | 1/11 |
| 0x | 9/3 | 9/3 | 9/3 | 11/1 | 11/1 | 11/1 |
| 1inch Classic | 4/2 | 4/2 | 3/3 | 6/0 | 6/0 | 6/0 |

Antes de descontar gas, Mynter ganó **1/12** frente a Kyber, **5/24** frente
a Uniswap, **23/24** frente a 0x y **12/12** frente a 1inch, contando solo
casos válidos. Frente a 0x, la victoria bruta en 23 casos es una señal más
fuerte que la ventaja neta por sí sola; no elimina las limitaciones de gas,
fees o muestras. Frente a 1inch, la muestra tiene solo 12 casos exact-input
y la fee observada del `0,30%` contribuye al resultado.

## 6. Ventajas y desventajas de Mynter frente a cada servicio

| Servicio | Ventaja de Mynter | Desventaja o límite de Mynter |
|---|---|---|
| **KyberSwap** | Integración directa onchain sin API o backend propio; un agregador puede incorporar la pool como una fuente más. | Kyber ganó bruto 11/12 casos comparables; tiene API pública y limitada, RFQ y `0%` de fee de plataforma en same-chain. La ausencia de clave propia de Mynter no es una ventaja exclusiva. |
| **Uniswap Classic** | Puede combinar rutas v3/v4 y un puente USDT desde la pool v4; aportó mejor output bruto en 5/24 comparaciones. | Uniswap ganó en 19/24 casos y los 12 pequeños a 1 gwei. Ofrece v2/v3/v4, herramientas y una API; no demostramos que su routing incluya Mynter automáticamente. |
| **0x** | En esta muestra ganó bruto 23/24 casos; acceso directo al contrato y fee propia baja del perfil. | 0x ofrece cotizaciones firmes, ambos modos, fuentes agregadas y su Standard publica `0,15%` EVM; el gas que devuelve es límite de transacción. Sus características y cobertura no se replican con el hook. |
| **1inch Classic** | Ganó bruto 12/12 comparaciones válidas; integración composable sin API de Mynter y sin cuota por cotizar/integrar. | Solo se midió exact input y 12 casos. 1inch ofrece rutas, infraestructura y productos adicionales como Fusion, no comparados. La fee observada del `0,30%` contribuye a la diferencia; no se debe atribuir todo al routing. |

El perfil actual de Mynter declara `FEE_SHIFT = 14` (aproximadamente
`0,0061%` del token no especificado); el routing la dona a la pool del hook.
No equivale a «cero comisión por swap». No se observó ninguna fee en la
respuesta de Uniswap de esta corrida; eso no demuestra que siempre sea cero.
0x reportó una fee de volumen del `0,15%` en los datos observados; 1inch
reportó `0,30%` de la fuente en los 12 casos válidos y `dstAmount` ya la
descuenta. Kyber publica `0%` de plataforma para same-chain, pero puede
capturar positive slippage/dust. Las comisiones de integrador son distintas
de las de proveedor y no se deben sumar dos veces.

## 7. Qué hacer a continuación

1. **Repetir en múltiples ventanas** y en gas real variable; ejecutar al menos
   tres rondas por ventana, con un bloque ancla cercano y control de drift.
   Esta corrida contiene una sola ronda; ya no perdió los tamaños intermedios
   de USDC→ETH exact input, pero sigue siendo una muestra puntual.
2. **Medir gas ejecutado de los competidores** donde sea posible: simulación
   de calldata en fork con balances/allowances y overrides de fuentes
   privadas, o recepción de transacciones autorizadas cuando corresponda.
   Separar gas de quote, límite y gas real. No presentar como ahorro el gas
   de 0x si solo es un límite.
3. **Vigilar la disponibilidad de Uniswap**: la corrida anterior devolvió
   `401` y esta devolvió 24 cotizaciones válidas; registrar respuesta y
   latencia sin exponer claves. Usar una EOA pública propia si se necesitan
   simulaciones y fondos/allowances, sin clave privada.
4. **Publicar SDK y términos claros:** `PoolKey`, ABIs, direcciones, ejemplos
   para vaults y agregadores, política de fees y distinción entre interacción
   pública con el contrato y licencia del repositorio. `estimateTarget` no es
   un límite duro; documentar mínimo de salida y máximo de entrada.
5. **Posicionar por evidencia:** ofrecer Mynter como fuente adicional para
   integradores, no como «mejor para todo swap». Priorizar ETH/USDC y medir
   continuamente precios y gas antes de ampliar a otros pares.

## 8. Reproducibilidad y fuentes

- [JSON de la corrida utilizada](results/analisis-live.json) y
  [reporte automático completo](results/analisis-live.md).
- [Baseline histórico de Mynter, bloque 26685271](results/historical-mynter-26685271.md):
  24/24; no contiene cotizaciones de los agregadores y no debe mezclarse con
  la corrida actual.
- [Comparativa previa contra una pool estándar](../AtlasRouterHook/COMPARATIVA_MAINNET_ETH_USDC.md):
  evidencia distinta; no prueba superioridad frente a los agregadores.
- [Perfil del hook](../AtlasRouterHook/src/contracts/config/profiles/Mainnet/ethusdc.sol),
  [cálculo de la fee](../AtlasRouterHook/src/contracts/routing/SwapRoutes.sol) y
  [donación/settlement](../AtlasRouterHook/src/contracts/routing/Settlement.sol).
- Documentación: [KyberSwap](https://docs.kyberswap.com/developer-guide/aggregator-api),
  [Uniswap quote](https://developers.uniswap.org/docs/api-reference/aggregator_quote),
  [0x](https://docs.0x.org/docs/introduction/welcome) y
  [1inch](https://business.1inch.com/portal/getting-started).
- Fees: [KyberSwap](https://docs.kyberswap.com/getting-started/fee-schedule),
  [0x](https://0x.org/pricing) y
  [1inch](https://business.1inch.com/portal/documentation/faq/infrastructure-fee).

Verificación de esta sesión: `npm test` pasó **15/15**; `npm run check`
conectó al RPC de Ethereum mainnet; `npm run benchmark -- --rounds 1 --output
results/analisis-live.json` completó los 24 casos de Mynter y guardó los
resultados externos con sus estados. Para corregir los `stale` anteriores se
separó el fork por caso, se paralelizaron llamadas a distintos proveedores y
se agregó un reintento para fallos transitorios. Las pruebas unitarias no
sustituyen la validación de los servicios ni de gas ejecutado.
