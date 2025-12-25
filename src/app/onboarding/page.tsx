/* eslint-disable react/no-unescaped-entities */
"use client";

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/context/AuthContext';
import { Loader2 } from 'lucide-react';

const bands = ["6.5", "7.0", "7.5+"];

export default function OnboardingPage() {
  const [selectedBand, setSelectedBand] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const { updateTargetBand } = useAuth();

  const handleContinue = async () => {
    if (selectedBand) {
      setIsSaving(true);
      try {
        await updateTargetBand(selectedBand);
        // Navigation is handled by AuthContext route guard
        // But we can also manually push if needed (context does it automatically)
      } catch (error) {
        console.error("Failed to save target band", error);
        setIsSaving(false);
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold text-gray-900">What band are you targeting?</h1>
          <p className="text-gray-600">We'll calibrate your feedback based on your goal.</p>
        </div>

        <div className="grid gap-4">
          {bands.map((band) => (
            <Card
              key={band}
              hoverable
              selected={selectedBand === band}
              onClick={() => setSelectedBand(band)}
              className="text-center py-6"
            >
              <span className="text-xl font-semibold">Band {band}</span>
            </Card>
          ))}
        </div>

        <Button 
          fullWidth 
          size="large" 
          disabled={!selectedBand || isSaving}
          onClick={handleContinue}
        >
          {isSaving ? (
            <div className="flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Saving...</span>
            </div>
          ) : (
            'Continue'
          )}
        </Button>
      </div>
    </div>
  );
}
