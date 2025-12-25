## 1. Architecture design

```mermaid
graph TD
  A[User Mobile Browser] --> B[Next.js App Router]
  B --> C[Tailwind CSS Styling]
  B --> D[React Components]
  
  subgraph "Frontend Layer"
    B
    C
    D
  end
```

## 2. Technology Description
- **Frontend**: Next.js 14 (App Router) + React 18 + Tailwind CSS 3
- **Initialization Tool**: create-next-app
- **Backend**: None (UI only implementation)
- **Styling Framework**: Tailwind CSS with mobile-first utilities
- **Component Library**: Custom components (Button, Card)

## 3. Route definitions

| Route | Purpose |
|-------|---------|
| / | Landing page with hero section and feature highlights |
| /login | Authentication page with Google and email options |
| /onboarding | Band target selection for personalization |
| /dashboard | User dashboard with Speaking/Writing test options |
| /speaking | IELTS Speaking test interface with recording UI |
| /writing | IELTS Writing Task 2 interface with text input |
| /feedback | Results page showing band score and detailed breakdown |

## 4. Component Structure

### 4.1 Reusable UI Components
```typescript
// Button Component
interface ButtonProps {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary';
  size?: 'small' | 'medium' | 'large';
  disabled?: boolean;
  onClick?: () => void;
  fullWidth?: boolean;
}

// Card Component
interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  selected?: boolean;
}
```

### 4.2 Page Components
```typescript
// Landing Page Components
interface HeroSectionProps {
  onCtaClick: () => void;
}

interface FeatureCardProps {
  icon: string;
  title: string;
  description: string;
}

// Speaking Test Components
interface RecordingButtonProps {
  isRecording: boolean;
  onRecord: () => void;
  disabled?: boolean;
}

interface TimerProps {
  duration: number;
  isActive: boolean;
}

// Writing Test Components
interface TextAreaProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  wordCount: number;
}

// Feedback Components
interface BandScoreProps {
  score: number;
  size?: 'small' | 'medium' | 'large';
}

interface BreakdownCardProps {
  title: string;
  score: number;
  icon: string;
}
```

## 5. Mobile-First Implementation Guidelines

### 5.1 Responsive Breakpoints
- Base: 375px (mobile-first)
- sm: 640px
- md: 768px
- lg: 1024px (desktop enhancement only)

### 5.2 Touch-Friendly Design
- Minimum tap target: 44px × 44px
- Generous spacing between interactive elements
- Clear visual feedback for touch interactions
- No hover dependencies on mobile

### 5.3 Performance Optimization
- Lazy loading for route-based code splitting
- Optimized images with Next.js Image component
- Minimal JavaScript bundle size
- CSS purging with Tailwind

## 6. Folder Structure
```
src/
├── app/
│   ├── page.tsx                 # Landing page
│   ├── login/page.tsx           # Login page
│   ├── onboarding/page.tsx      # Band selection
│   ├── dashboard/page.tsx       # User dashboard
│   ├── speaking/page.tsx        # Speaking test
│   ├── writing/page.tsx         # Writing test
│   ├── feedback/page.tsx        # Results page
│   └── layout.tsx               # Root layout
├── components/
│   ├── ui/
│   │   ├── Button.tsx           # Reusable button
│   │   ├── Card.tsx             # Reusable card
│   │   └── index.ts
│   ├── landing/
│   │   ├── HeroSection.tsx
│   │   ├── FeatureCards.tsx
│   │   └── index.ts
│   ├── auth/
│   │   ├── LoginForm.tsx
│   │   └── SocialAuth.tsx
│   ├── test/
│   │   ├── RecordingButton.tsx
│   │   ├── TextInput.tsx
│   │   └── Timer.tsx
│   └── feedback/
│       ├── BandScore.tsx
│       ├── BreakdownCard.tsx
│       └── StrengthsList.tsx
├── lib/
│   ├── constants.ts             # App constants
│   └── utils.ts                 # Utility functions
└── types/
    └── index.ts                 # TypeScript interfaces
```

## 7. State Management
- URL-based state for navigation
- Local component state for form inputs
- Context API for user session (when implemented)
- No external state management libraries needed for MVP

## 8. Styling Approach
- Tailwind CSS utility classes exclusively
- Mobile-first responsive utilities
- Custom color palette for IELTS brand
- Consistent spacing scale (4px base unit)
- Rounded corners (8px standard, 12px for large elements)