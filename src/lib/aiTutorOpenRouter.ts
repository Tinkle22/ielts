/* eslint-disable @typescript-eslint/no-explicit-any */
import { getCurrentTutorDayNumber } from '@/lib/aiTutor'

export type TutorTaskItem = {
  id: string
  title: string
}

export type TutorPlanDay = {
  day: number
  focus: string
  speaking_tasks: TutorTaskItem[]
  writing_tasks: TutorTaskItem[]
  checkpoint: string
  mini_tip: string
  encouragement: string
}

export type TutorPlanJson = {
  title: string
  summary: string
  priority_areas: string[]
  current_estimated_band: number | null
  target_band: string | null
  urgency_level: 'low' | 'medium' | 'high'
  recommended_intensity: 'light' | 'balanced' | 'intensive'
  daily_plan: TutorPlanDay[]
  progress: Record<string, { completed_task_ids: string[] }>
}

type OpenRouterResponse = {
  choices?: Array<{ message?: { content?: string } }>
}

type GeneratePlanInput = {
  planDays: number
  targetBand: string | null
  currentEstimatedBand: number | null
  examDate: string | null
  dailyStudyTime: number | null
  preferredFocus: string | null
  weaknesses: string[]
  recentSpeakingSummary: string
  recentWritingSummary: string
}

type TutorChatInput = {
  mode: 'follow_up' | 'explain_weakness' | 'revise_today_tasks' | 'guided_lecture'
  message: string
  plan: TutorPlanJson | null
  todayDayNumber: number
  weaknesses: string[]
  currentEstimatedBand: number | null
  targetBand: string | null
  contextSummary?: string | null
}

export const AI_TUTOR_ASSESSMENT_QUESTIONS = [
  {
    key: 'target_band',
    prompt: 'What IELTS band are you aiming for?',
  },
  {
    key: 'exam_date',
    prompt: 'When is your IELTS exam date?',
  },
  {
    key: 'main_skill_struggle',
    prompt: 'Which area do you struggle with most: Speaking, Writing, or both?',
  },
  {
    key: 'speaking_weakness',
    prompt:
      'What is hardest for you in Speaking right now: fluency, vocabulary, pronunciation, confidence, or extending answers?',
  },
  {
    key: 'writing_weakness',
    prompt:
      'What is hardest for you in Writing right now: grammar, coherence, ideas, vocabulary, or task response?',
  },
  {
    key: 'daily_study_time',
    prompt: 'How much time can you study each day (in minutes)?',
  },
  {
    key: 'taken_ielts_before',
    prompt: 'Have you taken IELTS before?',
  },
  {
    key: 'preferred_focus',
    prompt: 'Do you want a balanced plan, or to focus on your weakest skill first?',
  },
] as const

const parseModelJson = (content: string) => {
  try {
    return JSON.parse(content)
  } catch {
    const trimmed = content.trim()
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)
    const candidate = fenced?.[1] ?? trimmed
    const firstBrace = candidate.indexOf('{')
    const lastBrace = candidate.lastIndexOf('}')
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      const slice = candidate.slice(firstBrace, lastBrace + 1)
      return JSON.parse(slice)
    }
    throw new Error('Invalid JSON response from AI Tutor model')
  }
}

const safeString = (value: unknown, fallback: string) =>
  typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback

const toBandNumber = (value: unknown) => {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return null
  return Number(Math.max(0, Math.min(9, numeric)).toFixed(1))
}

const normalizeTaskArray = (items: unknown, prefix: string) => {
  if (!Array.isArray(items)) return []
  return items
    .map((item, index) => {
      if (typeof item === 'string') {
        return {
          id: `${prefix}-${index + 1}`,
          title: item.trim(),
        }
      }
      if (item && typeof item === 'object') {
        const taskItem = item as { id?: unknown; title?: unknown; task?: unknown }
        const title = safeString(taskItem.title ?? taskItem.task, '')
        if (!title) return null
        return {
          id: safeString(taskItem.id, `${prefix}-${index + 1}`),
          title,
        }
      }
      return null
    })
    .filter((item): item is TutorTaskItem => Boolean(item && item.title))
}

