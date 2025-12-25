import React from 'react';
import { Button } from '@/components/ui/Button';
import Link from 'next/link';

export const HeroSection = () => {
  return (
    <section className="flex flex-col items-center justify-center px-4 py-12 text-center">
      <h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl md:text-5xl mb-4">
        Check Your IELTS Band <br className="hidden sm:inline" />
        <span className="text-primary">Before the Exam</span>
      </h1>
      <p className="mt-4 max-w-xl text-lg text-gray-600 mb-8">
        AI-powered Speaking & Writing feedback in minutes. Get a reliable score estimate and actionable advice.
      </p>
      <Link href="/login" className="w-full sm:w-auto">
        <Button size="large" fullWidth className="sm:w-auto">
          Start Free Band Check
        </Button>
      </Link>
      <p className="mt-4 text-sm text-gray-500">
        Trusted by IELTS candidates worldwide
      </p>
    </section>
  );
};
