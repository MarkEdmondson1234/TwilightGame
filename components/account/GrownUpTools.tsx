/**
 * For grown-ups, under Account: a way to their children's logins, and for a
 * game admin, inviting another parent or teacher.
 */

import React, { useCallback, useEffect, useState } from 'react';
import type { AuthState } from '../../firebase/safe';
import { getAuthService } from '../../firebase/safe';
import { listInvites, myGroupUrl, sendInvite, type Invite } from '../../firebase/sunholoAuth';
import { reportError } from '../../utils/errorReporting';
import type { AccountColours } from './AccountSignIn';

const STATES: Record<Invite['state'], string> = {
  open: 'waiting',
  accepted: 'joined',
  expired: 'expired',
  cancelled: 'cancelled',
};
const REFUSALS: Record<string, string> = {
  INVALID_INPUT: 'Please check the email address and fill in every box.',
  ADMIN_ONLY: 'Only a game admin can send invites.',
  EMAIL_HAS_ACCOUNT: 'That person already has a login.',
  INVITE_OPEN: 'That person already has an invite waiting.',
};

const idToken = async (): Promise<string> => {
  const user = getAuthService().getState().user;
  if (!user) throw new Error('SIGN_IN_REQUIRED');
  return user.getIdToken();
};

const InviteGrownUps: React.FC<{ colours: AccountColours }> = ({ colours }) => {
  const [invites, setInvites] = useState<Invite[]>([]);
  const [fields, setFields] = useState({ name: '', email: '', group: '' });
  const [locale, setLocale] = useState<'en' | 'da'>('en');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setInvites(await listInvites(await idToken()));
    } catch (error: unknown) {
      setMessage('Could not load the invites. Please try again later.');
      reportError(error, 'auth', { action: 'listInvites' });
    }
  }, []);
  useEffect(() => void refresh(), [refresh]);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await sendInvite(await idToken(), { ...fields, locale });
      setMessage(`Invite sent to ${fields.email}.`);
      setFields({ name: '', email: '', group: '' });
      await refresh();
    } catch (error: unknown) {
      const refusal = error instanceof Error ? REFUSALS[error.message] : undefined;
      setMessage(refusal ?? 'The invite could not be sent. Please try again.');
      if (!refusal) reportError(error, 'auth', { action: 'sendInvite' });
    } finally {
      setBusy(false);
    }
  };

  const field = (key: keyof typeof fields, label: string, type = 'text') => (
    <label className="block text-sm font-serif" style={{ color: colours.textLight }}>
      {label}
      <input
        required
        type={type}
        maxLength={key === 'email' ? 254 : 100}
        value={fields[key]}
        onChange={(event) => setFields({ ...fields, [key]: event.target.value })}
        className="w-full min-h-12 px-3 py-2 mt-1 text-base rounded focus-visible:outline-2"
        style={{
          background: colours.parchment,
          border: `2px solid ${colours.wood}`,
          color: colours.text,
        }}
      />
    </label>
  );

  return (
    <details className="rounded p-3" style={{ border: `1px solid ${colours.wood}` }}>
      <summary className="min-h-8 font-serif font-semibold" style={{ color: colours.text }}>
        Invite a parent or teacher
      </summary>
      <form className="space-y-3 mt-3" onSubmit={(event) => void send(event)}>
        {field('name', 'Their name')}
        {field('email', 'Their email', 'email')}
        {field('group', 'Name of their group, such as a family or class')}
        <label className="block text-sm font-serif" style={{ color: colours.textLight }}>
          Language of the email
          <select
            value={locale}
            onChange={(event) => setLocale(event.target.value as 'en' | 'da')}
            className="w-full min-h-12 px-3 mt-1 text-base rounded"
            style={{ background: colours.parchment, border: `2px solid ${colours.wood}` }}
          >
            <option value="en">English</option>
            <option value="da">Dansk</option>
          </select>
        </label>
        <button
          type="submit"
          disabled={busy}
          className="w-full min-h-12 px-4 py-2 font-serif font-semibold rounded disabled:opacity-50"
          style={{ background: '#4a7c4a', color: '#ffeedd', border: '2px solid #2d4d2d' }}
        >
          {busy ? 'Sending…' : 'Send invite'}
        </button>
      </form>
      {message && (
        <p role="status" className="mt-3 font-serif" style={{ color: colours.text }}>
          {message}
        </p>
      )}
      {invites.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm" style={{ color: colours.text }}>
          {invites.map((invite) => (
            <li key={invite.id} className="break-words">
              {invite.name} ({invite.email}): {STATES[invite.state]}
            </li>
          ))}
        </ul>
      )}
    </details>
  );
};

const GrownUpTools: React.FC<{ colours: AccountColours; roles: AuthState['roles'] }> = ({
  colours,
  roles,
}) => {
  const group = myGroupUrl();
  if (!group || !(roles?.adult || roles?.admin)) return null;
  return (
    <div className="space-y-3">
      {roles.adult && (
        <a
          href={group}
          target="_blank"
          rel="noreferrer"
          className="flex items-center min-h-12 underline font-serif"
          style={{ color: colours.text }}
        >
          Look after your children’s logins
        </a>
      )}
      {roles.admin && <InviteGrownUps colours={colours} />}
    </div>
  );
};

export default GrownUpTools;
