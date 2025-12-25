import React from 'react';

// Button Component
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'small' | 'medium' | 'large';
  fullWidth?: boolean;
  isLoading?: boolean;
}

// Card Component
export interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  selected?: boolean;
  hoverable?: boolean;
}

// Landing Page Components
export interface FeatureCardProps {
  icon: string; // Emoji or icon component
  title: string;
  description: string;
}

// Speaking Test Components
export interface RecordingButtonProps {
  isRecording: boolean;
  onRecord: () => void;
  disabled?: boolean;
}

export interface TimerProps {
  duration: number; // in seconds
  isActive: boolean;
  onComplete?: () => void;
}

// Writing Test Components
export interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  wordCount: number;
  label?: string;
}

// Feedback Components
export interface BandScoreProps {
  score: number;
  size?: 'small' | 'medium' | 'large';
  label?: string;
}

export interface BreakdownCardProps {
  title: string;
  score: number;
  icon: string;
}
