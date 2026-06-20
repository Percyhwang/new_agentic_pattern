function VerificationGrid({ cards }) {
  return (
    <section className="verification-grid">
      <div className="card">
        <div className="card-label">{cards.operation.label}</div>
        <div className="status-large">{cards.operation.value}</div>
        <div className="card-value-bottom">{cards.operation.detail}</div>
      </div>

      <div className="card">
        <div className="card-label">{cards.gateScore.label}</div>
        <div className="segmented-container">
          <div className="segmented-track">
            {Array.from({ length: cards.gateScore.totalSegments }).map((_, index) => (
              <div
                key={index}
                className={`segment ${index < cards.gateScore.filledSegments ? 'filled' : ''}`}
              />
            ))}
          </div>
        </div>
        <div className="card-value-bottom">{cards.gateScore.detail}</div>
      </div>

      <div className="card">
        <div className="card-label">{cards.diet.label}</div>
        <div className={`diamond-layout ${cards.diet.checking ? 'is-checking' : ''}`}>
          {cards.diet.nodes.map((node) => (
            <div key={node.position} className={`diamond-item dt-${node.position}`}>
              {node.text}
            </div>
          ))}
          <div className="diamond-center" />
        </div>
        <div className="card-value-bottom">{cards.diet.detail}</div>
      </div>

      <div className={`card ${cards.budget.tone === 'warning' ? 'warning' : ''}`}>
        <div className="card-label">{cards.budget.label}</div>
        <div className="progress-container">
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${cards.budget.progressPercent}%` }} />
          </div>
        </div>
        <div className="card-value-bottom">{cards.budget.detail}</div>
      </div>
    </section>
  )
}

export default VerificationGrid
