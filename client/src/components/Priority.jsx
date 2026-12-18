const LABELS = { high: 'High', medium: 'Medium', low: 'Low' };

/** Three bars, filled by level, so priority never relies on colour alone. */
export function Priority({ level }) {
  return (
    <span className={`priority is-${level}`}>
      <span className="priority-bars" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {LABELS[level]}
      <span className="sr-only"> priority</span>
    </span>
  );
}
