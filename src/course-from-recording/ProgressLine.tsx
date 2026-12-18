export interface Progress {
  /**
   * - waiting: nothing is being done yet, so there is no progress;
   * - starting: at work, but how far isn't known yet;
   * - moving: ``percent`` far;
   * - finishing: all of it is done but the last bit, which has no progress of its own.
   */
  state: 'waiting' | 'starting' | 'moving' | 'finishing';
  percent: number;
  /** What is being done, for screen readers. */
  label: string;
  /** Under the line: how far it is, and how long the rest takes. */
  soFar?: string;
  left?: string;
}

interface ProgressLineProps extends Progress {
  /** Drawn as a sound line. Only where the work goes through the recording: elsewhere it would mean nothing. */
  sound?: boolean;
}

/** How far the work has come: a bar that fills, with how far it is and how long the rest takes under it. */
const ProgressLine = ({
  state, percent, label, soFar = '', left = '', sound = false,
}: ProgressLineProps) => {
  const line = `recording-processing__line${sound ? ' recording-processing__line--sound' : ''}`;
  return (
    <div className="recording-processing__progress">
      {state === 'waiting' ? (
        <div className={`${line} recording-processing__line--waiting`} aria-hidden="true" />
      ) : (
        <div
          className={`${line} recording-processing__line--${state}`}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={state === 'moving' ? percent : undefined}
          aria-label={label}
        >
          <div
            className="recording-processing__line-fill"
            style={state === 'starting'
              ? undefined
              : { transform: `translateX(${(state === 'finishing' ? 100 : percent) - 100}%)` }}
          />
        </div>
      )}
      {(soFar || left) && (
        <p className="recording-processing__so-far">
          <span>{soFar}</span>
          <span>{left}</span>
        </p>
      )}
    </div>
  );
};

export default ProgressLine;
