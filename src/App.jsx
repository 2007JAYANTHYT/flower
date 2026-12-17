import { useEffect } from 'react'
import { useGiftStore } from './store/giftStore'
import { ensureAudio } from './audio/soundscape'
import GiftIntro from './components/GiftIntro'
import SurpriseDock from './components/SurpriseDock'
import PersonalizeModal from './components/PersonalizeModal'
import SceneErrorBoundary from './components/SceneErrorBoundary'

import LoveWordsFlowerExperience from './experiences/love-words-flower/LoveWordsFlowerExperience'
import HerGardenExperience from './experiences/her-garden/HerGardenExperience'
import ParticleRoseBouquetExperience from './experiences/particle-rose-bouquet/ParticleRoseBouquetExperience'
import LoveHeartTDExperience from './experiences/love-heart-td/LoveHeartTDExperience'
import CodeSakuraExperience from './experiences/code-sakura/CodeSakuraExperience'

import WishLanternSky from './experiences/surprises/WishLanternSky'
import CrystalAuroraRose from './experiences/surprises/CrystalAuroraRose'
import OrigamiLoveLetter from './experiences/surprises/OrigamiLoveLetter'
import SoundgardenSymphony from './experiences/surprises/SoundgardenSymphony'
import InfinityFireworks from './experiences/surprises/InfinityFireworks'
import TouchBloomMeadow from './experiences/surprises/TouchBloomMeadow'
import GalaxyHeartOracle from './experiences/surprises/GalaxyHeartOracle'
import VelvetRingProposal from './experiences/surprises/VelvetRingProposal'
import SkywritingProposal from './experiences/surprises/SkywritingProposal'
import MemoryProposalPath from './experiences/surprises/MemoryProposalPath'

export default function App() {
  const {
    activeId,
    showIntro,
    recipientName,
    senderName,
    loveNote,
    proposalQuestion,
    petalMessages,
    paused,
    playId,
    togglePause,
    replay,
    prevExperience,
    nextExperience,
    set,
  } = useGiftStore()

  // Unlock Web Audio on first tap/click anywhere (required on Android Chrome)
  useEffect(() => {
    const unlock = () => ensureAudio()
    window.addEventListener('pointerdown', unlock, { once: true, passive: true })
    return () => window.removeEventListener('pointerdown', unlock)
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
      if (e.code === 'Space') {
        e.preventDefault()
        togglePause()
      } else if (e.key === 'r' || e.key === 'R') {
        replay()
      } else if (e.key === 'h' || e.key === 'H') {
        set((s) => ({ uiHidden: !s.uiHidden }))
      } else if (e.key === 'f' || e.key === 'F') {
        if (document.fullscreenElement) document.exitFullscreen?.()
        else document.documentElement.requestFullscreen?.()
      } else if (e.key === '[' || e.key === 'ArrowLeft') {
        prevExperience()
      } else if (e.key === ']' || e.key === 'ArrowRight') {
        nextExperience()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [togglePause, replay, prevExperience, nextExperience, set])

  const effectivePaused = paused || showIntro

  const renderActive = () => {
    switch (activeId) {
      case 'love-words-flower':
        return <LoveWordsFlowerExperience playId={playId} paused={effectivePaused} recipientName={recipientName} />
      case 'her-garden':
        return <HerGardenExperience playId={playId} paused={effectivePaused} recipientName={recipientName} />
      case 'particle-rose-bouquet':
        return <ParticleRoseBouquetExperience playId={playId} paused={effectivePaused} />
      case 'love-heart-td':
        return <LoveHeartTDExperience playId={playId} paused={effectivePaused} recipientName={recipientName} />
      case 'code-sakura':
        return <CodeSakuraExperience playId={playId} paused={effectivePaused} />
      case 'wish-lantern-sky':
        return <WishLanternSky paused={effectivePaused} recipientName={recipientName} />
      case 'crystal-aurora-rose':
        return <CrystalAuroraRose paused={effectivePaused} />
      case 'origami-love-letter':
        return (
          <OrigamiLoveLetter
            playId={playId}
            paused={effectivePaused}
            recipientName={recipientName}
            senderName={senderName}
            loveNote={loveNote}
            petalMessages={petalMessages}
          />
        )
      case 'soundgarden-symphony':
        return <SoundgardenSymphony paused={effectivePaused} />
      case 'infinity-fireworks':
        return <InfinityFireworks paused={effectivePaused} recipientName={recipientName} />
      case 'touch-bloom-meadow':
        return <TouchBloomMeadow paused={effectivePaused} recipientName={recipientName} />
      case 'galaxy-heart-oracle':
        return <GalaxyHeartOracle paused={effectivePaused} recipientName={recipientName} senderName={senderName} />
      case 'velvet-ring-proposal':
        return (
          <VelvetRingProposal
            playId={playId}
            paused={effectivePaused}
            recipientName={recipientName}
            senderName={senderName}
            proposalQuestion={proposalQuestion}
          />
        )
      case 'skywriting-proposal':
        return (
          <SkywritingProposal
            playId={playId}
            paused={effectivePaused}
            recipientName={recipientName}
            senderName={senderName}
            proposalQuestion={proposalQuestion}
          />
        )
      case 'memory-proposal-path':
        return (
          <MemoryProposalPath
            playId={playId}
            paused={effectivePaused}
            recipientName={recipientName}
            senderName={senderName}
            proposalQuestion={proposalQuestion}
          />
        )
      default:
        return null
    }
  }

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100dvh', overflow: 'hidden', background: '#040206' }}>
      <SceneErrorBoundary resetKey={`${activeId}-${playId}`} onReload={replay} onNext={nextExperience}>
        {renderActive()}
      </SceneErrorBoundary>
      {!showIntro && <SurpriseDock />}
      {showIntro && <GiftIntro />}
      <PersonalizeModal />
    </div>
  )
}
