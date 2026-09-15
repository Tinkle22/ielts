import { AIError, generateText, logAIError, parseAiJson } from './ai.ts'

export type AdaptConversationTurn = {
  question: string
  answer: string
}

type AdaptQuestionContext = {
  currentQuestion?: string
  history?: AdaptConversationTurn[]
}

const toBand = (value: unknown): number | null => {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return null
  return Math.max(0, Math.min(9, numeric))
}

const toStringArray = (value: unknown): string[] => {
  if (!Array.isArray(value)) return []
  return value.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean)
}

const toAnnotations = (value: unknown) => {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => {
      if (!item || typeof item !== 'object') return null
      const record = item as Record<string, unknown>
      const text = typeof record.text === 'string' ? record.text.trim() : ''
      if (!text) return null
      return {
        text,
        type: typeof record.type === 'string' ? record.type : 'grammar',
        suggestion: typeof record.suggestion === 'string' ? record.suggestion : '',
        explanation: typeof record.explanation === 'string' ? record.explanation : '',
      }
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
}

const requireBand = (value: unknown): number => {
  const band = toBand(value)
  if (band === null) throw new AIError('MALFORMED_RESPONSE')
  return band
}

export async function evaluateEssay(essayText: string, targetBand: string, prompt?: string) {
  const systemPrompt = `You are an official IELTS examiner.
Evaluate IELTS Writing Task 2 essays using the official IELTS band descriptors.
Be strict but fair.
Do NOT inflate scores.
Base your judgment only on the provided essay and the prompt (if given).`

  const userPrompt = `Candidate target band: ${targetBand}
${prompt ? `\nPrompt/Question:\n"""\n${prompt}\n"""\n` : ''}
Evaluate the following IELTS Writing Task 2 essay.

Return your evaluation STRICTLY in valid JSON with the following structure:

{
  "overall_band": number,
  "task_response": number,
  "coherence_cohesion": number,
  "lexical_resource": number,
  "grammar_accuracy": number,
  "strengths": string[],
  "improvements": string[],
  "band_7_sample": string,
  "annotations": {
    "text": string,
    "type": "grammar" | "vocabulary" | "coherence" | "task_response",
    "suggestion": string,
    "explanation": string
  }[]
}

Essay:
"""
${essayText}
"""

⚠️ No extra text. JSON only.`

  try {
    const content = await generateText({
      system: systemPrompt,
      user: userPrompt,
      temperature: 0.2,
      json: true,
    })
    const raw = parseAiJson(content) as Record<string, unknown>
    if (!raw || typeof raw !== 'object') throw new AIError('MALFORMED_RESPONSE')
    return {
      overall_band: requireBand(raw.overall_band),
      task_response: toBand(raw.task_response) ?? requireBand(raw.overall_band),
      coherence_cohesion: toBand(raw.coherence_cohesion) ?? requireBand(raw.overall_band),
      lexical_resource: toBand(raw.lexical_resource) ?? requireBand(raw.overall_band),
      grammar_accuracy: toBand(raw.grammar_accuracy) ?? requireBand(raw.overall_band),
      strengths: toStringArray(raw.strengths),
      improvements: toStringArray(raw.improvements),
      band_7_sample: typeof raw.band_7_sample === 'string' ? raw.band_7_sample : '',
      annotations: toAnnotations(raw.annotations),
    }
  } catch (error) {
    logAIError('Writing evaluation failed', error)
    throw error instanceof AIError ? error : new AIError('PROVIDER_UNAVAILABLE')
  }
}

export async function evaluateSpeaking(
  transcript: string,
  targetBand: string,
  topic?: string,
  part?: string,
) {
  let partContext = ''
  if (part === 'all' || part === 'full') {
    partContext = 'You are evaluating a FULL IELTS Speaking Mock Test (Parts 1, 2, and 3).'
  } else if (part) {
    partContext = `You are evaluating IELTS Speaking Part ${part}.`
  }

  const systemPrompt = `You are an official IELTS speaking examiner.
${partContext}
Evaluate the candidate's transcript strictly using IELTS band descriptors.
Identify specific errors or areas for improvement in Grammar, Vocabulary, Pronunciation, and Fluency.
For each issue, extract the exact text segment from the transcript and provide a specific suggestion (correction) and explanation.
Return ONLY a JSON object in the exact format specified.`

  const userPrompt = `Candidate target band: ${targetBand}
${topic ? `\nTopic/Question:\n"""\n${topic}\n"""\n` : ''}
Evaluate the following IELTS Speaking transcript.

Return your evaluation STRICTLY in valid JSON with the following structure:
{
  "overall_band": number,
  "fluency": number,
  "pronunciation": number,
  "grammar": number,
  "vocabulary": number,
  "strengths": string[],
  "improvements": string[],
  "annotations": {
    "text": string, // Exact text from transcript
    "type": "grammar" | "vocabulary" | "pronunciation" | "fluency",
    "suggestion": string, // Corrected version or better alternative
    "explanation": string // Why this change is needed
  }[]
}

Candidate transcript:
"""
${transcript}
"""

⚠️ No extra text. JSON only.`

  try {
    const content = await generateText({
      system: systemPrompt,
      user: userPrompt,
      temperature: 0.2,
      json: true,
    })
    const raw = parseAiJson(content) as Record<string, unknown>
    if (!raw || typeof raw !== 'object') throw new AIError('MALFORMED_RESPONSE')
    return {
      overall_band: requireBand(raw.overall_band),
      fluency: toBand(raw.fluency) ?? requireBand(raw.overall_band),
      pronunciation: toBand(raw.pronunciation) ?? requireBand(raw.overall_band),
      grammar: toBand(raw.grammar) ?? requireBand(raw.overall_band),
      vocabulary: toBand(raw.vocabulary) ?? requireBand(raw.overall_band),
      strengths: toStringArray(raw.strengths),
      improvements: toStringArray(raw.improvements),
      annotations: toAnnotations(raw.annotations),
    }
  } catch (error) {
    logAIError('Speaking evaluation failed', error)
    throw error instanceof AIError ? error : new AIError('PROVIDER_UNAVAILABLE')
  }
}

const sanitizeAdaptedQuestion = (content: string, fallbackQuestion: string): string => {
  const cleaned = content
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/^adapted question:\s*/i, '')
    .trim()
  if (!cleaned) return fallbackQuestion
  const firstNonEmptyLine = cleaned
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length > 0)
  return firstNonEmptyLine || fallbackQuestion
}

