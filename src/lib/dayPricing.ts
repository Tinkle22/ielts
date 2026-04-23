export const BASE_DAILY_PRICE = 2
export const MIN_STUDY_DAYS = 1
export const MAX_STUDY_DAYS = 30

export type DayPricingBreakdown = {
  selectedDays: number
  basePrice: number
  discountRate: number
  discountPercentage: number
  discountAmount: number
  finalPrice: number
  effectiveDailyPrice: number
}

const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100

export const getDiscountRateForDays = (days: number) => {
  if (days <= 3) return 0
  if (days <= 7) return 0.1
  if (days <= 14) return 0.2
  if (days <= 21) return 0.25
  return 0.3
}

export const calculateDayPricing = (days: number): DayPricingBreakdown => {
  const normalizedDays = Math.max(MIN_STUDY_DAYS, Math.min(MAX_STUDY_DAYS, Math.round(days)))
  const discountRate = getDiscountRateForDays(normalizedDays)
  const basePrice = roundMoney(normalizedDays * BASE_DAILY_PRICE)
  const discountAmount = roundMoney(basePrice * discountRate)
  const finalPrice = roundMoney(basePrice - discountAmount)
  const effectiveDailyPrice = roundMoney(finalPrice / normalizedDays)

  return {
    selectedDays: normalizedDays,
    basePrice,
    discountRate,
    discountPercentage: Math.round(discountRate * 100),
    discountAmount,
    finalPrice,
    effectiveDailyPrice,
  }
}

export const formatUsd = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)

export const computeExpiryDate = (purchaseDate: Date, selectedDays: number) => {
  const expiryDate = new Date(purchaseDate)
  expiryDate.setDate(expiryDate.getDate() + Math.max(MIN_STUDY_DAYS, Math.round(selectedDays)))
  return expiryDate
}

