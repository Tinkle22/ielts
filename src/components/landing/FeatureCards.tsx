import React from 'react';
import { Card } from '@/components/ui/Card';
import { FeatureCardProps } from '@/types';

const features: FeatureCardProps[] = [
  {
    icon: "🎤",
    title: "Speaking Band Score",
    description: "Get instant feedback on your fluency, pronunciation, and vocabulary."
  },
  {
    icon: "✍️",
    title: "Writing Task 2",
    description: "Detailed evaluation of your essay structure, grammar, and coherence."
  },
  {
    icon: "📊",
    title: "Detailed Breakdown",
    description: "Understand your strengths and weaknesses with score breakdown."
  }
];

export const FeatureCards = () => {
  return (
    <section className="px-4 pb-12">
      <div className="grid gap-6 md:grid-cols-3">
        {features.map((feature, index) => (
          <Card key={index} className="flex flex-col items-center text-center p-6">
            <div className="text-4xl mb-4">{feature.icon}</div>
            <h3 className="text-lg font-semibold mb-2">{feature.title}</h3>
            <p className="text-gray-600 text-sm">{feature.description}</p>
          </Card>
        ))}
      </div>
    </section>
  );
};
