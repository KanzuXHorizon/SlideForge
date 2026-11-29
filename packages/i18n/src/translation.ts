const protectedPattern = /\{\{[A-Za-z_][A-Za-z0-9_]*\}\}|https?:\/\/[^\s<>]+|10\.\d{4,9}\/\S+|\x60[^\x60]+\x60|\$[^$\n]+\$|[+-]?\d+(?:(?:[.,]\d+)+)?(?:[ \u00a0]?(?:%|kg|km|mm|cm|ms|°C|kWh)(?![\p{L}\d]))?/gu;

function protectedTokens(text: string) {
  return [...text.matchAll(protectedPattern)].map(([token]) => token).sort();
}

export function hasSameProtectedTokens(source: string, target: string) {
  const a = protectedTokens(source);
  const b = protectedTokens(target);
  return a.length === b.length && a.every((item, index) => item === b[index]);
}
