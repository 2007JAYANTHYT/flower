import { Component } from 'react'

export default class SceneErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Graphics context interrupted.' }
  }

  componentDidUpdate(prevProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: '' })
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            padding: 24,
            background: '#06030a',
            color: '#ffeef4',
            textAlign: 'center',
          }}
        >
          <div style={{ maxWidth: 380 }}>
            <div style={{ fontFamily: '"Cormorant Garamond", serif', fontSize: 30, marginBottom: 8 }}>
              Scene paused to protect graphics
            </div>
            <p style={{ fontSize: 13.5, opacity: 0.78, marginBottom: 18 }}>
              {this.state.message}
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                className="hg-pill"
                onClick={() => {
                  this.setState({ hasError: false, message: '' })
                  this.props.onReload?.()
                }}
              >
                ↻ Reload Scene
              </button>
              <button className="hg-pill" onClick={() => this.props.onNext?.()}>
                Next Surprise ›
              </button>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
