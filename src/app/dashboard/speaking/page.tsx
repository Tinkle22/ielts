"use client"

import React from 'react'
import { Mic, MessageCircle, Users, GraduationCap, Clock } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { AppPage, PageHeader } from '@/components/layout/PageHeader'
import { Badge } from '@/components/ui/Badge'

export default function SpeakingHubPage() {
  const router = useRouter()

  const modules = [
    {
      id: 'part-1',
      title: 'Part 1: Introduction',
      description: 'Answer general questions about yourself, your home, family, job, and interests.',
      duration: '4–5 mins',
      icon: MessageCircle,
      href: '/dashboard/speaking/part-1',
    },
    {
      id: 'part-2',
      title: 'Part 2: Long Turn',
      description: 'Speak for up to two minutes on a given topic after one minute of preparation.',
      duration: '3–4 mins',
      icon: Mic,
      href: '/dashboard/speaking/part-2',
    },
    {
      id: 'part-3',
      title: 'Part 3: Discussion',
      description: 'Discuss more abstract issues and concepts related to the topic in Part 2.',
      duration: '4–5 mins',
      icon: Users,
      href: '/dashboard/speaking/part-3',
    },
    {
      id: 'full-mock',
      title: 'Full mock test',
      description: 'Complete a full IELTS Speaking test simulation with all three parts.',
      duration: '11–14 mins',
      icon: GraduationCap,
      href: '/speaking/mock-test',
    },
  ]

  return (
    <AppPage width="default">
      <PageHeader
        eyebrow="Speaking"
        title="Practice modules"
        description="Choose a specific part or take a full mock under exam-style timing."
        backHref="/dashboard"
        backLabel="Home"
      />

      <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
        {modules.map((module, index) => (
          <button
            key={module.id}
            onClick={() => router.push(module.href)}
            className={`pressable surface-card p-6 text-left reveal-item reveal-delay-${index + 1}`}
          >
            <div className="mb-5 flex items-start justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-primary">
                <module.icon className="h-5 w-5" />
              </div>
              <Badge tone="success">Available</Badge>
            </div>
            <h3 className="text-lg font-semibold text-slate-900">{module.title}</h3>
            <p className="mt-2 min-h-10 text-sm leading-relaxed text-slate-600">{module.description}</p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">
              <Clock className="h-3.5 w-3.5" />
              {module.duration}
            </div>
          </button>
        ))}
      </div>
    </AppPage>
  )
}
