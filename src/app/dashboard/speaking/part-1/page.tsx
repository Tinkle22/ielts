"use client"

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAsyncResource } from '@/hooks/useAsyncResource'
import { InlineAsyncState } from '@/components/ui/InlineAsyncState'
import { AppPage, PageHeader } from '@/components/layout/PageHeader'
import { TopicCard, TopicGrid } from '@/components/ui/TopicCard'

type Part1Topic = {
  id: string
  title: string
  questions: string[]
}

export default function Part1TopicsPage() {
  const router = useRouter()
  const [topics, setTopics] = useState<Part1Topic[]>([])

  const { isLoading, error, retry } = useAsyncResource<void>(
    async (signal) => {
      const res = await fetch('/api/questions?type=speaking&part=part-1', { signal })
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
      pageKey: 'dashboard-speaking-part-1',
      timeoutMs: 12000,
    }
  )

  const customIndex = topics.length

  return (
    <AppPage width="wide">
      <PageHeader
        eyebrow="Speaking · Part 1"
        title="Interview topics"
        description="Short questions about you, home, work, and everyday life."
        backHref="/dashboard/speaking"
        backLabel="Speaking modules"
      />
      <div className="mt-8">
        <TopicGrid loading={isLoading && !error}>
          <TopicCard
            custom
            title="Custom interview"
            description="General questions about yourself"
            onClick={() => router.push(`/speaking/part-1?q=${customIndex}`)}
          />
          {topics.map((topic, index) => (
            <TopicCard
              key={topic.id}
              index={index + 1}
              eyebrow="Part 1"
              title={topic.title}
              description={topic.questions[0] ?? 'Practice with this topic'}
              cta="Start interview"
              onClick={() => router.push(`/speaking/part-1?q=${index}`)}
            />
          ))}
        </TopicGrid>
        {error ? (
          <div className="mt-6">
            <InlineAsyncState title="Could not load Part 1 topics" message={error} onRetry={retry} />
          </div>
        ) : null}
      </div>
    </AppPage>
  )
}
