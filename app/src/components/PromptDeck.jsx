function PromptDeck({
  query,
  onQueryChange,
  onSubmit,
  loading,
  error,
  examples,
  onExampleClick,
  parsedGoal,
}) {
  return (
    <section className="prompt-deck">
      <div className="prompt-deck__header">
        <div>
          <div className="prompt-deck__eyebrow">Request Deck</div>
          <h1 className="prompt-deck__title">Natural language request to AGE restaurant agent</h1>
        </div>
        <button className="prompt-deck__run" onClick={onSubmit} disabled={loading}>
          {loading ? 'Running...' : 'Run AGE'}
        </button>
      </div>

      <div className="prompt-deck__grid">
        <label className="prompt-editor">
          <span className="prompt-editor__label">Query</span>
          <textarea
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="성수역 근처 4명 예약 가능한 오마카세 추천해줘..."
          />
        </label>

        <div className="parsed-panel">
          <div className="parsed-panel__label">Parsed intent</div>
          <div className="parsed-grid">
            <div className="parsed-cell">
              <span>Location</span>
              <strong>{parsedGoal?.locationQuery ?? 'Pending'}</strong>
            </div>
            <div className="parsed-cell">
              <span>Party</span>
              <strong>{parsedGoal ? `${parsedGoal.partySize} people` : 'Pending'}</strong>
            </div>
            <div className="parsed-cell">
              <span>Budget</span>
              <strong>{parsedGoal ? `LV${parsedGoal.maxPriceLevel}` : 'Pending'}</strong>
            </div>
            <div className="parsed-cell">
              <span>Diet</span>
              <strong>
                {parsedGoal
                  ? parsedGoal.allergyPrimaryCode ?? (parsedGoal.requiresVegetarianFood ? 'VEG' : 'NONE')
                  : 'Pending'}
              </strong>
            </div>
          </div>
        </div>
      </div>

      <div className="examples-strip">
        {examples.map((example) => (
          <button key={example} className="example-chip" onClick={() => onExampleClick(example)} disabled={loading}>
            {example}
          </button>
        ))}
      </div>

      {error ? <div className="error-banner">{error}</div> : null}
    </section>
  )
}

export default PromptDeck
