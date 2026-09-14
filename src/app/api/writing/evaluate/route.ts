/* eslint-disable @typescript-eslint/no-explicit-any */
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { evaluateEssay } from '@/lib/openrouter';
import { handleAIError, isAIError, logAIError } from '@/lib/ai';

export async function POST(request: Request) {
  console.log('Writing evaluation request received');
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
             try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              )
            } catch {
              // The `setAll` method was called from a Server Component.
            }
          },
        },
      }
    );

    // 1. Auth Check
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 2. Subscription Check
    const { checkLimits } = await import('@/lib/checkLimits');
    const { allowed, usage } = await checkLimits(user.id, 'writing');
    
    if (!allowed) {
        return NextResponse.json({ 
            error: 'Subscription limit reached', 
            code: 'LIMIT_REACHED',
            usage 
        }, { status: 403 });
    }

    let payload: { essayText?: string; targetBand?: string; prompt?: string; questionId?: string } | null = null;
    try {
      payload = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    const essayText = payload?.essayText ?? '';
    const targetBand = payload?.targetBand ?? '7.0';
    const prompt = payload?.prompt ?? '';
    const questionId = typeof payload?.questionId === 'string' ? payload.questionId : null;

    // 2. Validation
    if (!essayText || essayText.split(/\s+/).length < 250) {
      return NextResponse.json(
        { error: 'Essay must be at least 250 words' },
        { status: 400 }
      );
    }

    // 3. Rate Limiting (1 per day) - TEMPORARILY DISABLED
    /*
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { count, error: countError } = await supabase
      .from('writing_submissions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .gte('created_at', today.toISOString());

    if (countError) {
      console.error('Rate limit check failed:', countError);
      return NextResponse.json({ error: 'System error' }, { status: 500 });
    }

    if (count !== null && count >= 1) {
      return NextResponse.json(
        { error: 'Daily limit reached. Try again tomorrow!' },
        { status: 429 }
      );
    }
    */

    // 4. AI Evaluation
    const evaluation = await evaluateEssay(essayText, targetBand, prompt);

    // 5. Save to Database
    const { data: submission, error: saveError } = await supabase
      .from('writing_submissions')
      .insert({
        user_id: user.id,
        essay: essayText,
        overall_band: evaluation.overall_band,
        task_response: evaluation.task_response,
        coherence_cohesion: evaluation.coherence_cohesion,
        lexical_resource: evaluation.lexical_resource,
        grammar_accuracy: evaluation.grammar_accuracy,
        feedback: { ...evaluation, prompt, question_id: questionId },
      })
      .select()
      .single();

    if (saveError) {
      console.error('Database save failed:', saveError);
      return NextResponse.json({ error: 'Failed to save results' }, { status: 500 });
    }

    return NextResponse.json({ submissionId: submission.id });

  } catch (error: any) {
    if (isAIError(error)) {
      logAIError('Writing evaluation handler error', error);
      const mapped = handleAIError(error);
      return NextResponse.json(
        { error: mapped.error, code: mapped.code },
        { status: mapped.status }
      );
    }
    console.error('Evaluation handler error:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
