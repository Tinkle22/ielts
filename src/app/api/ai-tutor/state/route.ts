import { NextResponse } from 'next/server'
import { AI_TUTOR_ASSESSMENT_QUESTIONS } from '@/lib/aiTutorOpenRouter'
import { getUtcDateKey } from '@/lib/aiTutor'
import {
  buildProgressSnapshot,
  getLatestTutorPlan,
  getTodayPlanSlice,
  getTutorBaseContext,
  getTutorProfileRow,
  normalizeTutorPlanJson,
  resolveTutorUsageForToday,
} from '@/app/api/ai-tutor/_utils'

export async function GET() {
  const contextResult = await getTutorBaseContext()
  if (!contextResult.ok) return contextResult.response

  const { context } = contextResult
  const { eligibility, subscription, supabase, user } = context

  const [profileRow, latestPlanRow] = await Promise.all([
    getTutorProfileRow(supabase, user.id),
    getLatestTutorPlan(supabase, user.id),
  ])

  const latestPlan = normalizeTutorPlanJson(latestPlanRow?.plan_json ?? null)
  const todaySlice = getTodayPlanSlice(latestPlan, subscription)
  const progress = buildProgressSnapshot(latestPlan)
  const todayProgressKey = todaySlice ? `${getUtcDateKey()}:day-${todaySlice.dayNumber}` : null
  const completedTaskIds =
    todayProgressKey && latestPlan?.progress?.[todayProgressKey]?.completed_task_ids
      ? latestPlan.progress[todayProgressKey].completed_task_ids
      : []

  if (!eligibility.eligible || !eligibility.selectedDays) {
    return NextResponse.json({
      eligibility,
      tokens: null,
      subscription: {
        selected_days: subscription?.selected_days ?? null,
        purchase_date: subscription?.purchase_date ?? null,
        expiry_date: subscription?.expiry_date ?? subscription?.end_date ?? null,
      },
      profile: profileRow,
      latestPlan: latestPlanRow
        ? {
            id: latestPlanRow.id,
            title: latestPlanRow.title,
            plan_days: latestPlanRow.plan_days,
            created_at: latestPlanRow.created_at,
          }
        : null,
      assessment: {
        started: Boolean(profileRow),
        completed: Boolean(profileRow && latestPlanRow),
        questions: AI_TUTOR_ASSESSMENT_QUESTIONS,
      },
      today: null,
      progress,
    })
  }

  const usageResult = await resolveTutorUsageForToday(supabase, user.id, eligibility.selectedDays)
  if (!usageResult.ok) return usageResult.response

  return NextResponse.json({
    eligibility,
    tokens: usageResult.usage,
    subscription: {
      selected_days: subscription?.selected_days ?? null,
      purchase_date: subscription?.purchase_date ?? null,
      expiry_date: subscription?.expiry_date ?? subscription?.end_date ?? null,
    },
    profile: profileRow,
    latestPlan: latestPlanRow
      ? {
          id: latestPlanRow.id,
          title: latestPlanRow.title,
          plan_days: latestPlanRow.plan_days,
          created_at: latestPlanRow.created_at,
          summary: latestPlan?.summary ?? null,
          priority_areas: latestPlan?.priority_areas ?? [],
        }
      : null,
    assessment: {
      started: Boolean(profileRow),
      completed: Boolean(profileRow && latestPlanRow),
      questions: AI_TUTOR_ASSESSMENT_QUESTIONS,
    },
    today: todaySlice
      ? {
          day_number: todaySlice.dayNumber,
          focus: todaySlice.dayPlan.focus,
          speaking_tasks: todaySlice.dayPlan.speaking_tasks,
          writing_tasks: todaySlice.dayPlan.writing_tasks,
          checkpoint: todaySlice.dayPlan.checkpoint,
          mini_tip: todaySlice.dayPlan.mini_tip,
          encouragement: todaySlice.dayPlan.encouragement,
          progress_key: todayProgressKey,
          completed_task_ids: completedTaskIds,
        }
      : null,
    progress,
  })
}
