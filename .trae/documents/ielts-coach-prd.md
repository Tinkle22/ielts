## 1. Product Overview
IELTS AI Speaking & Writing Coach is a mobile-first web application that provides instant IELTS band evaluation and feedback for Speaking and Writing tasks. The app helps IELTS candidates quickly assess their performance level and get actionable feedback before their actual exam.

Target users are IELTS candidates preparing for their exam who need quick, reliable feedback on their speaking and writing skills. The product solves the problem of expensive, time-consuming traditional IELTS preparation by offering AI-powered evaluation in minutes.

## 2. Core Features

### 2.1 User Roles
| Role | Registration Method | Core Permissions |
|------|---------------------|------------------|
| Guest User | No registration | View landing page only |
| Free User | Email/Google signup | Limited free attempts for Speaking/Writing evaluation |
| Premium User | Subscription upgrade | Unlimited evaluations and detailed feedback |

### 2.2 Feature Module
The IELTS Band Coach consists of the following main pages:
1. **Landing page**: Hero section, feature highlights, social proof, CTA for free band check
2. **Login page**: Google and email authentication options
3. **Onboarding page**: Band target selection (6.5, 7.0, 7.5)
4. **Dashboard**: Welcome greeting, Speaking/Writing test cards, remaining attempts counter
5. **Speaking test page**: IELTS question card, recording interface, timer, submit button
6. **Writing test page**: Task 2 prompt card, text input area, word counter, submit button
7. **Feedback page**: Band score display, detailed breakdown cards, strengths/improvements sections, upgrade CTA

### 2.3 Page Details
| Page Name | Module Name | Feature description |
|-----------|-------------|---------------------|
| Landing page | Sticky header | Display app name "IELTS Band Coach", minimal navigation |
| Landing page | Hero section | Show headline "Check Your IELTS Band Before the Exam", subtext about AI-powered feedback, primary CTA button "Start Free Band Check" |
| Landing page | Feature highlights | Three cards with icons: Speaking Band Score, Writing Task 2 Evaluation, Detailed Band Breakdown |
| Landing page | Social proof | Text placeholder "Trusted by IELTS candidates worldwide" |
| Landing page | Footer | Minimal links for Privacy and Terms |
| Login page | App branding | Display app logo and name |
| Login page | Authentication options | Two large buttons: "Continue with Google" and "Continue with Email" |
| Login page | Disclaimer | Small text about terms and privacy |
| Onboarding page | Title | Display "What band are you targeting?" |
| Onboarding page | Band selection | Three selectable cards: Band 6.5, Band 7.0, Band 7.5 |
| Onboarding page | Continue action | "Continue" button disabled until band selection made |
| Dashboard | Welcome section | Greeting "Welcome back 👋" with user name |
| Dashboard | Speaking card | Card with microphone icon, short description, "Start" button |
| Dashboard | Writing card | Card with writing icon, short description, "Start" button |
| Dashboard | Usage counter | Display remaining free attempts |
| Speaking test page | Question card | Display IELTS speaking question/prompt |
| Speaking test page | Timer/instructions | Show recording time and brief instructions |
| Speaking test page | Recording interface | Large record button with visual feedback |
| Speaking test page | Submit action | Submit button disabled until recording completed |
| Writing test page | Task prompt | Display IELTS Task 2 question/prompt |
| Writing test page | Text input | Large textarea for essay writing |
| Writing test page | Word counter | Real-time word count display |
| Writing test page | Submit action | Submit button for evaluation |
| Feedback page | Band score | Large, bold display of estimated band score |
| Feedback page | Breakdown cards | Four cards: Fluency, Pronunciation, Grammar, Vocabulary with scores |
| Feedback page | Strengths section | Green checkmark list of positive aspects |
| Feedback page | Improvements section | Warning icon list of areas to improve |
| Feedback page | Upgrade CTA | Button to upgrade for unlimited feedback |

## 3. Core Process
**User Flow:**
1. Visitor lands on homepage and sees value proposition
2. Clicks "Start Free Band Check" → Login page
3. Authenticates via Google or Email → Onboarding page
4. Selects target band score → Dashboard
5. Chooses Speaking or Writing test → Test page
6. Completes test → Feedback page with band score and detailed breakdown
7. Sees upgrade option for unlimited access

```mermaid
graph TD
  A[Landing Page] --> B[Login Page]
  B --> C[Onboarding Page]
  C --> D[Dashboard]
  D --> E[Speaking Test]
  D --> F[Writing Test]
  E --> G[Feedback Page]
  F --> G
  G --> H[Upgrade Flow]
```

## 4. User Interface Design

### 4.1 Design Style
- **Primary color**: Deep blue (#1e40af) for CTAs and important elements
- **Secondary color**: Light gray (#f3f4f6) for backgrounds and cards
- **Button style**: Large, rounded corners (12px+), thumb-friendly minimum 44px height
- **Font**: System fonts optimized for mobile readability, 16px base size
- **Layout**: Card-based design with generous spacing (16px+ between elements)
- **Icons**: Simple emoji icons (🎤 ✍️ 📊) for immediate recognition
- **Contrast**: High contrast ratios for accessibility on mobile screens

### 4.2 Page Design Overview
| Page Name | Module Name | UI Elements |
|-----------|-------------|-------------|
| Landing page | Hero section | Centered layout, large headline (24px+), prominent CTA button full-width on mobile |
| Landing page | Feature cards | Three horizontal cards with icons, 8px rounded corners, subtle shadows |
| Login page | Auth buttons | Full-width buttons, Google brand colors, large tap targets |
| Onboarding page | Band selection | Three large selectable cards, clear visual feedback on selection |
| Dashboard | Test cards | Two prominent cards with icons, generous padding, clear hierarchy |
| Speaking test page | Recording button | Large circular button with recording state feedback |
| Writing test page | Text area | Full-width textarea with word counter below, generous line height |
| Feedback page | Band score | Extra-large font size (32px+) for band score, high contrast display |

### 4.3 Responsiveness
Mobile-first design approach with 375px minimum width. All components optimized for touch interaction with minimum 44px tap targets. Layouts stack vertically with full-width elements. No hover states on mobile, focus on clear visual feedback for touch interactions.

### 4.4 Performance Considerations
- Minimal JavaScript for fast loading
- Optimized images and icons
- Progressive enhancement approach
- Offline-capable with service workers for core functionality