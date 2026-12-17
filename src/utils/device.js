// Shared Android / Mobile Web capability helpers

export function isMobileDevice() {
  if (typeof window === 'undefined') return false
  return (
    window.innerWidth < 820 ||
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 0 && window.matchMedia?.('(pointer: coarse)').matches)
  )
}

export function getSafeDpr() {
  const mobile = isMobileDevice()
  const raw = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
  return mobile ? [1, Math.min(raw, 1.5)] : [1, Math.min(raw, 2)]
}

export function getReflectorResolution() {
  return isMobileDevice() ? 256 : 512
}