export async function adaptQuestion(
  currentAnswer: string,
  nextQuestion: string,
  part: number,
  topic?: string,
  context?: AdaptQuestionContext,
): Promise<string> {
  const safeCurrentAnswer = currentAnswer.trim()
  const safeNextQuestion = nextQuestion.trim()
  if (!safeCurrentAnswer || !safeNextQuestion) return nextQuestion

  const history = (context?.history ?? [])
    .filter((turn) => turn.question?.trim() || turn.answer?.trim())
    .slice(-4)

  const historyBlock = history.length
    ? history
        .map((turn, index) => {
          const question = turn.question?.trim() || '(No question captured)'
          const answer = turn.answer?.trim() || '(No answer captured)'
          return `Turn ${index + 1}\nExaminer question: ${question}\nCandidate answer: ${answer}`
        })
        .join('\n\n')
    : '(No previous turns available)'

  const currentQuestionBlock = context?.currentQuestion?.trim()
    ? context.currentQuestion.trim()
    : '(Current question unavailable)'

  const partContext = part
    ? `You are an IELTS speaking examiner conducting Part ${part} of the speaking test.`
    : 'You are an IELTS speaking examiner.'
  const topicContext = topic ? ` The current overarching topic is: ${topic}.` : ''

  const systemPrompt = `${partContext}${topicContext}
Your goal is to maintain a natural conversation flow while ensuring the candidate is asked the required questions.
You will receive recent conversation context, the most recent examiner question, the candidate's current answer, and the next scheduled question.
Adapt or rephrase the next scheduled question so it follows naturally from the candidate's response and prior context.
You must preserve the core intent of the next scheduled question.
Do not introduce new IELTS topics, do not skip required content, and do not ask multiple new questions.
Return ONLY one natural-language question string with no quotes, prefixes, bullets, or explanations.`

  const userPrompt = `Recent conversation context:
${historyBlock}

Most recent examiner question:
"""
${currentQuestionBlock}
"""

Candidate's latest answer:
"""
${safeCurrentAnswer}
"""

Next scheduled question:
"""
${safeNextQuestion}
"""

Adapted question:`

  try {
    const content = await generateText({
      system: systemPrompt,
      user: userPrompt,
      temperature: 0.7,
    })
    if (!content) return safeNextQuestion
    return sanitizeAdaptedQuestion(content, safeNextQuestion)
  } catch (error) {
    logAIError('AI Question Adaptation failed', error)
    return safeNextQuestion
  }
}

export { parseAiJson } from './ai.ts'
