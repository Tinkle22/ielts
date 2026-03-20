import { NextRequest, NextResponse } from 'next/server';
import { adaptQuestion, type AdaptConversationTurn } from '@/lib/openrouter';

type AdaptRequestBody = {
  currentAnswer?: unknown;
  currentQuestion?: unknown;
  nextQuestion?: unknown;
  part?: unknown;
  topic?: unknown;
  history?: unknown;
};

const toTrimmedString = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

const normalizeHistory = (history: unknown): AdaptConversationTurn[] => {
  if (!Array.isArray(history)) return [];

  return history
    .map((turn) => {
      const record = turn as { question?: unknown; answer?: unknown };
      const question = toTrimmedString(record?.question);
      const answer = toTrimmedString(record?.answer);
      if (!question && !answer) return null;
      return { question, answer };
    })
    .filter((turn): turn is AdaptConversationTurn => turn !== null)
    .slice(-6);
};

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as AdaptRequestBody;

    const currentAnswer = toTrimmedString(body.currentAnswer);
    const currentQuestion = toTrimmedString(body.currentQuestion);
    const nextQuestion = toTrimmedString(body.nextQuestion);
    const topic = toTrimmedString(body.topic) || undefined;

    const partRaw = body.part;
    const part = typeof partRaw === 'number' ? partRaw : Number(partRaw);
    const history = normalizeHistory(body.history);

    if (!currentAnswer || !nextQuestion || !Number.isFinite(part) || part <= 0) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const adaptedQuestion = await adaptQuestion(currentAnswer, nextQuestion, part, topic, {
      currentQuestion: currentQuestion || undefined,
      history,
    });

    return NextResponse.json({ adaptedQuestion });
  } catch (error: unknown) {
    console.error('Error adapting speaking question:', error);
    const message = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
