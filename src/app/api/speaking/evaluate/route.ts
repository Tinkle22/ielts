/* eslint-disable @typescript-eslint/no-explicit-any */
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { evaluateSpeaking } from '@/lib/openrouter';
import { handleAIError, isAIError, logAIError, transcribeAudio } from '@/lib/ai';

export async function POST(request: Request) {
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

    // 2. Subscription Check (Only for final submission/evaluation, not intermediate transcription)
    const formData = await request.formData();
    const mode = formData.get('mode'); // 'transcribe', 'finalize_session', or undefined (default)

    if (mode === 'finalize_session' || (!mode && formData.get('audio'))) {
        const { checkLimits } = await import('@/lib/checkLimits');
        const { allowed, usage } = await checkLimits(user.id, 'speaking');
        
        if (!allowed) {
            return NextResponse.json({ 
                error: 'Subscription limit reached', 
                code: 'LIMIT_REACHED',
                usage 
            }, { status: 403 });
        }
    }

    const audioFile = formData.get('audio') as File;
    const targetBand = formData.get('targetBand') as string;
    const topic = formData.get('topic') as string;
    const part = formData.get('part') as string;

    // --- MODE: Transcribe Only ---
    if (mode === 'transcribe') {
        if (!audioFile) {
            return NextResponse.json({ error: 'No audio file provided' }, { status: 400 });
        }
        const namedAudio = (audioFile as any)?.name
          ? audioFile
          : new File([audioFile], 'recording.webm', { type: (audioFile as any)?.type || 'audio/webm' });
        const transcript = await transcribeAudio(namedAudio);
        return NextResponse.json({ transcript: transcript || "" });
    }

    // --- MODE: Finalize Session (Part 3 - Text based) ---
    if (mode === 'finalize_session') {
        const sessionDataStr = formData.get('sessionData') as string;
        if (!sessionDataStr) {
             return NextResponse.json({ error: 'No session data' }, { status: 400 });
        }
        const sessionData = JSON.parse(sessionDataStr); // Array of { question, answer }

        // Construct full transcript
        const fullTranscript = sessionData.map((item: any) => 
            `Examiner: ${item.question}\nCandidate: ${item.answer}`
        ).join('\n\n');

        // Evaluate
        const evaluation = await evaluateSpeaking(fullTranscript, targetBand || '7.0', topic, part);

        // Save
        const { data: submission, error: saveError } = await supabase
            .from('speaking_submissions')
            .insert({
                user_id: user.id,
                transcript: fullTranscript,
                overall_band: evaluation.overall_band,
                fluency: evaluation.fluency,
                pronunciation: evaluation.pronunciation,
                grammar: evaluation.grammar,
                vocabulary: evaluation.vocabulary,
                feedback: evaluation,
            })
            .select()
            .single();

        if (saveError) console.error('DB Save Error:', saveError);

        return NextResponse.json({ 
            submissionId: submission?.id,
            evaluation: evaluation
        });
    }

    // --- MODE: Default (Transcribe + Evaluate Single File) ---
    if (!audioFile) {
        return NextResponse.json({ error: 'No audio file provided' }, { status: 400 });
    }

    // 2. Transcribe Audio
    const namedAudio = (audioFile as any)?.name
      ? audioFile
      : new File([audioFile], 'recording.webm', { type: (audioFile as any)?.type || 'audio/webm' });
    const transcript = await transcribeAudio(namedAudio);

    if (!transcript || transcript.trim().length === 0) {
        return NextResponse.json({ error: 'Could not transcribe audio. Please speak clearly.' }, { status: 400 });
    }

    // 3. AI Evaluation
    const evaluation = await evaluateSpeaking(transcript, targetBand || '7.0', topic, part);

    // 4. Save to Database
    const { data: submission, error: saveError } = await supabase
      .from('speaking_submissions')
      .insert({
        user_id: user.id,
        transcript: transcript,
        overall_band: evaluation.overall_band,
        fluency: evaluation.fluency,
        pronunciation: evaluation.pronunciation,
        grammar: evaluation.grammar,
        vocabulary: evaluation.vocabulary,
        feedback: evaluation,
      })
      .select()
      .single();

    if (saveError) {
      console.error('Database save failed:', saveError);
      // We still return the evaluation even if save fails, but good to know
    }

    return NextResponse.json({ 
        submissionId: submission?.id,
        transcript: transcript,
        evaluation: evaluation
    });

  } catch (error: any) {
    if (isAIError(error)) {
      logAIError('Speaking evaluation handler error', error);
      const mapped = handleAIError(error);
      return NextResponse.json(
        { error: mapped.error, code: mapped.code },
        { status: mapped.status }
      );
    }
    console.error('Speaking evaluation handler error:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
