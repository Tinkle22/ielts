# Deploys IELTS Edge Functions to the production Supabase project.
# Prerequisites: `npx supabase login` (or set SUPABASE_ACCESS_TOKEN).

$ErrorActionPreference = "Stop"
$ProjectRef = "ieqfynzouxoedbbcrgei"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

$functions = @(
  "speaking-evaluate",
  "speaking-adapt",
  "writing-evaluate",
  "tts",
  "ai-tutor",
  "session",
  "billing-lenco",
  "billing-dpo-recurring"
)

Write-Host "Deploying: $($functions -join ', ')"
npx supabase functions deploy @functions --project-ref $ProjectRef

Write-Host @"

Next: set secrets (if not already set):

npx supabase secrets set ``
  OPENROUTER_API_KEY=... ``
  AI_TEXT_MODEL=openai/gpt-4o-mini ``
  AI_STT_MODEL=openai/whisper-1 ``
  AI_TTS_MODEL=openai/gpt-4o-mini-tts-2025-12-15 ``
  AI_TTS_VOICE=nova ``
  LIPILA_API_KEY=... ``
  LIPILA_API_BASE_URL=https://blz.lipila.io ``
  LIPILA_CALLBACK_BASE_URL=https://ieltsprep.digital ``
  DPO_COMPANY_TOKEN=... ``
  DPO_SERVICE_TYPE=... ``
  --project-ref $ProjectRef

"@
