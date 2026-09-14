"use client"

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAsyncResource } from '@/hooks/useAsyncResource'
import { InlineAsyncState } from '@/components/ui/InlineAsyncState'
import { AppPage, PageHeader } from '@/components/layout/PageHeader'
import { TopicCard, TopicGrid } from '@/components/ui/TopicCard'

type WritingQuestion = {
  id: string
  prompt: string
  created_at: string
}

export default function WritingPracticePage() {
  const router = useRouter()
  const [questions, setQuestions] = useState<WritingQuestion[]>([])

  const { isLoading, error, retry } = useAsyncResource<void>(
    async (signal) => {
      const res = await fetch('/api/questions?type=writing', { signal })
      const data = (await res.json().catch(() => ({}))) as {
        error?: string
        items?: WritingQuestion[]
      }

      if (!res.ok) {
        throw new Error(data.error || 'Failed to load questions')
      }

      if (signal.aborted) return
      setQuestions((data.items ?? []) as WritingQuestion[])
    },
    {
      pageKey: 'dashboard-writing-topics',
      timeoutMs: 12000,
    }
  )

  const customIndex = questions.length

  return (
    <AppPage width="wide">
      <PageHeader
        eyebrow="Writing"
        title="Task 2 topics"
        description="Pick an official-style prompt or paste your own question."
        backHref="/dashboard"
        backLabel="Home"
      />

      <div className="mt-8">
        <TopicGrid loading={isLoading && !error}>
          <TopicCard
            custom
            title="Create custom prompt"
            description="Practice with your own question"
            onClick={() => router.push(`/writing?q=${customIndex}`)}
          />
          {questions.map((question, index) => (
            <TopicCard
              key={question.id}
              index={index + 1}
              eyebrow="Task 2"
              title={question.prompt}
              cta="Start practice"
              onClick={() => router.push(`/writing?q=${index}`)}
            />
          ))}
        </TopicGrid>
        {error ? (
          <div className="mt-6">
            <InlineAsyncState title="Could not load writing questions" message={error} onRetry={retry} />
          </div>
        ) : null}
      </div>
    </AppPage>
  )
}
