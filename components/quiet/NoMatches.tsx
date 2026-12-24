/** Parents: no game matches the search and the filters. */
export function NoMatches({ text, clear }: { text?: string; clear: () => void }) {
  return (
    <div className="empty panel">
      <img src="/brand/mascot-parent.svg" alt="" width={72} style={{ transform: 'rotate(-8deg)' }} />
      <p style={{ fontSize: 19, fontWeight: 800 }}>{text || 'Nothing matches all of those.'}</p>
      <button type="button" className="btn-clear" onClick={clear}>
        Clear filters
      </button>
    </div>
  )
}