const normalizePlanJson = (rawPlan: any, planDays: number, fallback: TutorPlanJson): TutorPlanJson => {
  if (!rawPlan || typeof rawPlan !== 'object') return fallback

  const dailyPlanRaw = Array.isArray(rawPlan.daily_plan) ? rawPlan.daily_plan : []
  const normalizedDailyPlan: TutorPlanDay[] = dailyPlanRaw
    .map((day: any, index: number) => {
      const speakingTasks = normalizeTaskArray(day?.speaking_tasks, `d${index + 1}-s`)
      const writingTasks = normalizeTaskArray(day?.writing_tasks, `d${index + 1}-w`)
      return {
        day: Number.isInteger(day?.day) ? Number(day.day) : index + 1,
        focus: safeString(day?.focus, 'Targeted IELTS improvement'),
        speaking_tasks: speakingTasks,
        writing_tasks: writingTasks,
        checkpoint: safeString(day?.checkpoint, 'Review your mistakes and improvements.'),
        mini_tip: safeString(day?.mini_tip, 'Stay concise and clear in every response.'),
        encouragement: safeString(day?.encouragement, 'You are making progress every day.'),
      }
    })
    .slice(0, planDays)

  if (normalizedDailyPlan.length === 0) return fallback

  return {
    title: safeString(rawPlan.title, fallback.title),
    summary: safeString(rawPlan.summary, fallback.summary),
    priority_areas: Array.isArray(rawPlan.priority_areas)
      ? rawPlan.priority_areas.map((item: unknown) => safeString(item, '')).filter(Boolean).slice(0, 6)
      : fallback.priority_areas,
    current_estimated_band: toBandNumber(rawPlan.current_estimated_band) ?? fallback.current_estimated_band,
    target_band: safeString(rawPlan.target_band, fallback.target_band ?? ''),
    urgency_level: ['low', 'medium', 'high'].includes(rawPlan.urgency_level)
      ? rawPlan.urgency_level
      : fallback.urgency_level,
    recommended_intensity: ['light', 'balanced', 'intensive'].includes(rawPlan.recommended_intensity)
      ? rawPlan.recommended_intensity
      : fallback.recommended_intensity,
    daily_plan: normalizedDailyPlan,
    progress: rawPlan.progress && typeof rawPlan.progress === 'object' ? rawPlan.progress : {},
  }
}

const buildFallbackPlan = (input: GeneratePlanInput): TutorPlanJson => {
  const planDays = Math.max(7, Math.min(30, input.planDays))
  const weaknesses = input.weaknesses.length > 0 ? input.weaknesses : ['speaking fluency', 'writing coherence']
  const isIntensive = planDays <= 7
  const isBalanced = planDays >= 14 && planDays < 30
  const title = isIntensive
    ? '7-Day IELTS Crash Improvement Plan'
    : isBalanced
    ? 'Focused IELTS Improvement Plan'
    : '30-Day Progressive IELTS Growth Plan'

  const dailyPlan: TutorPlanDay[] = Array.from({ length: planDays }).map((_, index) => {
    const day = index + 1
    const speakingFocus = weaknesses[index % weaknesses.length] || 'speaking fluency'
    const writingFocus = weaknesses[(index + 1) % weaknesses.length] || 'writing coherence'
    return {
      day,
      focus: `Strengthen ${speakingFocus} and ${writingFocus}`,
      speaking_tasks: [
        {
          id: `d${day}-s1`,
          title: `Speaking Part 1 drill: answer 6 short questions with clear ideas (${speakingFocus})`,
        },
        {
          id: `d${day}-s2`,
          title: `Speaking Part 2 practice: speak for 2 minutes and self-review filler words`,
        },
      ],
      writing_tasks: [
        {
          id: `d${day}-w1`,
          title: `Write one Task 2 introduction + outline focused on ${writingFocus}`,
        },
        {
          id: `d${day}-w2`,
          title: 'Edit one paragraph for grammar and cohesion using your previous feedback',
        },
      ],
      checkpoint:
        day % 3 === 0
          ? 'Checkpoint: compare today with Day 1 and note two improvements.'
          : 'Quick review: list one speaking and one writing mistake to avoid tomorrow.',
      mini_tip:
        day % 2 === 0
          ? 'Use one high-quality example to support each main idea.'
          : 'Pause briefly before answering to organize your thoughts.',
      encouragement:
        isIntensive && day <= 3
          ? 'Stay focused. Short, high-quality sessions will raise your score quickly.'
          : 'Consistency beats perfection. You are building exam-ready habits.',
    }
  })

  return {
    title,
    summary:
      'A practical IELTS Speaking and Writing plan designed around your weak areas and available study time.',
    priority_areas: weaknesses.slice(0, 5),
    current_estimated_band: input.currentEstimatedBand,
    target_band: input.targetBand,
    urgency_level: input.examDate ? 'high' : 'medium',
    recommended_intensity: isIntensive ? 'intensive' : isBalanced ? 'balanced' : 'light',
    daily_plan: dailyPlan,
    progress: {},
  }
}

const callOpenRouter = async (systemPrompt: string, userPrompt: string, expectJson: boolean) => {
  if (!process.env.OPENROUTER_API_KEY) {
    throw new Error('OPENROUTER_API_KEY is not defined')
  }

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://ielts-coach.app',
      'X-Title': 'IELTS AI Tutor',
    },
    body: JSON.stringify({
      model: 'openai/gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.4,
      ...(expectJson ? { response_format: { type: 'json_object' } } : {}),
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`OpenRouter request failed: ${response.status} - ${errorText}`)
  }

  const payload = (await response.json()) as OpenRouterResponse
  const content = payload.choices?.[0]?.message?.content
  if (!content) {
    throw new Error('No model content returned')
  }
  return content
}

