import React, { lazy, Suspense } from 'react';
import { Z_HELP_BROWSER } from '../zIndex';
import MobileMenuShell from './MobileMenuShell';
import type HelpBrowser from './HelpBrowser';

type Props = React.ComponentProps<typeof HelpBrowser>;

// A tab left open across a deploy can ask for a chunk that no longer exists.
function HelpUnavailable({ onClose }: Props) {
  return (
    <MobileMenuShell zIndex={Z_HELP_BROWSER} className="bg-black/70 text-white">
      <div className="text-center">
        <p>Help couldn’t load. Try refreshing the game.</p>
        <button className="mt-2 rounded bg-white px-4 py-3 text-black" onClick={onClose}>
          Close
        </button>
      </div>
    </MobileMenuShell>
  );
}

const Browser = lazy(() => import('./HelpBrowser').catch(() => ({ default: HelpUnavailable })));

export default function LazyHelpBrowser(props: Props) {
  return (
    <Suspense
      fallback={
        <MobileMenuShell zIndex={Z_HELP_BROWSER} className="bg-black/70">
          {null}
        </MobileMenuShell>
      }
    >
      <Browser {...props} />
    </Suspense>
  );
}
