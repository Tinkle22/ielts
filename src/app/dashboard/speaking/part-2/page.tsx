"use client"

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAsyncResource } from '@/hooks/useAsyncResource'
import { InlineAsyncState } from '@/components/ui/InlineAsyncState'
import { AppPage, PageHeader } from '@/components/layout/PageHeader'
import { TopicCard, TopicGrid } from '@/components/ui/TopicCard'

type Part2Topic = {
  id: string
  topic: string
  bullets: string[]
}

export default function Part2TopicsPage() {
  const router = useRouter()
  const [topics, setTopics] = useState<Part2Topic[]>([])

  const { isLoading, error, retry } = useAsyncResource<void>(
    async (signal) => {
      const res = await fetch('/api/questions?type=speaking&part=part-2', { signal })
      const data = (await res.json().catch(() => ({}))) as {
        error?: string
        items?: Array<{ id: string; topic?: string | null; bullets?: string[] | null }>
      }

      if (!res.ok) {
        throw new Error(data.error || 'Failed to load topics')
      }

      const items = (data.items ?? []).map((item) => ({
        id: item.id,
        topic: item.topic ?? 'Untitled',
        bullets: item.bullets ?? [],
      }))

      if (signal.aborted) return
      setTopics(items)
    },
    {
      pageKey: 'dashboard-speaking-part-2',
      timeoutMs: 12000,
    }
  )

  const customIndex = topics.length

  return (
    <AppPage width="wide">
      <PageHeader
        eyebrow="Speaking · Part 2"
        title="Long turn topics"
        description="One minute to prepare, then speak for up to two minutes."
        backHref="/dashboard/speaking"
        backLabel="Speaking modules"
      />
      <div className="mt-8">
        <TopicGrid loading={isLoading && !error}>
          <TopicCard
            custom
            title="Create custom topic"
            description="Practice with your own cue card"
            onClick={() => router.push(`/speaking?q=${customIndex}`)}
          />
          {topics.map((topic, index) => (
            <TopicCard
              key={topic.id}
              index={index + 1}
              eyebrow="Part 2"
              title={topic.topic}
              description={topic.bullets.slice(0, 2).join(' · ')}
              cta="Start practice"
              onClick={() => router.push(`/speaking?q=${index}`)}
            />
          ))}
        </TopicGrid>
        {error ? (
          <div className="mt-6">
            <InlineAsyncState title="Could not load Part 2 topics" message={error} onRetry={retry} />
          </div>
        ) : null}
      </div>
    </AppPage>
  )
}
