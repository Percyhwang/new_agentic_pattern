function HeroSection({ hero, candidateQueue, comparison }) {
  return (
    <section className="hero-section">
      <div className="hero-title-group">
        <div className="hero-title">{hero.title}</div>
        <div className="hero-subtitle">
          {hero.subtitle}
          <span className="badge-green">{hero.badge}</span>
        </div>
        <div className="hero-meta">
          <span>{hero.address}</span>
          <span>{hero.rating ? `RATING ${hero.rating}` : 'NO LIVE RATING'}</span>
          <span>{hero.priceLabel}</span>
        </div>
        <div className="attribute-row">
          {hero.attributes.map((attribute) => (
            <div key={attribute.label} className={`octagon-wrapper ${attribute.active ? 'active' : ''}`}>
              <div className="octagon-bg" />
              <div className="octagon-inner">{attribute.label}</div>
            </div>
          ))}
        </div>
      </div>

      <aside className="queue-card">
        <div className="queue-card__head">
          <span>Candidate queue</span>
          {comparison ? <span>save {comparison.costSaved}</span> : null}
        </div>
        <div className="queue-list">
          {candidateQueue.slice(0, 4).map((candidate) => (
            <div key={`${candidate.rank}-${candidate.name}`} className="queue-item">
              <div className="queue-item__rank">{String(candidate.rank).padStart(2, '0')}</div>
              <div className="queue-item__body">
                <strong>{candidate.name}</strong>
                <span>{candidate.priceLabel}</span>
              </div>
            </div>
          ))}
        </div>
      </aside>
    </section>
  )
}

export default HeroSection
