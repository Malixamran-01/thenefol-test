/**
 * Orders whose coupon / member discount / Nefol coins cover the whole amount. There is nothing
 * to collect, so no payment gateway runs and the order is recorded as paid ("free of cost").
 */
export type FreeOrderMethod = 'coupon' | 'coins' | 'coupon+coins'

/** Payment method recorded for a ₹0 order, from what covered it. */
export function freeOrderPaymentMethod(discountRupees: number, coinsUsed: number): FreeOrderMethod {
  const hasDiscount = Number(discountRupees) > 0
  const hasCoins = Number(coinsUsed) > 0
  if (hasDiscount && hasCoins) return 'coupon+coins'
  if (hasCoins) return 'coins'
  return 'coupon'
}
