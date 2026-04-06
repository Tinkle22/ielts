import { ImageResponse } from 'next/og'

export const runtime = 'edge'

export const alt = 'IELTS PREP - AI IELTS Speaking and Writing Practice'
export const size = {
  width: 1200,
  height: 630,
}
export const contentType = 'image/png'

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 55%, #2563eb 100%)',
          color: '#ffffff',
          padding: '72px',
          fontFamily: 'Inter, Arial, sans-serif',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '12px',
            border: '1px solid rgba(255,255,255,0.25)',
            borderRadius: '999px',
            padding: '10px 18px',
            fontSize: '28px',
            fontWeight: 600,
            width: 'fit-content',
            background: 'rgba(255,255,255,0.08)',
          }}
        >
          IELTS PREP
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div style={{ fontSize: '72px', lineHeight: 1.05, fontWeight: 800, maxWidth: '920px' }}>
            AI IELTS Speaking and Writing Practice
          </div>
          <div style={{ fontSize: '34px', lineHeight: 1.3, color: 'rgba(255,255,255,0.9)', maxWidth: '980px' }}>
            Instant feedback, estimated band scores, and clear improvement steps.
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  )
}
