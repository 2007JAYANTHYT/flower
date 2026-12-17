import { useState } from 'react'
import { useGiftStore } from '../store/giftStore'

const PROPOSAL_PRESETS = [
  'Will you marry me?',
  'Will you be mine forever?',
  'Will you be my Valentine?',
  'Grow old with me?',
]

export default function PersonalizeModal() {
  const {
    personalizeOpen,
    recipientName,
    senderName,
    loveNote,
    proposalQuestion,
    petalMessages,
    set,
    updatePetalMessage,
    buildShareUrl,
  } = useGiftStore()

  const [copied, setCopied] = useState(false)
  const [showPetals, setShowPetals] = useState(false)

  if (!personalizeOpen) return null

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(buildShareUrl())
      setCopied(true)
      setTimeout(() => setCopied(false), 2400)
    } catch {
      // Fallback if clipboard denied
    }
  }

  return (
    <div className="modal-backdrop" onClick={() => set({ personalizeOpen: false })}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <div style={{ fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#ff9ec0' }}>
              Make It Yours
            </div>
            <h2 style={{ margin: '4px 0 0', fontFamily: '"Cormorant Garamond", serif', fontSize: 30 }}>
              Personalize This Gift
            </h2>
          </div>
          <button className="hg-mini-btn" onClick={() => set({ personalizeOpen: false })} aria-label="Close">
            ✕
          </button>
        </div>

        <p style={{ margin: '0 0 18px', fontSize: 13, color: 'rgba(255,235,244,0.75)', lineHeight: 1.55 }}>
          Your recipient’s name appears in the firefly skywriting of <em>Her Garden</em>, the closing quote of{' '}
          <em>The Language of Love</em>, the <em>Wax-Sealed Lotus</em>, and the <em>Infinity Finale</em>.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div className="modal-field">
            <label>Recipient Name</label>
            <input
              value={recipientName}
              onChange={(e) => set({ recipientName: e.target.value })}
              placeholder="e.g. Maya"
              maxLength={32}
            />
          </div>
          <div className="modal-field">
            <label>Your Name</label>
            <input
              value={senderName}
              onChange={(e) => set({ senderName: e.target.value })}
              placeholder="e.g. Aarav"
              maxLength={32}
            />
          </div>
        </div>

        <div className="modal-field">
          <label>Personal Dedication / Love Letter</label>
          <textarea
            rows={3}
            value={loveNote}
            onChange={(e) => set({ loveNote: e.target.value })}
            maxLength={260}
          />
        </div>

        <div className="modal-field">
          <label>Proposal Question (Worlds 13–15)</label>
          <input
            value={proposalQuestion}
            onChange={(e) => set({ proposalQuestion: e.target.value })}
            placeholder="Will you marry me?"
            maxLength={80}
          />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
            {PROPOSAL_PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => set({ proposalQuestion: p })}
                style={{
                  padding: '4px 10px',
                  borderRadius: 999,
                  border: '1px solid rgba(255, 190, 215, 0.28)',
                  background: proposalQuestion === p ? 'rgba(255, 95, 150, 0.28)' : 'rgba(255,255,255,0.05)',
                  color: '#ffe8f0',
                  fontSize: 11.5,
                  cursor: 'pointer',
                }}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <button
            onClick={() => setShowPetals((v) => !v)}
            style={{
              background: 'none',
              border: 'none',
              color: '#ffafd0',
              fontSize: 12.5,
              cursor: 'pointer',
              padding: 0,
              textDecoration: 'underline',
            }}
          >
            {showPetals ? '▾ Hide 12 Secret Lotus Petal Notes' : '▸ Customize the 12 Secret Lotus Petal Notes'}
          </button>
          {showPetals && (
            <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
              {petalMessages.map((msg, i) => (
                <input
                  key={i}
                  value={msg}
                  onChange={(e) => updatePetalMessage(i, e.target.value)}
                  placeholder={`Petal ${i + 1}`}
                  style={{
                    width: '100%',
                    padding: '7px 10px',
                    borderRadius: 10,
                    border: '1px solid rgba(255,255,255,0.14)',
                    background: 'rgba(255,255,255,0.05)',
                    color: '#fff',
                    fontSize: 12.5,
                  }}
                />
              ))}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.12)' }}>
          <button className="hg-pill" onClick={copyLink}>
            {copied ? '✓ Shareable Link Copied!' : '🔗 Copy Shareable Gift Link'}
          </button>
          <button className="intro-btn-primary" style={{ padding: '10px 22px' }} onClick={() => set({ personalizeOpen: false })}>
            Done
          </button>
        </div>

        <div style={{ marginTop: 16, fontSize: 11.5, color: 'rgba(255,220,235,0.5)' }}>
          Original reels 01–05 inspired by &amp; adapted from <strong>Arpita Tech AI</strong> (github.com/Argupta99/creative-code-reels).
        </div>
      </div>
    </div>
  )
}
