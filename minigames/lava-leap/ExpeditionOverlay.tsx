import React from 'react';
import { BRANCHES, COURSES, type CourseId } from './courses';
import { CrystalArtwork } from './CrystalArtwork';
import type { State } from './engine';
import type { PlayMode } from './multiplayer';
interface Props {
  mode: 'intro' | 'playing' | 'paused';
  frame: State;
  totalGems: number;
  availableGems: number;
  playtest: boolean;
  /** Set in a lava level, which has one stage rather than the whole expedition. */
  levelStage?: CourseId | null;
  playMode?: PlayMode;
  chooseMode?: (mode: 'coop' | 'race') => void;
  saved: { completed?: boolean; routesCompleted?: CourseId[] };
  startBranch: (id: CourseId) => void;
  finish: () => void;
  setMode: (mode: 'intro' | 'playing' | 'paused') => void;
  returnToCheckpoint: () => void;
}
export function ExpeditionOverlay({
  mode,
  frame,
  totalGems,
  availableGems,
  playtest,
  levelStage = null,
  playMode = 'solo',
  chooseMode,
  saved,
  startBranch,
  finish,
  setMode,
  returnToCheckpoint,
}: Props) {
  const course = COURSES[frame.courseId];
  const atJunction = !levelStage && frame.courseId === 'lava';
  const firstTime = levelStage ? !saved.routesCompleted?.includes(levelStage) : !saved.completed;
  return (
    <>
      {(mode !== 'playing' || frame.won) && (
        <div className="ll-overlay">
          <section className="ll-panel">
            <span className="ll-panel-icon">❄ &nbsp; ≈</span>
            <h2>
              {frame.won
                ? atJunction
                  ? 'Three paths into the deep'
                  : `${course.name} complete!`
                : mode === 'paused'
                  ? 'A moment to breathe'
                  : levelStage
                    ? COURSES[levelStage].name
                    : 'A little courage. A little crystal magic.'}
            </h2>
            {frame.won && atJunction ? (
              <>
                <p>
                  You found the Earth crystal! It seals nearby vents and linked groups for four
                  seconds. Choose a passage: each leads through a different cavern.
                </p>
                <div className="ll-route-choice">
                  {BRANCHES.map((id) => (
                    <button key={id} onClick={() => startBranch(id)}>
                      <CrystalArtwork crystal={COURSES[id].power} size={46} />
                      <strong>{COURSES[id].name}</strong>
                      <span>{COURSES[id].description}</span>
                      <small>
                        {saved.routesCompleted?.includes(id) ? 'Explored before' : 'New passage'}
                      </small>
                    </button>
                  ))}
                </div>
              </>
            ) : frame.won ? (
              <>
                <p>
                  You found {totalGems} of {availableGems} treasures.{' '}
                  {playtest
                    ? 'Practice complete. Your saved adventure is unchanged.'
                    : firstTime
                      ? 'Your first crossing earns 30 gold.'
                      : levelStage
                        ? 'Come back whenever you like.'
                        : 'Try another route next time.'}
                  {levelStage === 'lava' && ' You found the Earth crystal, too!'}
                </p>
                <button onClick={finish}>Return to the caverns</button>
              </>
            ) : mode === 'paused' ? (
              <>
                <p>
                  {playMode === 'solo'
                    ? 'Your adventure is paused.'
                    : 'Your controls are paused. Your friend and the cavern keep going.'}
                </p>
                <button onClick={() => setMode('playing')}>Keep exploring</button>
                <button
                  onClick={() => {
                    returnToCheckpoint();
                    setMode('playing');
                  }}
                >
                  Return to checkpoint
                </button>
              </>
            ) : (
              <>
                <p>
                  {levelStage
                    ? `${COURSES[levelStage].description} Reach the far side and Cinder will raise the bridge that leads deeper.`
                    : 'Cross the lava rivers, discover Wind and Earth, then choose one of three cave passages.'}{' '}
                  Falls bring you back to a safe haven with your treasures intact.
                </p>
                <p>
                  <strong>Move:</strong> A/D or arrows · <strong>Jump:</strong> W / ↑
                  <br />
                  <strong>Power:</strong> Space · <strong>Choose crystal:</strong> 1/2/3
                  <br />
                  You can also use the buttons below.
                </p>
                <p>
                  Chutes glow amber before erupting. Stop on safe ground and watch their rhythm.
                </p>
                <button onClick={() => setMode('playing')}>Enter the cavern</button>
                {chooseMode && !playtest && (
                  <div className="ll-mode-options">
                    <button onClick={() => chooseMode('coop')}>Co-op with a friend</button>
                    <button onClick={() => chooseMode('race')}>Race a friend · split screen</button>
                    <p>
                      Co-op shares Frost platforms, Earth seals, treasures and checkpoints. Wind
                      lifts its owner.
                    </p>
                    <p>
                      Race to the crystal junction on two devices, with all three crystals unlocked.
                      Nearby rivals can be slowed by Frost, pushed by Wind or briefly power-blocked
                      by Earth. Your own crystal still helps you.
                    </p>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