export const generateTutorPlan = async (input: GeneratePlanInput): Promise<TutorPlanJson> => {
  const fallbackPlan = buildFallbackPlan(input)
  const systemPrompt = `You are a premium IELTS tutor for Speaking and Writing only.
Act as a structured personal study coach.
Rules:
- Do not include Reading or Listening tasks.
- Be practical, supportive, and concise.
- Adapt plan intensity based on plan days:
  - 7 days: high-impact weaknesses only, concise tasks, exam readiness.
  - 14 days: balanced practice and correction with checkpoints.
  - 30 days: progressive skill building with spaced revision.
- Return valid JSON only.`

  const userPrompt = `Create a personalized IELTS tutor plan.

Input:
- Plan days: ${input.planDays}
- Target band: ${input.targetBand ?? 'Unknown'}
- Current estimated band: ${input.currentEstimatedBand ?? 'Unknown'}
- Exam date: ${input.examDate ?? 'Unknown'}
- Daily study time (minutes): ${input.dailyStudyTime ?? 'Unknown'}
- Preferred focus: ${input.preferredFocus ?? 'Unknown'}
- Main weaknesses: ${input.weaknesses.join(', ') || 'Unknown'}
- Recent speaking summary: ${input.recentSpeakingSummary}
- Recent writing summary: ${input.recentWritingSummary}

Return JSON with this structure:
{
  "title": "string",
  "summary": "string",
  "priority_areas": ["string"],
  "current_estimated_band": 0,
  "target_band": "string",
  "urgency_level": "low|medium|high",
  "recommended_intensity": "light|balanced|intensive",
  "daily_plan": [
    {
      "day": 1,
      "focus": "string",
      "speaking_tasks": [{ "id": "d1-s1", "title": "string" }],
      "writing_tasks": [{ "id": "d1-w1", "title": "string" }],
      "checkpoint": "string",
      "mini_tip": "string",
      "encouragement": "string"
    }
  ],
  "progress": {}
}`

  try {
    const content = await callOpenRouter(systemPrompt, userPrompt, true)
    const parsed = parseModelJson(content)
    return normalizePlanJson(parsed, input.planDays, fallbackPlan)
  } catch (error) {
    console.error('generateTutorPlan fallback triggered:', error)
    return fallbackPlan
  }
}

export const generateTutorChatReply = async (
  input: TutorChatInput
): Promise<{ reply: string; updatedTodayTasks?: TutorTaskItem[] }> => {
  const todayPlan =
    input.plan?.daily_plan.find((day) => day.day === input.todayDayNumber) ?? input.plan?.daily_plan[0] ?? null

  const systemPrompt = `You are an IELTS tutor coach for Speaking and Writing only.
Style:
- warm, practical, and structured
- explain why advice matters
- no robotic tone
- no Reading/Listening content
- when mode is guided_lecture, teach like a mini live lecture:
  1) explain one core concept clearly
  2) give one short example
  3) give one learner practice prompt
  4) ask one direct follow-up question

If mode is revise_today_tasks, return valid JSON:
{
  "reply": "string",
  "updated_today_tasks": [{ "id": "string", "title": "string" }]
}

For other modes, return plain text only.`

  const userPrompt = `Mode: ${input.mode}
User message: ${input.message}
Current estimated band: ${input.currentEstimatedBand ?? 'Unknown'}
Target band: ${input.targetBand ?? 'Unknown'}
Main weaknesses: ${input.weaknesses.join(', ') || 'Unknown'}
Today's plan focus: ${todayPlan?.focus ?? 'Not available'}
Today's speaking tasks: ${todayPlan?.speaking_tasks.map((task) => task.title).join(' | ') ?? 'Not available'}
Today's writing tasks: ${todayPlan?.writing_tasks.map((task) => task.title).join(' | ') ?? 'Not available'}
Recent lesson context: ${input.contextSummary ?? 'No prior context.'}

Give a concise coaching response.`

  if (input.mode === 'revise_today_tasks') {
    try {
      const content = await callOpenRouter(systemPrompt, userPrompt, true)
      const parsed = parseModelJson(content) as { reply?: unknown; updated_today_tasks?: unknown[] }
      return {
        reply: safeString(parsed.reply, "I updated your tasks to match today's focus."),
        updatedTodayTasks: normalizeTaskArray(parsed.updated_today_tasks, `d${input.todayDayNumber}-r`),
      }
    } catch (error) {
      console.error('generateTutorChatReply revise_today_tasks fallback:', error)
      return {
        reply: 'Today, focus on quality over quantity. Complete one speaking drill and one writing coherence drill carefully.',
      }
    }
  }

  try {
    const content = await callOpenRouter(systemPrompt, userPrompt, false)
    return { reply: safeString(content, "Let's keep today focused and practical.") }
  } catch (error) {
    console.error('generateTutorChatReply fallback:', error)
    return {
      reply:
        input.mode === 'guided_lecture'
          ? 'Mini lecture: To raise your band quickly, answer in a clear structure: point, reason, example. Example: "I prefer studying in the morning because I focus better, for example I finish writing tasks faster." Practice now: answer one Part 2 prompt for 60 seconds using that structure. What is your answer?'
          : input.mode === 'explain_weakness'
          ? 'Your weakness is reducing clarity. To improve, slow down, use simpler structure, and support ideas with one clear example.'
          : 'You are on track. Focus on one speaking task and one writing task today, then review your mistakes before finishing.',
    }
  }
}

