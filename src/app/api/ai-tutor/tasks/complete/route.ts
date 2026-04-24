import { NextResponse } from 'next/server'
import { getCurrentTutorDayNumber, getUtcDateKey } from '@/lib/aiTutor'
import { TutorPlanJson } from '@/lib/aiTutorOpenRouter'
import {
  buildProgressSnapshot,
  getLatestTutorPlan,
  getTutorBaseContext,
  ineligibleResponse,
  normalizeTutorPlanJson,
} from '@/app/api/ai-tutor/_utils'

type TaskCompletionBody = {
  dayNumber?: number
  taskId?: string
  completed?: boolean
}

export async function POST(request: Request) {
  const contextResult = await getTutorBaseContext()
  if (!contextResult.ok) return contextResult.response

  const { context } = contextResult
  const { eligibility, supabase, user, subscription } = context
  if (!eligibility.eligible || !eligibility.selectedDays) return ineligibleResponse(eligibility)

  const body = (await request.json().catch(() => null)) as TaskCompletionBody | null
  const dayNumber = Number.isInteger(body?.dayNumber) ? Number(body?.dayNumber) : null
  const taskId = typeof body?.taskId === 'string' ? body.taskId.trim() : ''
  const completed = body?.completed !== false

  if (!dayNumber || dayNumber < 1 || dayNumber > eligibility.selectedDays) {
    return NextResponse.json({ error: 'Invalid day number.' }, { status: 400 })
  }
  if (!taskId) {
    return NextResponse.json({ error: 'Task id is required.' }, { status: 400 })
  }

  const latestPlanRow = await getLatestTutorPlan(supabase, user.id)
  if (!latestPlanRow) {
    return NextResponse.json({ error: 'No AI Tutor plan found.' }, { status: 404 })
  }

  const plan = normalizeTutorPlanJson(latestPlanRow.plan_json)
  if (!plan) {
    return NextResponse.json({ error: 'Invalid tutor plan state.' }, { status: 500 })
  }

  const todayDateKey = getUtcDateKey()
  const progressKey = `${todayDateKey}:day-${dayNumber}`
  const currentEntry = plan.progress?.[progressKey] ?? { completed_task_ids: [] }
  const currentIds = Array.isArray(currentEntry.completed_task_ids)
    ? currentEntry.completed_task_ids.filter((id) => typeof id === 'string')
    : []

  const nextIds = completed
    ? Array.from(new Set([...currentIds, taskId]))
    : currentIds.filter((id) => id !== taskId)

  const nextPlan: TutorPlanJson = {
    ...plan,
    progress: {
      ...(plan.progress ?? {}),
      [progressKey]: {
        completed_task_ids: nextIds,
      },
    },
  }

  const { error: updateError } = await supabase
    .from('ai_tutor_plans')
    .update({ plan_json: nextPlan })
    .eq('id', latestPlanRow.id)
    .eq('user_id', user.id)

  if (updateError) {
    console.error('Failed updating AI tutor task completion:', updateError)
    return NextResponse.json({ error: 'Failed to save task completion.' }, { status: 500 })
  }

  const progressSnapshot = buildProgressSnapshot(nextPlan)
  const todayDayNumber = getCurrentTutorDayNumber(subscription?.purchase_date, eligibility.selectedDays)

  return NextResponse.json({
    success: true,
    day_number: dayNumber,
    today_day_number: todayDayNumber,
    progress: progressSnapshot,
    progress_key: progressKey,
    completed_task_ids: nextIds,
  })
}

