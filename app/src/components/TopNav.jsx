function TopNav({ statusLabel, comparison }) {
  return (
    <div className="top-nav">
      <span>AGE_RSV // V.4.2</span>
      <span>
        STATUS: {statusLabel}
        {comparison ? ` / COST ${comparison.ageCost} VS ${comparison.baselineCost}` : ''}
      </span>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <line x1="3" y1="12" x2="21" y2="12" />
        <line x1="3" y1="6" x2="21" y2="6" />
        <line x1="3" y1="18" x2="21" y2="18" />
      </svg>
    </div>
  )
}

export default TopNav
