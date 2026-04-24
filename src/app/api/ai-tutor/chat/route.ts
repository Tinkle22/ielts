import { NextResponse } from 'next/server'
import { consumeTutorTokens, TUTOR_TOKEN_COST, TutorTokenAction } from '@/lib/aiTutor'
import {
  generateTutorChatReply,
  getTodayTasksFromPlan,
  inferWeaknessesFromSubmissions,
  TutorPlanJson,
  TutorTaskItem,
} from '@/lib/aiTutorOpenRouter'
import {
  getLatestTutorPlan,
  getTutorBaseContext,
  getTutorProfileRow,
  ineligibleResponse,
  mapTutorTokenExhaustedResponse,
  normalizeTutorPlanJson,
} from '@/app/api/ai-tutor/_utils'

type TutorChatMode = 'follow_up' | 'explain_weakness' | 'revise_today_tasks' | 'guided_lecture'

type TutorChatBody = {
  mode?: TutorChatMode
  message?: string
  context?: Record<string, unknown>
}

const isTutorChatMode = (value: unknown): value is TutorChatMode =>
  value === 'follow_up' ||
  value === 'explain_weakness' ||
  value === 'revise_today_tasks' ||
  value === 'guided_lecture'

const buildContextSummary = (context: Record<string, unknown> | undefined) => {
  if (!context) return null

  const lessonFocus = typeof context.lessonFocus === 'string' ? context.lessonFocus.trim() : ''
  const weakAreas = Array.isArray(context.weakAreas)
    ? context.weakAreas
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter(Boolean)
        .slice(0, 6)
    : []
  const history = Array.isArray(context.history)
    ? context.history
        .map((entry) => {
          if (!entry || typeof entry !== 'object') return null
          const role = (entry as { role?: unknown }).role
          const content = (entry as { content?: unknown }).content
          if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string') return null
          const normalizedContent = content.trim()
          if (!normalizedContent) return null
          return `${role}: ${normalizedContent}`
        })
        .filter((value): value is string => Boolean(value))
        .slice(-6)
    : []

  const parts = [
    lessonFocus ? `lesson_focus=${lessonFocus}` : '',
    weakAreas.length > 0 ? `weak_areas=${weakAreas.join(', ')}` : '',
    history.length > 0 ? `recent_history=${history.join(' || ')}` : '',
  ].filter(Boolean)

  return parts.length > 0 ? parts.join(' | ') : null
}

const splitRevisedTasks = (tasks: TutorTaskItem[]) => {
  const speaking_tasks: TutorTaskItem[] = []
  const writing_tasks: TutorTaskItem[] = []

  tasks.forEach((task, index) => {
    const normalizedTitle = task.title.toLowerCase()
    const isWriting = normalizedTitle.includes('write') || normalizedTitle.includes('task 2') || normalizedTitle.includes('essay')
    const item = { id: task.id || `r-${index + 1}`, title: task.title }
    if (isWriting) writing_tasks.push(item)
    else speaking_tasks.push(item)
  })

  return { speaking_tasks, writing_tasks }
}

