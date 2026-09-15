/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useMemo, useState, useEffect, Suspense } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, Bold, Italic, Underline, Undo, Redo } from 'lucide-react';
import { CtaButton } from '@/components/ui/CtaButton';
import { StudyShell } from '@/components/layout/PageHeader';
import { Alert } from '@/components/ui/Alert';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import UnderlineExtension from '@tiptap/extension-underline';

const MIN_WORD_COUNT = 250;

function WritingContent() {
  const { user, profile } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [questions, setQuestions] = useState<{ id: string; prompt: string; created_at: string }[]>([]);
  const [questionsLoading, setQuestionsLoading] = useState(true);
  const [questionsError, setQuestionsError] = useState<string | null>(null);

  const [selectedQuestionId, setSelectedQuestionId] = useState<string>('');
  const [customQuestion, setCustomQuestion] = useState('');
  const [essay, setEssay] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadQuestions = async () => {
      setQuestionsLoading(true);
      setQuestionsError(null);
      try {
        const res = await fetch('/api/questions?type=writing');
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setQuestions([]);
          setQuestionsError(data.error || 'Failed to load questions');
        } else {
          setQuestions((data.items ?? []) as { id: string; prompt: string; created_at: string }[]);
        }
      } catch {
        if (cancelled) return;
        setQuestions([]);
        setQuestionsError('Failed to load questions');
      } finally {
        if (!cancelled) setQuestionsLoading(false);
      }
    };

    loadQuestions();
    return () => {
      cancelled = true;
    };
  }, []);

  const options = useMemo(() => {
    const items = questions.map((q) => ({ id: q.id, prompt: q.prompt }));
    items.push({ id: 'custom', prompt: 'Custom Question' });
    return items;
  }, [questions]);

  useEffect(() => {
    const qIndex = searchParams.get('q');
    const customPrompt = searchParams.get('prompt');

    if (customPrompt) {
      setSelectedQuestionId('custom');
      setCustomQuestion(decodeURIComponent(customPrompt));
      return;
    }

    if (qIndex !== null) {
      const index = parseInt(qIndex);
      const list = options;
      if (!isNaN(index) && index >= 0 && index < list.length) {
        setSelectedQuestionId(list[index].id);
        if (list[index].id !== 'custom') {
          setCustomQuestion('');
        }
      }
      return;
    }

    if (!selectedQuestionId && options.length > 0) {
      setSelectedQuestionId(options[0].id);
    }
  }, [options, searchParams, selectedQuestionId]);

  const selected = useMemo(() => options.find((o) => o.id === selectedQuestionId) ?? null, [options, selectedQuestionId]);
  const isCustom = selectedQuestionId === 'custom';
  const activeQuestion = isCustom ? customQuestion : (selected?.prompt ?? '');

  const editor = useEditor({
    extensions: [
      StarterKit,
      UnderlineExtension,
      Placeholder.configure({
        placeholder: 'Start writing your essay here...',
      }),
    ],
    immediatelyRender: false,
    content: '',
    onUpdate: ({ editor }) => {
      // We get plain text for word counting and submission
      // But we could save HTML if we wanted rich text persistence
      const text = editor.getText();
      setEssay(text);
    },
    editorProps: {
      attributes: {
        class: 'prose prose-slate max-w-none focus:outline-none min-h-[24rem] text-slate-900 text-base leading-relaxed',
      },
    },
  });

  const wordCount = essay.trim().split(/\s+/).filter(word => word.length > 0).length;
  const isWordCountValid = wordCount >= MIN_WORD_COUNT;

  const handleSubmit = async () => {
    if (!isWordCountValid || isSubmitting) return;

    if (!activeQuestion.trim()) {
      setError('Please provide a question/prompt for your essay.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch('/api/writing/evaluate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          essayText: essay, // Sending plain text for AI evaluation
          targetBand: profile?.target_band || '7.0',
          prompt: activeQuestion,
          questionId: isCustom ? null : selectedQuestionId,
        }),
      });

      let data;
      try {
        data = await response.json();
      } catch (e) {
        throw new Error(`Server error: ${response.status} ${response.statusText}`);
      }

      if (!response.ok) {
        throw new Error(data.error || 'Failed to evaluate essay');
      }

      router.push(`/feedback?id=${data.submissionId}`);
    } catch (err: any) {
      setError(err.message);
      setIsSubmitting(false);
    }
  };

  if (!editor) {
    return null;
  }

  return (
    <StudyShell title="Writing Task 2" subtitle="Essay practice" backHref="/dashboard/writing" width="default">
      <div className="animate-fade-in-up space-y-6">

        {/* Prompt Card */}
        <div className="surface-card space-y-4 p-6">
          <div className="mb-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <h2 className="font-semibold text-slate-900">Essay prompt</h2>
            <div className="relative">
              <select
                value={selectedQuestionId}
                onChange={(e) => setSelectedQuestionId(e.target.value)}
                className="w-full sm:w-auto min-w-50 max-w-full appearance-none bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-lg py-2.5 pl-4 pr-10 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all cursor-pointer"
              >
                {options.map((q, i) => (
                  <option key={q.id} value={q.id}>
                    {q.id === 'custom' ? 'Paste Custom Question...' : `Question ${i + 1}`}
                  </option>
                ))}
              </select>
              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
              </div>
            </div>
          </div>

          {questionsLoading && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Loading prompts...</span>
            </div>
          )}
          {questionsError && (
            <Alert tone="warning" title="Could not load saved prompts">
              {questionsError.replace(/\.$/, '')}. You can still paste a custom question below.
            </Alert>
          )}

          {isCustom ? (
            <textarea
              value={customQuestion}
              onChange={(e) => setCustomQuestion(e.target.value)}
              placeholder="Paste your essay question here..."
              className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all resize-none h-32"
            />
          ) : (
            <p className="text-slate-700 leading-relaxed p-4 bg-slate-50 rounded-xl border border-slate-100">
              {selected?.prompt}
            </p>
          )}

          <div className="text-sm text-slate-500 font-medium">
            Write at least 250 words.
          </div>
        </div>

        {/* Rich Text Editor */}
        <div className="space-y-2">
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-100">
            {/* Toolbar */}
            <div className="flex items-center gap-1 p-2 border-b border-slate-100 bg-slate-50/50">
              <button
                onClick={() => editor.chain().focus().toggleBold().run()}
                disabled={!editor.can().chain().focus().toggleBold().run()}
                className={`p-2 rounded-lg hover:bg-slate-200 transition-colors ${editor.isActive('bold') ? 'bg-slate-200 text-slate-900' : 'text-slate-600'}`}
                title="Bold"
              >
                <Bold className="w-4 h-4" />
              </button>
              <button
                onClick={() => editor.chain().focus().toggleItalic().run()}
                disabled={!editor.can().chain().focus().toggleItalic().run()}
                className={`p-2 rounded-lg hover:bg-slate-200 transition-colors ${editor.isActive('italic') ? 'bg-slate-200 text-slate-900' : 'text-slate-600'}`}
                title="Italic"
              >
                <Italic className="w-4 h-4" />
              </button>
              <button
                onClick={() => editor.chain().focus().toggleUnderline().run()}
                disabled={!editor.can().chain().focus().toggleUnderline().run()}
                className={`p-2 rounded-lg hover:bg-slate-200 transition-colors ${editor.isActive('underline') ? 'bg-slate-200 text-slate-900' : 'text-slate-600'}`}
                title="Underline"
              >
                <Underline className="w-4 h-4" />
              </button>
              <div className="w-px h-6 bg-slate-200 mx-1" />
              <button
                onClick={() => editor.chain().focus().undo().run()}
                disabled={!editor.can().chain().focus().undo().run()}
                className="p-2 rounded-lg hover:bg-slate-200 transition-colors text-slate-600 disabled:opacity-30"
                title="Undo"
              >
                <Undo className="w-4 h-4" />
              </button>
              <button
                onClick={() => editor.chain().focus().redo().run()}
                disabled={!editor.can().chain().focus().redo().run()}
                className="p-2 rounded-lg hover:bg-slate-200 transition-colors text-slate-600 disabled:opacity-30"
                title="Redo"
              >
                <Redo className="w-4 h-4" />
              </button>
            </div>

            {/* Editor Area */}
            <div className="p-4 min-h-96">
              <EditorContent editor={editor} disabled={isSubmitting} />
            </div>

            {/* Word Count */}
            <div className={`absolute bottom-4 right-4 text-sm font-medium px-3 py-1 rounded-full transition-colors z-10 ${
              isWordCountValid ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'
            }`}>
              {wordCount} / 250 words
            </div>
          </div>
          
          {error && (
            <Alert tone="danger">{error}</Alert>
          )}
        </div>

        {/* Action Bar */}
        <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-slate-200 bg-white/95 p-4 backdrop-blur md:static md:border-0 md:bg-transparent md:p-0">
          <div className="mx-auto max-w-4xl">
            <CtaButton
              fullWidth
              onClick={handleSubmit}
              disabled={!isWordCountValid || isSubmitting}
              className="h-12"
            >
              {isSubmitting ? (
                <div className="flex items-center justify-center gap-2">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Evaluating with AI…</span>
                </div>
              ) : (
                `Submit for evaluation`
              )}
            </CtaButton>
            {!isWordCountValid && essay.length > 0 && (
              <p className="mt-2 text-center text-xs text-slate-400 md:hidden">
                {250 - wordCount} more words needed
              </p>
            )}
          </div>
        </div>
      </div>
    </StudyShell>
  );
}

export default function WritingPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}>
      <WritingContent />
    </Suspense>
  );
}
