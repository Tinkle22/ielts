import { NextRequest, NextResponse } from 'next/server';
import { adaptQuestion } from '@/lib/openrouter';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { currentAnswer, nextQuestion, part, topic } = body;

    if (!currentAnswer || !nextQuestion || !part) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const adaptedQuestion = await adaptQuestion(currentAnswer, nextQuestion, part, topic);

    return NextResponse.json({ adaptedQuestion });
  } catch (error: any) {
    console.error('Error adapting speaking question:', error);
    return NextResponse.json(
      { error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}
