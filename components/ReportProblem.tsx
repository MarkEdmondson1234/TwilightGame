/**
 * "Report a problem": a button, and the form it opens. The picture is taken as
 * the button is pressed, from the world canvas (utils/reportPicture.ts), and
 * the rest from utils/problemReport.ts. Hidden when reports cannot be sent.
 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Z_REPORT_PROBLEM } from '../zIndex';
import { canSendPlayerReports } from '../utils/errorReporting';
import { MAX_MESSAGE, sendProblemReport } from '../utils/problemReport';
import { takeReportPicture } from '../utils/reportPicture';
import MobileMenuShell from './MobileMenuShell';
import './ReportProblem.css';

/** Outlives the form, so closing it by accident or a failed send loses nothing typed. */
let draft = '';

interface ReportProblemButtonProps {
  className?: string;
  style?: React.CSSProperties;
  /** On the crash screen: there is no world left to photograph. */
  afterCrash?: boolean;
}

export default function ReportProblemButton({
  className,
  style,
  afterCrash = false,
}: ReportProblemButtonProps) {
  const [picture, setPicture] = useState<Promise<Blob | null> | null>(null);
  if (!canSendPlayerReports()) return null;
  return (
    <>
      <button
        type="button"
        className={className}
        style={style}
        onClick={() => setPicture(afterCrash ? Promise.resolve(null) : takeReportPicture())}
      >
        Report a problem
      </button>
      {picture &&
        createPortal(
          <ReportProblemForm
            picture={picture}
            afterCrash={afterCrash}
            onClose={() => setPicture(null)}
          />,
          document.body
        )}
    </>
  );
}

interface ReportProblemFormProps {
  picture: Promise<Blob | null>;
  afterCrash?: boolean;
  onClose: () => void;
}

type SendState = 'writing' | 'sending' | 'sent' | 'failed';

export function ReportProblemForm({ picture, afterCrash, onClose }: ReportProblemFormProps) {
  const [text, setText] = useState(draft);
  const [state, setState] = useState<SendState>('writing');
  const [blob, setBlob] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [includePicture, setIncludePicture] = useState(true);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    let url: string | null = null;
    let closed = false;
    void picture.then((taken) => {
      if (closed || !taken) return;
      url = URL.createObjectURL(taken);
      setBlob(taken);
      setPreview(url);
    });
    return () => {
      closed = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [picture]);

  useEffect(() => {
    // On a touch screen, focusing the box would raise the keyboard over the form.
    const typesOnScreen = window.matchMedia?.('(pointer: coarse)').matches;
    (typesOnScreen ? dialogRef : boxRef).current?.focus();
    // The game listens for keys on window. Without this, Escape closes Help
    // underneath and a letter pressed on a button walks the player about.
    const onKeyDown = (event: KeyboardEvent) => {
      event.stopImmediatePropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  const send = async () => {
    setState('sending');
    try {
      await sendProblemReport(text, includePicture ? blob : null, afterCrash);
      draft = '';
      setText('');
      setState('sent');
    } catch (error) {
      console.warn('[ReportProblem] Not sent:', error);
      setState('failed');
    }
  };

  return (
    <MobileMenuShell className="bg-black/70" zIndex={Z_REPORT_PROBLEM}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Report a problem"
        tabIndex={-1}
        className="report-problem"
      >
        {state === 'sent' ? (
          <>
            <h2 role="status">Sent. Thank you!</h2>
            <p>Your report has arrived. It helps us mend the game.</p>
            <div className="report-problem-actions">
              <button type="button" className="report-problem-send" onClick={onClose}>
                Back to the game
              </button>
            </div>
          </>
        ) : (
          <>
            <h2>Report a problem</h2>
            <div className="report-problem-body">
              <div className="report-problem-words">
                <label htmlFor="report-problem-text">What went wrong?</label>
                <textarea
                  id="report-problem-text"
                  ref={boxRef}
                  value={text}
                  maxLength={MAX_MESSAGE}
                  disabled={state === 'sending'}
                  onChange={(event) => {
                    draft = event.target.value;
                    setText(draft);
                  }}
                />
              </div>
              {preview && (
                <div className="report-problem-picture">
                  <img
                    src={preview}
                    alt="The game just now"
                    className={includePicture ? '' : 'report-problem-left-out'}
                  />
                  <label>
                    <input
                      type="checkbox"
                      checked={includePicture}
                      disabled={state === 'sending'}
                      onChange={(event) => setIncludePicture(event.target.checked)}
                    />
                    Send this picture too
                  </label>
                </div>
              )}
            </div>
            <p>
              We get your words{preview && includePicture ? ', this picture' : ''}, what you were
              doing in the game, what kind of device you have, roughly where you are (your town), and
              your player number if you are signed in. Please don’t write your name or anyone else’s.
            </p>
            {state === 'failed' && (
              <p
                role="alert"
                className="report-problem-failed"
                ref={(message) => message?.scrollIntoView?.({ block: 'nearest' })}
              >
                That did not send. Your words are still here. Check the internet and try again.
              </p>
            )}
            <div className="report-problem-actions">
              <button type="button" onClick={onClose}>
                Close
              </button>
              <button
                type="button"
                className="report-problem-send"
                disabled={!text.trim() || state === 'sending'}
                onClick={() => void send()}
              >
                {state === 'sending' ? 'Sending…' : state === 'failed' ? 'Try again' : 'Send'}
              </button>
            </div>
          </>
        )}
      </div>
    </MobileMenuShell>
  );
}
