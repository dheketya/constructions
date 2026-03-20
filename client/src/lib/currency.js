/**
 * Format amount in USD
 */
export function formatUSD(number) {
  return `$${Number(number || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Format amount in Khmer Riel
 */
export function formatKHR(number) {
  return `៛${Number(number || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

/**
 * Default currency formatter (USD)
 */
export function formatCurrency(number) {
  return formatUSD(number);
}
