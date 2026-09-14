"use client"

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAsyncResource } from '@/hooks/useAsyncResource'
import { InlineAsyncState } from '@/components/ui/InlineAsyncState'
import { AppPage, PageHeader } from '@/components/layout/PageHeader'
import { TopicCard, TopicGrid } from '@/components/ui/TopicCard'

type Part3Topic = {
  id: string
  title: string
  questions: string[]
}

export default function Part3TopicsPage() {
  const router = useRouter()
  const [topics, setTopics] = useState<Part3Topic[]>([])

  const { isLoading, error, retry } = useAsyncResource<void>(
    async (signal) => {
      const res = await fetch('/api/questions?type=speaking&part=part-3', { signal })
      const data = (await res.json().catch(() => ({}))) as {
        error?: string
        items?: Array<{ id: string; title?: string | null; questions?: string[] | null }>
      }

      if (!res.ok) {
        throw new Error(data.error || 'Failed to load topics')
      }

      const items = (data.items ?? []).map((item) => ({
        id: item.id,
        title: item.title ?? 'Untitled',
        questions: item.questions ?? [],
      }))

      if (signal.aborted) return
      setTopics(items)
    },
    {
      pageKey: 'dashboard-speaking-part-3',
      timeoutMs: 12000,
    }
  )

  const customIndex = topics.length

  return (
    <AppPage width="wide">
      <PageHeader
        eyebrow="Speaking · Part 3"
        title="Discussion topics"
        description="Abstract follow-up questions linked to your Part 2 topic."
        backHref="/dashboard/speaking"
        backLabel="Speaking modules"
      />
      <div className="mt-8">
        <TopicGrid loading={isLoading && !error}>
          <TopicCard
            custom
            title="Custom discussion"
            description="Practice with your own topic"
            onClick={() => router.push(`/speaking/part-3?q=${customIndex}`)}
          />
          {topics.map((topic, index) => (
            <TopicCard
              key={topic.id}
              index={index + 1}
              eyebrow="Part 3"
              title={topic.title}
              description={topic.questions[0] ?? 'Practice with this topic'}
              cta="Start discussion"
              onClick={() => router.push(`/speaking/part-3?q=${index}`)}
            />
          ))}
        </TopicGrid>
        {error ? (
          <div className="mt-6">
            <InlineAsyncState title="Could not load Part 3 topics" message={error} onRetry={retry} />
          </div>
        ) : null}
      </div>
    </AppPage>
  )
}