export const summarizeRecentPerformance = (speakingRows: any[], writingRows: any[]) => {
  const speakingSummary =
    speakingRows.length > 0
      ? speakingRows
          .slice(0, 3)
          .map(
            (row) =>
              `overall=${row.overall_band}, fluency=${row.fluency}, pronunciation=${row.pronunciation}, grammar=${row.grammar}, vocabulary=${row.vocabulary}`
          )
          .join(' || ')
      : 'No recent speaking submissions.'

  const writingSummary =
    writingRows.length > 0
      ? writingRows
          .slice(0, 3)
          .map(
            (row) =>
              `overall=${row.overall_band}, task_response=${row.task_response}, coherence=${row.coherence_cohesion}, lexical=${row.lexical_resource}, grammar=${row.grammar_accuracy}`
          )
          .join(' || ')
      : 'No recent writing submissions.'

  return { speakingSummary, writingSummary }
}

export const inferWeaknessesFromSubmissions = (speakingRows: any[], writingRows: any[]) => {
  const weaknesses: string[] = []

  if (speakingRows.length > 0) {
    const latest = speakingRows[0]
    if (Number(latest.fluency) < 6.5) weaknesses.push('speaking fluency')
    if (Number(latest.pronunciation) < 6.5) weaknesses.push('speaking pronunciation')
    if (Number(latest.vocabulary) < 6.5) weaknesses.push('speaking vocabulary range')
  }

  if (writingRows.length > 0) {
    const latest = writingRows[0]
    if (Number(latest.grammar_accuracy) < 6.5) weaknesses.push('writing grammar accuracy')
    if (Number(latest.coherence_cohesion) < 6.5) weaknesses.push('writing coherence and cohesion')
    if (Number(latest.task_response) < 6.5) weaknesses.push('writing task response')
  }

  return Array.from(new Set(weaknesses))
}

export const estimateBandFromSubmissions = (speakingRows: any[], writingRows: any[]) => {
  const speakingScore = speakingRows.length > 0 ? Number(speakingRows[0].overall_band) : null
  const writingScore = writingRows.length > 0 ? Number(writingRows[0].overall_band) : null

  if (speakingScore && writingScore) return Number(((speakingScore + writingScore) / 2).toFixed(1))
  if (speakingScore) return Number(speakingScore.toFixed(1))
  if (writingScore) return Number(writingScore.toFixed(1))
  return null
}

export const deriveUrgencyAndIntensity = (
  examDate: string | null | undefined,
  planDays: number,
  dailyStudyTime: number | null | undefined
) => {
  const today = new Date()
  const parsedExam = examDate ? new Date(examDate) : null
  const daysToExam =
    parsedExam && !Number.isNaN(parsedExam.getTime())
      ? Math.ceil((parsedExam.getTime() - today.getTime()) / (24 * 60 * 60 * 1000))
      : null

  let urgency: 'low' | 'medium' | 'high' = 'medium'
  if (daysToExam !== null && daysToExam <= 14) urgency = 'high'
  else if (daysToExam !== null && daysToExam > 45) urgency = 'low'

  let intensity: 'light' | 'balanced' | 'intensive' = 'balanced'
  if (planDays <= 7) intensity = 'intensive'
  else if (planDays >= 30 && (dailyStudyTime ?? 0) < 60) intensity = 'light'

  return { urgency, intensity, daysToExam }
}

export const getTodayTasksFromPlan = (
  plan: TutorPlanJson | null,
  purchaseDate: string | null | undefined,
  planDays: number | null | undefined
) => {
  if (!plan || !Array.isArray(plan.daily_plan) || plan.daily_plan.length === 0) return null
  const dayNumber = getCurrentTutorDayNumber(purchaseDate, planDays)
  const todayPlan = plan.daily_plan.find((day) => day.day === dayNumber) ?? plan.daily_plan[0]
  return { dayNumber, todayPlan }
}
