import { ASSIGNMENTS } from '../data/assignments';
import type { ClosedWeek } from '../engine/office';
import { Stamp } from './Art';
import { VerdictCard } from './VerdictCard';

function ArchivedWeek({ week }: { week: ClosedWeek }) {
  const accepted = week.entries.filter((entry) => entry.status === 'accepted').length;
  const points = week.entries.reduce((sum, entry) => sum + entry.points, 0);
  return (
    <details className="archive__week">
      <summary>
        <span className="archive__label">Week {week.weekNumber}</span>
        <span className="archive__meta">
          {accepted} of {week.entries.length} accepted · {points} Brownie Points
          {week.weekly ? ` · “${week.weekly.headline}”` : ' · no quarterly review requested'}
        </span>
      </summary>
      <div className="archive__body">
        {week.weekly && (
          <div className="archive__cert">
            <p className="archive__cert-title">Quarterly performance review</p>
            <div className="weekly__stamps">
              <Stamp label={week.weekly.rating} tone={week.weekly.promoted ? 'green' : 'ink'} small />
              <Stamp
                label={week.weekly.promoted ? 'Promoted' : 'Retained at current grade'}
                tone={week.weekly.promoted ? 'green' : 'orange'}
                small
              />
            </div>
            <p className="archive__quote">&ldquo;{week.weekly.quote}&rdquo;</p>
            <p className="archive__summary">{week.weekly.summary}</p>
            <p className="archive__closing">{week.weekly.closing}</p>
          </div>
        )}
        {week.entries.map((entry, index) => (
          <VerdictCard key={entry.assignmentId} task={ASSIGNMENTS[index]} entry={entry} showTeaser={false} />
        ))}
      </div>
    </details>
  );
}

/** Closed weeks stay on file: every verdict, Friday feedback and the quarterly review. */
export function Archive({ history }: { history: ClosedWeek[] }) {
  if (history.length === 0) return null;
  return (
    <section className="archive" aria-labelledby="archive-title">
      <p className="eyebrow">Personnel records</p>
      <h2 id="archive-title" className="archive__title">
        The archive
      </h2>
      <p className="archive__copy">
        Closed weeks stay on file. Open one to re-read Director ORACLE-9&rsquo;s verdicts, feedback and quarterly review.
      </p>
      <div className="archive__list">
        {history
          .slice()
          .reverse()
          .map((week) => (
            <ArchivedWeek key={week.weekNumber} week={week} />
          ))}
      </div>
    </section>
  );
}
