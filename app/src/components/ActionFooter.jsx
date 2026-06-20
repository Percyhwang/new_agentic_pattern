function ActionFooter({ logs, manualChecks, primaryUrl, onReset }) {
  const hasPrimary = Boolean(primaryUrl)

  return (
    <section className="action-footer">
      <div className="log-panel">
        {logs.map((entry) => (
          <div key={`${entry.time}-${entry.message}`} className={`log-line log-line--${entry.tone}`}>
            <span className="log-time">&gt; {entry.time}</span>
            <span>{entry.message}</span>
          </div>
        ))}
        {manualChecks.slice(0, 2).map((check) => (
          <div key={check} className="log-line log-line--warning">
            <span className="log-time">&gt; GATE</span>
            <span>{check}</span>
          </div>
        ))}
      </div>

      <div className="action-buttons">
        <button className="btn-circle secondary" onClick={onReset}>
          Reset
        </button>
        <a
          className={`btn-circle ${hasPrimary ? '' : 'btn-circle--disabled'}`}
          href={hasPrimary ? primaryUrl : undefined}
          target="_blank"
          rel="noreferrer"
          onClick={(event) => {
            if (!hasPrimary) {
              event.preventDefault()
            }
          }}
        >
          {hasPrimary ? 'Open Maps' : 'No Target'}
        </a>
      </div>
    </section>
  )
}

export default ActionFooter
