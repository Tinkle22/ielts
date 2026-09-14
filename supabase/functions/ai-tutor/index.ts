import {
  AI_TUTOR_ASSESSMENT_QUESTIONS,
  consumeTutorTokens,
  generateTutorChatReply,
  generateTutorPlan,
  getActiveTutorSubscription,
  getCurrentTutorDayNumber,
  getOrCreateTutorDailyUsage,
  getTutorEligibility,
  getUtcDateKey,
  normalizeTutorPlanJson,
  TUTOR_TOKEN_COST,
  type TutorPlanJson,
} from '../_shared/aiTutor.ts'
import { errorResponse, handleCors, jsonResponse } from '../_shared/cors.ts'
import { handleAIError, isAIError, logAIError } from '../_shared/ai.ts'
import { clientIp, rateLimit } from '../_shared/rateLimit.ts'
import { requireUser } from '../_shared/supabase.ts'

Deno.serve(async (req) => {
  const cors = handleCors(req)
  if (cors) return cors

  const auth = await requireUser(req)
  if (!auth.ok) return auth.response

  const ip = clientIp(req)
  if (!rateLimit(`ai-tutor:${auth.user.id}:${ip}`, 60)) {
    return errorResponse('Rate limit exceeded', 429)
  }

  const url = new URL(req.url)
  const action =
    url.searchParams.get('action') ||
    (req.method === 'GET' ? 'state' : ((await req.clone().json().catch(() => ({}))) as { action?: string }).action) ||
    'state'

  try {
    const [{ data: profile }, activeSubResult] = await Promise.all([
      auth.supabase.from('profiles').select('target_band').eq('id', auth.user.id).maybeSingle(),
      getActiveTutorSubscription(auth.supabase, auth.user.id),
    ])

    if (activeSubResult.error) {
      return errorResponse('Failed to resolve subscription state.', 500)
    }

    const subscription = activeSubResult.data
    const eligibility = getTutorEligibility(subscription)

    const getTutorProfile = async () => {
      const { data } = await auth.supabase
        .from('ai_tutor_profiles')
        .select('*')
        .eq('user_id', auth.user.id)
        .maybeSingle()
      return data as Record<string, unknown> | null
    }

    const getLatestPlan = async () => {
      const { data } = await auth.supabase
        .from('ai_tutor_plans')
        .select('id, title, plan_days, plan_json, created_at')
        .eq('user_id', auth.user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      return data as {
        id: string
        title: string
        plan_days: number
        plan_json: TutorPlanJson
        created_at: string
      } | null
    }

    if (action === 'state' || req.method === 'GET') {
      const [profileRow, latestPlanRow] = await Promise.all([getTutorProfile(), getLatestPlan()])
      const latestPlan = normalizeTutorPlanJson(latestPlanRow?.plan_json ?? null)
      const dayNumber = getCurrentTutorDayNumber(subscription?.purchase_date, subscription?.selected_days)
      const dayPlan = latestPlan?.daily_plan?.find((d) => d.day === dayNumber) ?? latestPlan?.daily_plan?.[0]
      const todayProgressKey = dayPlan ? `${getUtcDateKey()}:day-${dayNumber}` : null
      const completedTaskIds =
        todayProgressKey && latestPlan?.progress?.[todayProgressKey]?.completed_task_ids
          ? latestPlan.progress[todayProgressKey].completed_task_ids
          : []

      let tokens = null
      if (eligibility.eligible && eligibility.selectedDays) {
        const usage = await getOrCreateTutorDailyUsage(auth.supabase, auth.user.id, eligibility.selectedDays)
        if (usage.ok) tokens = usage.usage
      }

      return jsonResponse({
        eligibility,
        tokens,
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
        today: dayPlan
          ? {
              day_number: dayNumber,
              focus: dayPlan.focus,
              speaking_tasks: dayPlan.speaking_tasks,
              writing_tasks: dayPlan.writing_tasks,
              checkpoint: dayPlan.checkpoint,
              mini_tip: dayPlan.mini_tip,
              encouragement: dayPlan.encouragement,
              progress_key: todayProgressKey,
              completed_task_ids: completedTaskIds,
            }
          : null,
        progress: {
          completedTasks: Object.values(latestPlan?.progress || {}).flatMap((v) => v.completed_task_ids || [])
            .length,
          totalTasks:
            latestPlan?.daily_plan?.reduce(
              (t, d) => t + d.speaking_tasks.length + d.writing_tasks.length,
              0,
            ) ?? 0,
        },
      })
    }

    if (!eligibility.eligible || !eligibility.selectedDays) {
      return jsonResponse(
        {
          error: 'AI Tutor is available on 7+ day plans.',
          code: 'AI_TUTOR_LOCKED',
          eligibility,
          message: 'Unlock AI Tutor with a 7+ day plan',
        },
        403,
      )
    }

    const body = await req.json().catch(() => ({})) as Record<string, unknown>

    if (action === 'assessment') {
      const step = Number(body.step ?? 0)
      const answer = typeof body.answer === 'string' ? body.answer.trim() : ''
      const draft = (body.assessmentDraft as Record<string, string>) || {}
      if (answer && AI_TUTOR_ASSESSMENT_QUESTIONS[step - 1]) {
        draft[AI_TUTOR_ASSESSMENT_QUESTIONS[step - 1].key] = answer
      }

      if (step >= AI_TUTOR_ASSESSMENT_QUESTIONS.length) {
        const strengths: string[] = []
        const weaknesses = [
          draft.speaking_weakness,
          draft.writing_weakness,
          draft.main_skill_struggle,
        ].filter(Boolean)

        await auth.supabase.from('ai_tutor_profiles').upsert({
          user_id: auth.user.id,
          target_band: draft.target_band || profile?.target_band || null,
          exam_date: draft.exam_date || null,
          daily_study_time: Number(draft.daily_study_time) || null,
          preferred_focus: draft.preferred_focus || null,
          strengths,
          weaknesses,
          assessment_json: draft,
          updated_at: new Date().toISOString(),
        })

        return jsonResponse({
          completed: true,
          draft,
          nextQuestion: null,
        })
      }

      return jsonResponse({
        completed: false,
        draft,
        nextQuestion: AI_TUTOR_ASSESSMENT_QUESTIONS[step],
        step,
      })
    }

    if (action === 'plan-generate') {
      const consume = await consumeTutorTokens(
        auth.supabase,
        auth.user.id,
        eligibility.selectedDays,
        TUTOR_TOKEN_COST.generate_plan,
      )
      if (!consume.ok) {
        return jsonResponse(
          { error: 'Daily tutor tokens exhausted', code: 'INSUFFICIENT_TOKENS', usage: consume.usage },
          403,
        )
      }

      const tutorProfile = await getTutorProfile()
      const planDays = eligibility.selectedDays
      const weaknesses = Array.isArray(tutorProfile?.weaknesses)
        ? (tutorProfile!.weaknesses as string[])
        : []

      const plan = await generateTutorPlan({
        planDays,
        targetBand: (tutorProfile?.target_band as string) || profile?.target_band || null,
        currentEstimatedBand: null,
        examDate: (tutorProfile?.exam_date as string) || null,
        dailyStudyTime: (tutorProfile?.daily_study_time as number) || null,
        preferredFocus: (tutorProfile?.preferred_focus as string) || null,
        weaknesses,
      })

      const { data: saved, error } = await auth.supabase
        .from('ai_tutor_plans')
        .insert({
          user_id: auth.user.id,
          title: plan.title,
          plan_days: planDays,
          plan_json: plan,
        })
        .select('id, title, plan_days, created_at')
        .single()

      if (error) return errorResponse('Failed to save plan', 500)
      return jsonResponse({ generated: true, plan: saved, tokens: consume.usage })
    }

    if (action === 'chat') {
      const mode = String(body.mode ?? '')
      const message = typeof body.message === 'string' ? body.message.trim() : ''
      if (!message) return errorResponse('Message is required.', 400)

      const costKey =
        mode === 'explain_weakness'
          ? 'explain_weakness'
          : mode === 'revise_today_tasks'
          ? 'revise_today_tasks'
          : mode === 'guided_lecture'
          ? 'guided_lecture'
          : 'follow_up'

      const consume = await consumeTutorTokens(
        auth.supabase,
        auth.user.id,
        eligibility.selectedDays,
        TUTOR_TOKEN_COST[costKey],
      )
      if (!consume.ok) {
        return jsonResponse(
          { error: 'Daily tutor tokens exhausted', code: 'INSUFFICIENT_TOKENS', usage: consume.usage },
          403,
        )
      }

      const tutorProfile = await getTutorProfile()
      const weaknesses = Array.isArray(tutorProfile?.weaknesses)
        ? (tutorProfile!.weaknesses as string[])
        : []

      const reply = await generateTutorChatReply({
        mode,
        message,
        targetBand: (tutorProfile?.target_band as string) || profile?.target_band || null,
        weaknesses,
        contextSummary: typeof body.contextSummary === 'string' ? body.contextSummary : null,
      })

      await auth.supabase.from('ai_tutor_sessions').insert({
        user_id: auth.user.id,
        mode,
        message,
        reply,
      })

      return jsonResponse({ mode, reply, tokens: consume.usage })
    }

    if (action === 'tasks-complete') {
      const dayNumber = Number(body.dayNumber)
      const taskId = String(body.taskId ?? '')
      const completed = body.completed !== false
      if (!dayNumber || !taskId) return errorResponse('dayNumber and taskId required', 400)

      const latest = await getLatestPlan()
      if (!latest) return errorResponse('No plan found', 404)
      const plan = normalizeTutorPlanJson(latest.plan_json)
      if (!plan) return errorResponse('Invalid plan', 500)

      const key = `${getUtcDateKey()}:day-${dayNumber}`
      const existing = new Set(plan.progress?.[key]?.completed_task_ids ?? [])
      if (completed) existing.add(taskId)
      else existing.delete(taskId)
      plan.progress = { ...plan.progress, [key]: { completed_task_ids: [...existing] } }

      const { error } = await auth.supabase
        .from('ai_tutor_plans')
        .update({ plan_json: plan })
        .eq('id', latest.id)
        .eq('user_id', auth.user.id)

      if (error) return errorResponse('Failed to update task', 500)
      return jsonResponse({ ok: true, progress: plan.progress[key] })
    }

    return errorResponse('Unsupported action', 400)
  } catch (error) {
    if (isAIError(error)) {
      logAIError('ai-tutor error', error)
      const mapped = handleAIError(error)
      return errorResponse(mapped.error, mapped.status, { code: mapped.code })
    }
    console.error('ai-tutor error', error)
    return errorResponse('Internal Server Error', 500)
  }
})
