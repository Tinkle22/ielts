
export type TipCategory = 'Fluency' | 'Pronunciation' | 'Vocabulary' | 'Grammar' | 'Coherence' | 'Confidence';

export interface SpeakingTip {
  id: string;
  category: TipCategory;
  tip: string;
  example?: string;
  premium: boolean;
  iconType: 'mic' | 'message' | 'clock' | 'brain';
}

export const SPEAKING_TIPS: SpeakingTip[] = [
  {
    id: "fluency_01",
    category: "Fluency",
    tip: "If you need time to think, use natural fillers like ‘That’s a good question’ instead of staying silent.",
    example: "That’s a good question. I believe technology has changed education significantly.",
    premium: false,
    iconType: 'clock'
  },
  {
    id: "fluency_02",
    category: "Fluency",
    tip: "Speak slightly slower than normal. IELTS rewards clarity, not speed.",
    premium: false,
    iconType: 'mic'
  },
  {
    id: "confidence_01",
    category: "Confidence",
    tip: "If you make a mistake, don’t stop. Keep going naturally like in real conversation.",
    premium: false,
    iconType: 'brain'
  },
  {
    id: "pronunciation_01",
    category: "Pronunciation",
    tip: "Focus on word stress, not accent. Clear pronunciation matters more than sounding native.",
    example: "Say 'pho-TO-graphy', not 'pho-to-GRA-phy'.",
    premium: false,
    iconType: 'mic'
  },
  {
    id: "coherence_01",
    category: "Coherence",
    tip: "Start answers with a clear opinion before adding details.",
    example: "In my opinion, public transport is essential... This is because...",
    premium: false,
    iconType: 'brain'
  },
  {
    id: "vocab_01",
    category: "Vocabulary",
    tip: "Avoid repeating the words from the question. Use synonyms.",
    example: "Question: 'Do you like to travel?' Answer: 'I absolutely love exploring new places...'",
    premium: false,
    iconType: 'message'
  },
  {
    id: "grammar_01",
    category: "Grammar",
    tip: "Try to use a mix of simple and complex sentences.",
    example: "Although it was raining, we decided to go out.",
    premium: false,
    iconType: 'brain'
  },
  {
    id: "confidence_02",
    category: "Confidence",
    tip: "Maintain eye contact with the examiner (or imagine you are) to show engagement.",
    premium: false,
    iconType: 'brain'
  }
];
