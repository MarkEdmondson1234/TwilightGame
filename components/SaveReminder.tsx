import { useIsTinyTouchScreen } from '../hooks/useIsTinyTouchScreen';
import { COTTAGE_COLOURS as colours, COTTAGE_FONTS } from '../utils/transitionIcons';
import { Z_QUEST_GUIDANCE, Z_QUEST_GUIDANCE_RAISED } from '../zIndex';
import './ActivityInvitation.css';

interface Props {
  /** Signed in the old way: ask them to do it again, rather than suggest an account */
  signInAgain?: boolean;
  onOpenAccount: () => void;
  onLater: () => void;
}

/** Suggests an account once there is progress worth keeping — see hooks/useSaveReminder.ts. */
export default function SaveReminder({ signInAgain, onOpenAccount, onLater }: Props) {
  const isTinyScreen = useIsTinyTouchScreen();
  return (
    <aside
      className="activity-invitation save-reminder"
      aria-label={signInAgain ? 'Sign in again' : 'Save your garden'}
      style={{
        zIndex: isTinyScreen ? Z_QUEST_GUIDANCE_RAISED : Z_QUEST_GUIDANCE,
        background: colours.parchmentLight,
        color: colours.darkBrownText,
        borderColor: colours.warmBrownBorder,
        fontFamily: COTTAGE_FONTS.body,
      }}
    >
      {signInAgain ? (
        <>
          <strong>Please sign in again</strong>
          <p>Signing in has changed. Until you do it again, your friends cannot see you.</p>
        </>
      ) : (
        <>
          <strong>Save your garden</strong>
          <p>Your garden is only kept on this device. An account keeps it safe.</p>
          {/* Above the buttons, so it is read first: signing in to an existing account
              loads that account's game in place of this one. */}
          <p>Already have one? Signing in opens the game saved there instead of this one.</p>
        </>
      )}
      <div className="activity-invitation-actions">
        <button onClick={onOpenAccount}>{signInAgain ? 'Sign in' : 'Make an account'}</button>
        <button onClick={onLater}>Later</button>
      </div>
    </aside>
  );
}
