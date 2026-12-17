import { useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import languages from './utils/languageData.json'
import { loadFonts } from './utils/fonts'
import { buildAtlas } from './utils/textAtlas'
import { buildFlower } from './utils/petalCoordinates'
import { getSafeDpr, isMobileDevice } from '../../utils/device'
import Experience from './components/Experience'

let cachedData = null
let loadingPromise = null

function getFlowerData() {
  if (cachedData) return Promise.resolve(cachedData)
  if (!loadingPromise) {
    loadingPromise = loadFonts().then((stacks) => {
      const atlas = buildAtlas(languages, stacks)
      const mobile = isMobileDevice()
      const flower = buildFlower(atlas.entries, { density: mobile ? 0.45 : 1 })
      cachedData = { atlas, flower }
      return cachedData
    })
  }
  return loadingPromise
}

export default function LoveWordsFlowerExperience({ playId, paused, recipientName }) {
  const [data, setData] = useState(cachedData)

  useEffect(() => {
    let alive = true
    if (!data) {
      getFlowerData().then((res) => {
        if (alive) setData(res)
      })
    }
    return () => {
      alive = false
    }
  }, [data])

  const quoteText = recipientName?.trim()
    ? `For ${recipientName.trim()} — My Maa, Nanna, Pandi\nLove has no language,\nyet every language knows how to express it.`
    : 'Love has no language,\nyet every language knows how to express it.'

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#070306' }}>
      <Canvas
        dpr={getSafeDpr()}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ fov: 38, near: 0.05, far: 250, position: [3, 2, 4] }}
      >
        {data && (
          <Experience
            key={playId}
            atlas={data.atlas}
            flower={data.flower}
            playId={playId}
            paused={paused}
            quoteText={quoteText}
          />
        )}
      </Canvas>
      {!data && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            color: 'rgba(255,220,235,0.75)',
            fontFamily: '"Cormorant Garamond", serif',
            fontSize: 22,
            letterSpacing: '0.04em',
          }}
        >
          Shaping 117 languages of love…
        </div>
      )}
    </div>
  )
}
