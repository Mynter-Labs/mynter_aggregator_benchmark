export const ETH = '0x0000000000000000000000000000000000000000';
export const WETH = '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2';
export const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';
export const HOOK = '0x52bf1A8075581C2E40854D3ECe7181e1Fb41258B';
export const POOL_MANAGER = '0x000000000004444c5dc75cB358380D2e3dE08A90';
export const DEFAULT_WALLET = '0x1111111111111111111111111111111111111111';
export const PROVIDERS = {
  mynter: { name: 'Mynter', env: null },
  kyber: { name: 'KyberSwap', env: 'KYBERSWAP_API_KEY', optional: true },
  uniswap: { name: 'Uniswap', env: 'UNISWAP_API_KEY' },
  zeroX: { name: '0x', env: 'ZEROX_API_KEY' },
  oneInch: { name: '1inch', env: 'ONEINCH_API_KEY' }
};
export const GAS_PRICES = [0.2, 1, 10];
export const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

export function units(value, decimals) {
  const text = String(value);
  if (!/^\d+(\.\d+)?$/.test(text)) throw new Error(`Invalid amount: ${text}`);
  const [whole, fraction = ''] = text.split('.');
  if (fraction.length > decimals) throw new Error(`Too many decimals: ${text}`);
  return BigInt(whole) * 10n ** BigInt(decimals) + BigInt((fraction || '0').padEnd(decimals, '0'));
}

export function cases() {
  const eth = ['0.01', '0.1', '1', '5', '10', '100'];
  const usdc = ['10', '100', '1000', '10000', '100000', '1000000'];
  return [true, false].flatMap((zeroForOne) => [true, false].flatMap((exactIn) => {
    const ethSpecified = zeroForOne === exactIn;
    return (ethSpecified ? eth : usdc).map((human, index) => ({
      id: `${zeroForOne ? 'eth-usdc' : 'usdc-eth'}-${exactIn ? 'exact-in' : 'exact-out'}-${index}`,
      zeroForOne, exactIn, specifiedToken: ethSpecified ? 'ETH' : 'USDC',
      amount: units(human, ethSpecified ? 18 : 6).toString(), human
    }));
  }));
}

export function tokenFor(provider, token) {
  if (token !== 'ETH') return USDC;
  if (provider === 'kyber') return '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE';
  if (provider === 'zeroX' || provider === 'oneInch') return '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee';
  return ETH;
}

export function native(token) {
  return [ETH, WETH, tokenFor('kyber', 'ETH'), tokenFor('zeroX', 'ETH')].some((t) => t.toLowerCase() === String(token).toLowerCase());
}

export function decimal(value, digits = 6) {
  const integer = BigInt(value);
  const base = 10n ** BigInt(digits);
  const whole = integer / base;
  const fraction = (integer % base).toString().padStart(digits, '0').replace(/0+$/, '');
  return `${whole}${fraction ? `.${fraction}` : ''}`;
}

export function signed(value) {
  return value === null || value === undefined ? null : value < 0n ? `-${decimal(-value)}` : decimal(value);
}
