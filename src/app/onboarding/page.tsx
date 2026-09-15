"use client"

import React, { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useAuth } from '@/context/AuthContext'
import { Loader2 } from 'lucide-react'
import { BrandMark } from '@/components/brand/BrandMark'

const bands = ['6.5', '7.0', '7.5+']

export default function OnboardingPage() {
  const [selectedBand, setSelectedBand] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const { updateTargetBand } = useAuth()

  const handleContinue = async () => {
    if (selectedBand) {
      setIsSaving(true)
      try {
        await updateTargetBand(selectedBand)
      } catch (error) {
        console.error('Failed to save target band', error)
        setIsSaving(false)
      }
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="animate-fade-in-up w-full max-w-md space-y-8">
        <div className="text-center">
          <BrandMark className="justify-center" />
          <h1 className="mt-8 text-2xl font-semibold tracking-tight text-slate-900">What band are you targeting?</h1>
          <p className="mt-2 text-sm text-slate-600">We&apos;ll calibrate your feedback based on your goal.</p>
        </div>

        <div className="grid gap-3">
          {bands.map((band) => (
            <Card
              key={band}
              hoverable
              selected={selectedBand === band}
              onClick={() => setSelectedBand(band)}
              className="py-6 text-center"
            >
              <span className="text-lg font-semibold">Band {band}</span>
            </Card>
          ))}
        </div>

        <Button fullWidth size="large" disabled={!selectedBand || isSaving} onClick={handleContinue}>
          {isSaving ? (
            <div className="flex items-center justify-center gap-2">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Saving…</span>
            </div>
          ) : (
            'Continue'
          )}
        </Button>
      </div>
    </div>
  )
}
