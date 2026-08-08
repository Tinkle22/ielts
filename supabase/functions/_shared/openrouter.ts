export type AdaptConversationTurn = {
  question: string
  answer: string
}

type AdaptQuestionContext = {
  currentQuestion?: string
  history?: AdaptConversationTurn[]
}

type OpenRouterResponse = {
  choices?: Array<{ message?: { content?: string } }>
}

const parseAiJson = (content: string) => {
  try {
    return JSON.parse(content)
  } catch {
    const trimmed = content.trim()
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)
    const candidate = fenced?.[1] ?? trimmed
    const firstBrace = candidate.indexOf('{')
    const lastBrace = candidate.lastIndexOf('}')
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1))
    }
    throw new Error('Invalid JSON response from AI')
  }
}

function openRouterKey() {
  const key = Deno.env.get('OPENROUTER_API_KEY')?.trim()
  if (!key) throw new Error('OPENROUTER_API_KEY is not defined')
  return key
}

async function chat(
  messages: Array<{ role: string; content: string }>,
  opts: { temperature?: number; json?: boolean } = {},
) {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${openRouterKey()}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://ieltsprep.digital',
      'X-Title': 'IELTS Band Coach',
    },
    body: JSON.stringify({
      model: 'openai/gpt-4o-mini',
      messages,
      temperature: opts.temperature ?? 0.2,
      ...(opts.json ? { response_format: { type: 'json_object' } } : {}),
    }),
  })

  if (!response.ok) {
    const errorData = await response.text()
    throw new Error(`OpenRouter API error: ${response.status} - ${errorData}`)
  }

  const data = (await response.json()) as OpenRouterResponse
  return data.choices?.[0]?.message?.content ?? ''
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

  const content = await chat(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    { temperature: 0.2, json: true },
  )
  if (!content) throw new Error('No content received from AI')
  return parseAiJson(content)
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
    "text": string,
    "type": "grammar" | "vocabulary" | "pronunciation" | "fluency",
    "suggestion": string,
    "explanation": string
  }[]
}

Candidate transcript:
"""
${transcript}
"""

⚠️ No extra text. JSON only.`

  const content = await chat(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    { temperature: 0.2, json: true },
  )
  if (!content) throw new Error('No content received from AI')
  return parseAiJson(content)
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
    const content = await chat(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      { temperature: 0.7 },
    )
    if (!content) return safeNextQuestion
    return sanitizeAdaptedQuestion(content, safeNextQuestion)
  } catch (error) {
    console.error('AI Question Adaptation failed:', error)
    return safeNextQuestion
  }
}

export async function openRouterChatRaw(
  messages: Array<{ role: string; content: string }>,
  temperature = 0.4,
  json = false,
) {
  const content = await chat(messages, { temperature, json })
  return content
}

export { parseAiJson }
