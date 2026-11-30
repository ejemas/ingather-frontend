import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { acceptLeadInvite, getLeadInvite } from '../api/cityService';
import { completeLogin } from '../utils/authSession';
import {
  AccountLayout,
  Notice,
  PasswordInput,
  PasswordStrength,
  passwordProblem
} from '../components/AccountLayout';

// Cities (Nov 2026): a new city lead opens the link in their invite email and sets a password.
function CityInvite() {
  const { token } = useParams();
  const [invite, setInvite] = useState({ state: 'loading' });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    getLeadInvite(token)
      .then((data) => { if (alive) setInvite(data); })
      .catch((err) => {
        if (!alive) return;
        const status = err.response?.status;
        setInvite({ state: status === 404 || status === 400 ? 'invalid' : 'offline' });
      });
    return () => { alive = false; };
  }, [token]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;
    const next = {};
    const problem = passwordProblem(password);
    if (problem) next.password = problem;
    if (password !== confirmPassword) next.confirmPassword = 'Passwords do not match';
    setErrors(next);
    if (Object.keys(next).length) return;
    setLoading(true);
    setError('');
    try {
      const response = await acceptLeadInvite(token, password);
      completeLogin(response);
    } catch (err) {
      setError(err.response?.data?.error || 'We could not set your password. Please try again.');
      setLoading(false);
    }
  };

  const ready = invite.state === 'ready';
  const cityTitle = invite.hqName && invite.cityName ? `${invite.hqName} · ${invite.cityName}` : 'your city';
  const messages = {
    used: 'This invite was already used. Log in with your email and the password you chose.',
    cancelled: 'This invite was replaced or withdrawn. Ask your HQ to send you a new one.',
    expired: 'This invite has expired. Ask your HQ to resend it from their Cities page.',
    invalid: 'This invite link is not valid. Check that you opened the whole link from your email.',
    offline: "We couldn't reach Ingather. Check your connection, then reload this page."
  };

  return (
    <AccountLayout
      pillTag="City lead"
      pillText={invite.hqName ? `Invited by ${invite.hqName}` : 'Your invite'}
      titleStart={ready ? `Lead ${invite.cityName} for` : 'Your city'}
      titleBox={ready ? invite.hqName : 'invite'}
      lead={ready
        ? `Set a password to open the ${cityTitle} dashboard. You run its RSVP pages, events and check-in, and ${invite.hqName} can see your numbers.`
        : 'Invites from an HQ let you run one of its cities on Ingather.'}
      photo="/landing/account.jpg"
      photoAlt="Developers with laptops listening at a tech session"
      chip="Invite links expire after 14 days"
      panelTitle="Your city, your dashboard."
      panelText="RSVP pages, QR passes and live check-in for your city, with your HQ in the loop."
      tall
    >
      {invite.state === 'loading' ? (
        <div className="ig-wl-card ig-wl-form" aria-busy="true"><p className="ig-acct-center">Checking your invite…</p></div>
      ) : !ready ? (
        <div className="ig-wl-card ig-wl-form">
          <Notice tone={invite.state === 'used' ? 'success' : 'error'}>{messages[invite.state] || messages.invalid}</Notice>
          <Link to="/login" className="ig-wl-submit">Go to log in</Link>
        </div>
      ) : (
        <form className="ig-wl-card ig-wl-form" onSubmit={handleSubmit} noValidate>
          <div className="ig-wl-field">
            <label htmlFor="ig-ci-email">Email</label>
            <input id="ig-ci-email" type="email" value={invite.email || ''} readOnly autoComplete="username" />
          </div>

          <div className={`ig-wl-field ${errors.password ? 'has-error' : ''}`}>
            <label htmlFor="ig-ci-password">Choose a password</label>
            <PasswordInput
              id="ig-ci-password"
              name="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setErrors({ ...errors, password: '' }); }}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              invalid={Boolean(errors.password)}
            />
            {errors.password && <small>{errors.password}</small>}
          </div>

          <PasswordStrength password={password} />

          <div className={`ig-wl-field ${errors.confirmPassword ? 'has-error' : ''}`}>
            <label htmlFor="ig-ci-confirm">Confirm password</label>
            <PasswordInput
              id="ig-ci-confirm"
              name="confirmPassword"
              value={confirmPassword}
              onChange={(e) => { setConfirmPassword(e.target.value); setErrors({ ...errors, confirmPassword: '' }); }}
              placeholder="Re-enter your password"
              autoComplete="new-password"
              invalid={Boolean(errors.confirmPassword)}
            />
            {errors.confirmPassword && <small>{errors.confirmPassword}</small>}
          </div>

          {error && <Notice tone="error">{error}</Notice>}

          <button type="submit" className="ig-wl-submit" disabled={loading} aria-busy={loading}>
            {loading ? (<><span className="ig-wl-spinner" aria-hidden="true" />Setting up…</>) : `Open the ${invite.cityName} dashboard`}
          </button>
          <p className="ig-acct-center">Already set your password? <Link to="/login">Log in</Link></p>
        </form>
      )}
    </AccountLayout>
  );
}

export default CityInvite;