export async function POST(request: Request) {
  const contextResult = await getTutorBaseContext()
  if (!contextResult.ok) return contextResult.response

  const { context } = contextResult
  const { eligibility, supabase, user, profile, subscription } = context
  if (!eligibility.eligible || !eligibility.selectedDays) return ineligibleResponse(eligibility)

  const body = (await request.json().catch(() => null)) as TutorChatBody | null
  const mode = body?.mode
  const message = typeof body?.message === 'string' ? body.message.trim() : ''

  if (!isTutorChatMode(mode)) {
    return NextResponse.json({ error: 'Invalid tutor chat mode.' }, { status: 400 })
  }
  if (!message) {
    return NextResponse.json({ error: 'Message is required.' }, { status: 400 })
  }

  const [latestPlanRow, profileRow, speakingResult, writingResult] = await Promise.all([
    getLatestTutorPlan(supabase, user.id),
    getTutorProfileRow(supabase, user.id),
    supabase
      .from('speaking_submissions')
      .select('overall_band, fluency, pronunciation, vocabulary, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(3),
    supabase
      .from('writing_submissions')
      .select('overall_band, task_response, coherence_cohesion, grammar_accuracy, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(3),
  ])

  const plan = normalizeTutorPlanJson(latestPlanRow?.plan_json ?? null)
  if (!plan) {
    return NextResponse.json({ error: 'No AI Tutor plan found. Generate your plan first.' }, { status: 400 })
  }

  const tokenAction: TutorTokenAction = mode === 'guided_lecture' ? 'follow_up' : mode
  const tokenResult = await consumeTutorTokens(supabase, user.id, TUTOR_TOKEN_COST[tokenAction], eligibility.selectedDays)
  if (!tokenResult.ok && tokenResult.error === 'INSUFFICIENT_TOKENS' && tokenResult.usage) {
    return mapTutorTokenExhaustedResponse(tokenResult.usage)
  }
  if (!tokenResult.ok) {
    return NextResponse.json({ error: 'Failed to consume tutor tokens.' }, { status: 500 })
  }

  const todaySlice = getTodayTasksFromPlan(plan, subscription?.purchase_date, eligibility.selectedDays)
  const inferredWeaknesses = inferWeaknessesFromSubmissions(speakingResult.data ?? [], writingResult.data ?? [])
  const profileWeaknesses = Array.isArray(profileRow?.main_weaknesses)
    ? profileRow.main_weaknesses
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter(Boolean)
    : []
  const weaknesses = Array.from(new Set([...profileWeaknesses, ...inferredWeaknesses])).slice(0, 8)

  const chatResponse = await generateTutorChatReply({
    mode,
    message,
    plan,
    todayDayNumber: todaySlice?.dayNumber ?? 1,
    weaknesses,
    currentEstimatedBand:
      typeof profileRow?.current_estimated_band === 'number' ? profileRow.current_estimated_band : null,
    targetBand:
      (typeof profileRow?.target_band === 'string' && profileRow.target_band) || profile?.target_band || null,
    contextSummary: buildContextSummary(body?.context),
  })

  let updatedPlan: TutorPlanJson = plan
  let revisedTodayTasks: TutorTaskItem[] | null = null

  if (mode === 'revise_today_tasks' && chatResponse.updatedTodayTasks && todaySlice) {
    revisedTodayTasks = chatResponse.updatedTodayTasks
    const split = splitRevisedTasks(revisedTodayTasks)
    updatedPlan = {
      ...plan,
      daily_plan: plan.daily_plan.map((day) =>
        day.day === todaySlice.dayNumber
          ? {
              ...day,
              speaking_tasks: split.speaking_tasks.length > 0 ? split.speaking_tasks : day.speaking_tasks,
              writing_tasks: split.writing_tasks.length > 0 ? split.writing_tasks : day.writing_tasks,
            }
          : day
      ),
    }

    const { error: updatePlanError } = await supabase
      .from('ai_tutor_plans')
      .update({ plan_json: updatedPlan })
      .eq('id', latestPlanRow?.id ?? '')
      .eq('user_id', user.id)

    if (updatePlanError) {
      console.error('Failed updating revised today tasks in ai_tutor_plans:', updatePlanError)
    }
  }

  const sessionResponseText = JSON.stringify({
    mode,
    reply: chatResponse.reply,
    revised_today_tasks: revisedTodayTasks,
  })
  const { error: sessionError } = await supabase.from('ai_tutor_sessions').insert({
    user_id: user.id,
    session_type: mode,
    prompt: message,
    response: sessionResponseText,
    token_cost: TUTOR_TOKEN_COST[tokenAction],
  })
  if (sessionError) {
    console.error('Failed writing ai_tutor_sessions chat entry:', sessionError)
  }

  const refreshedToday = getTodayTasksFromPlan(updatedPlan, subscription?.purchase_date, eligibility.selectedDays)
  return NextResponse.json({
    mode,
    reply: chatResponse.reply,
    tokens: tokenResult.usage,
    today:
      refreshedToday && refreshedToday.todayPlan
        ? {
            day_number: refreshedToday.dayNumber,
            focus: refreshedToday.todayPlan.focus,
            speaking_tasks: refreshedToday.todayPlan.speaking_tasks,
            writing_tasks: refreshedToday.todayPlan.writing_tasks,
            checkpoint: refreshedToday.todayPlan.checkpoint,
            mini_tip: refreshedToday.todayPlan.mini_tip,
            encouragement: refreshedToday.todayPlan.encouragement,
          }
        : null,
  })
}
