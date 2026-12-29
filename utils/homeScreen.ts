import { isReturningFromSignIn } from '../firebase/sunholoAuth';
import type { SplashResume } from './splashResume';

/** iOS Home Screen apps and browsers supporting the display-mode query. */
export function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

/** Keep the title for first-time players and the Account page for sign-in returns. */
export function shouldAutoResume(resume: SplashResume | null): boolean {
  return resume !== null && isStandalone() && !isReturningFromSignIn();
}
