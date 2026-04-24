import { describe, expect, it } from 'vitest'
import {
  getTutorDailyLimit,
  getTutorEligibility,
  getUtcDateKey,
  rebalanceTutorUsageToDailyLimit,
} from './aiTutor'

describe('aiTutor helpers', () => {
  it('maps daily tutor limits from selected day buckets', () => {
    expect(getTutorDailyLimit(7)).toBe(20)
    expect(getTutorDailyLimit(13)).toBe(20)
    expect(getTutorDailyLimit(14)).toBe(28)
    expect(getTutorDailyLimit(29)).toBe(28)
    expect(getTutorDailyLimit(30)).toBe(36)
  })

  it('returns eligible only for active 7+ day plans with valid future expiry', () => {
    const now = new Date('2026-04-23T10:00:00.000Z')
    const eligible = getTutorEligibility(
      {
        status: 'active',
        selected_days: 14,
        expiry_date: '2026-05-01T00:00:00.000Z',
      },
      now
    )
    expect(eligible.eligible).toBe(true)
    expect(eligible.reason).toBe('ELIGIBLE')

    const shortPlan = getTutorEligibility(
      {
        status: 'active',
        selected_days: 3,
        expiry_date: '2026-05-01T00:00:00.000Z',
      },
      now
    )
    expect(shortPlan.eligible).toBe(false)
    expect(shortPlan.reason).toBe('PLAN_TOO_SHORT')

    const expired = getTutorEligibility(
      {
        status: 'active',
        selected_days: 7,
        expiry_date: '2026-04-20T00:00:00.000Z',
      },
      now
    )
    expect(expired.eligible).toBe(false)
    expect(expired.reason).toBe('EXPIRED')
  })

  it('returns UTC date key in YYYY-MM-DD format', () => {
    const date = new Date('2026-04-23T23:59:59.000Z')
    expect(getUtcDateKey(date)).toBe('2026-04-23')
  })

  it('rebalances stale usage rows to the current daily limit', () => {
    const staleRow = {
      user_id: 'u1',
      date: '2026-04-23',
      daily_token_limit: 8,
      tokens_used: 2,
      tokens_remaining: 6,
    }

    const rebalanced = rebalanceTutorUsageToDailyLimit(staleRow, 28)
    expect(rebalanced.changed).toBe(true)
    expect(rebalanced.usage.daily_token_limit).toBe(28)
    expect(rebalanced.usage.tokens_used).toBe(2)
    expect(rebalanced.usage.tokens_remaining).toBe(26)
  })
})
