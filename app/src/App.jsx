import { useEffect, useState } from 'react'

import ActionFooter from './components/ActionFooter'
import HeroSection from './components/HeroSection'
import PromptDeck from './components/PromptDeck'
import TopNav from './components/TopNav'
import VerificationGrid from './components/VerificationGrid'
import { exampleQueries } from '../shared/exampleQueries'
import './App.css'

const placeholderResult = {
  parsedGoal: null,
  dashboard: {
    statusLabel: 'IDLE',
    hero: {
      title: 'AWAITING QUERY',
      subtitle: 'RESTAURANT / LIVE SEARCH',
      badge: 'STANDBY',
      attributes: [
        { label: 'LV2', active: false },
        { label: 'NOW', active: false },
        { label: '2 PPL', active: true },
        { label: 'RSV', active: false },
      ],
      address: 'Submit a natural language dining request to begin verification.',
      rating: null,
      priceLabel: 'unknown',
      mapsUri: null,
    },
    cards: {
      operation: { label: 'operation', value: 'idle', detail: 'not running yet' },
      gateScore: { label: 'gate score', filledSegments: 0, totalSegments: 8, detail: '0/8 stable' },
      diet: {
        label: 'diet scan',
        nodes: [
          { position: 'top', text: 'SAFE: ?' },
          { position: 'right', text: 'VEG: ?' },
          { position: 'bottom', text: 'RSV: ?' },
          { position: 'left', text: 'GRP: ?' },
        ],
        detail: 'waiting query...',
        checking: false,
      },
      budget: { label: 'budget variance', progressPercent: 18, detail: 'waiting query...', tone: 'default' },
    },
    logs: [],
    manualChecks: [],
    comparison: null,
    candidateQueue: [],
  },
}

function App() {
  const [query, setQuery] = useState(exampleQueries[0])
  const [result, setResult] = useState(placeholderResult)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const runEvaluation = async (nextQuery) => {
    setLoading(true)
    setError('')

    try {
      const response = await fetch('/api/agent/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: nextQuery }),
      })
      const payload = await response.json()

      if (!response.ok) {
        throw new Error(payload.error ?? 'Failed to evaluate query.')
      }

      setResult(payload)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void runEvaluation(exampleQueries[0])
    }, 0)

    return () => {
      window.clearTimeout(timer)
    }
  }, [])

  const handleSubmit = () => {
    void runEvaluation(query)
  }

  const handleExampleClick = (example) => {
    setQuery(example)
    void runEvaluation(example)
  }

  const dashboard = result.dashboard ?? placeholderResult.dashboard

  return (
    <main className="agent-shell">
      <PromptDeck
        query={query}
        onQueryChange={setQuery}
        onSubmit={handleSubmit}
        loading={loading}
        error={error}
        examples={exampleQueries}
        onExampleClick={handleExampleClick}
        parsedGoal={result.parsedGoal}
      />

      <div className="app-container">
        <TopNav statusLabel={loading ? 'EVALUATING' : dashboard.statusLabel} comparison={dashboard.comparison} />
        <HeroSection
          hero={dashboard.hero}
          candidateQueue={dashboard.candidateQueue}
          comparison={dashboard.comparison}
        />
        <VerificationGrid cards={dashboard.cards} />
        <ActionFooter
          logs={dashboard.logs}
          manualChecks={dashboard.manualChecks}
          primaryUrl={dashboard.hero.mapsUri}
          onReset={() => {
            setQuery(exampleQueries[0])
            setResult(placeholderResult)
            setError('')
          }}
        />
      </div>
    </main>
  )
}

export default App
