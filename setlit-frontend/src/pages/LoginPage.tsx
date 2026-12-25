import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { authService } from '../lib/api/authService';
import { apiClient, ApiError } from '../lib/api/client';
import { normalizeIndianMobile } from '../lib/formatters';

const E164_REGEX = /^\+[1-9]\d{6,14}$/;

export const LoginPage: React.FC = () => {
  const { login, verifyOtpLogin, register, enableDemoMode } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [panel, setPanel] = useState<'login' | 'otp' | 'register' | 'forgot'>('login');
  const [showPassword, setShowPassword] = useState(false);

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Register form state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regUpi, setRegUpi] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [discoverName, setDiscoverName] = useState(false);
  const [discoverMobile, setDiscoverMobile] = useState(false);
  const [discoverUpi, setDiscoverUpi] = useState(false);
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  // OTP form state
  const [otpPhone, setOtpPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpInfo, setOtpInfo] = useState<string | null>(null);

  // Forgot / Reset password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);
  const [forgotError, setForgotError] = useState<string | null>(null);

  const [serverOnline, setServerOnline] = useState<'checking' | 'online' | 'offline'>('checking');

  useEffect(() => {
    let active = true;
    apiClient<{ status?: string }>('/health')
      .then((res) => {
        if (active) setServerOnline(res?.status === 'UP' ? 'online' : 'offline');
      })
      .catch(() => {
        if (active) setServerOnline('offline');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const tokenFromUrl = searchParams.get('resetToken');
    if (tokenFromUrl) {
      setResetToken(tokenFromUrl);
      setPanel('forgot');
    }
  }, [searchParams]);

  const formatApiError = (err: unknown, fallback: string): string => {
    if (err instanceof ApiError && err.fieldErrors) {
      const entries = Object.entries(err.fieldErrors);
      if (entries.length > 0) {
        return entries.map(([k, v]) => `${k}: ${v}`).join(' · ');
      }
    }
    return err instanceof Error && err.message ? err.message : fallback;
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword) {
      setLoginError('Please enter both email and password.');
      return;
    }

    setLoginLoading(true);
    setLoginError(null);

    try {
      await login({
        email: loginEmail.trim(),
        password: loginPassword,
        rememberMe,
      });
      showToast('Welcome back!', 'Successfully signed in.', 'success');
      navigate('/overview');
    } catch (err: unknown) {
      setLoginError(formatApiError(err, 'Invalid email or password.'));
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const mobileNormalized = normalizeIndianMobile(regMobile);
    if (!regName.trim() || !regEmail.trim() || !mobileNormalized || !regPassword) {
      setRegError('Please fill in name, email, mobile number, and password.');
      return;
    }
    if (!E164_REGEX.test(mobileNormalized)) {
      setRegError('Enter a 10-digit Indian mobile number or international number with country code.');
      return;
    }
    if (regPassword.length < 8) {
      setRegError('Password must be at least 8 characters.');
      return;
    }
    if (regPassword !== regConfirm) {
      setRegError('Passwords do not match.');
      return;
    }

    setRegLoading(true);
    setRegError(null);

    try {
      await register({
        name: regName.trim(),
        email: regEmail.trim(),
        password: regPassword,
        mobile: mobileNormalized,
        upiId: regUpi.trim() || undefined,
        discoverability: {
          name: discoverName,
          mobile: discoverMobile,
          upi: discoverUpi,
        },
      });
      showToast('Account created', 'Welcome to Setl-it!', 'success');
      navigate('/overview');
    } catch (err: unknown) {
      setRegError(formatApiError(err, 'Failed to create account.'));
    } finally {
      setRegLoading(false);
    }
  };

  const handleUseDemo = () => {
    enableDemoMode();
    showToast('Demo Mode', 'Exploring dashboard in local browser demo mode.', 'info');
    navigate('/overview');
  };

  const handleSendOtp = async () => {
    const mobileNormalized = normalizeIndianMobile(otpPhone);
    if (!E164_REGEX.test(mobileNormalized)) {
      setOtpError('Enter a 10-digit Indian number or include country code (e.g. +919876543210).');
      return;
    }
    setOtpLoading(true);
    setOtpError(null);
    setOtpInfo(null);
    try {
      const res = await authService.requestOtp({ mobile: mobileNormalized, purpose: 'LOGIN' });
      setOtpSent(true);
      setOtpInfo(res.message);
      showToast('OTP requested', 'Check your verification channel for the 6-digit code.', 'info');
    } catch (err: unknown) {
      setOtpError(formatApiError(err, 'Failed to request OTP.'));
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const mobileNormalized = normalizeIndianMobile(otpPhone);
    const code = otpCode.trim();
    if (!E164_REGEX.test(mobileNormalized)) {
      setOtpError('Enter a 10-digit Indian number or include country code (e.g. +919876543210).');
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setOtpError('Enter the 6-digit verification code.');
      return;
    }

    setOtpLoading(true);
    setOtpError(null);
    try {
      await verifyOtpLogin({ mobile: mobileNormalized, code, purpose: 'LOGIN', rememberMe });
      showToast('Signed in', 'Signed in with one-time passcode.', 'success');
      navigate('/overview');
    } catch (err: unknown) {
      setOtpError(formatApiError(err, 'Invalid or expired verification code.'));
    } finally {
      setOtpLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim()) {
      setForgotError('Please enter your email address.');
      return;
    }
    setForgotLoading(true);
    setForgotError(null);
    setForgotMessage(null);
    try {
      const res = await authService.forgotPassword(forgotEmail.trim());
      setForgotMessage(res.message);
    } catch (err: unknown) {
      setForgotError(formatApiError(err, 'Failed to request password reset.'));
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetToken.trim() || resetNewPassword.length < 8) {
      setForgotError('Enter a valid reset token and a new password (at least 8 characters).');
      return;
    }
    setForgotLoading(true);
    setForgotError(null);
    setForgotMessage(null);
    try {
      const res = await authService.resetPassword(resetToken.trim(), resetNewPassword);
      showToast('Password reset', res.message, 'success');
      setResetToken('');
      setResetNewPassword('');
      setPanel('login');
    } catch (err: unknown) {
      setForgotError(formatApiError(err, 'Failed to reset password.'));
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="auth-body">
      <main className="auth-layout">
        <aside className="auth-story" aria-label="About Setl-it">
          <div className="auth-brand">
            <span className="auth-brand-mark">
              <svg viewBox="0 0 36 36" aria-hidden="true">
                <path
                  d="M8 18.5 14.1 24.5 28 10.8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M18 3.5a14.5 14.5 0 1 0 14.5 14.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  opacity=".7"
                />
              </svg>
            </span>
            <span>
              Setl-it<span className="auth-brand-period">.</span>
            </span>
          </div>

          <div className="auth-story-copy">
            <p className="auth-overline">
              <span className="auth-overline-dot" /> SHARED MONEY, LESS FUSS
            </p>
            <h1>Good times shouldn’t come with awkward maths.</h1>
            <p className="auth-story-description">
              Keep your group expenses in one place, see where everyone stands, and settle up
              without the back-and-forth.
            </p>
          </div>

          <div className="auth-preview" aria-label="Illustration of shared expenses">
            <div className="auth-preview-topline">
              <span>YOUR GROUP SNAPSHOT</span>
              <span className="auth-live-dot">DEMO</span>
            </div>
            <div className="auth-preview-title-row">
              <span className="auth-trip-emoji">🏖️</span>
              <div>
                <strong>Goa weekend</strong>
                <small>5 friends · October 2026</small>
              </div>
              <span className="auth-more-dots" aria-hidden="true">
                •••
              </span>
            </div>
            <div className="auth-preview-rule" />
            <div className="auth-preview-total">
              <span>Total shared spending</span>
              <strong>₹18,740.00</strong>
            </div>
            <div className="auth-preview-bottom">
              <div className="auth-mini-avatars" aria-hidden="true">
                <span>S</span>
                <span>T</span>
                <span>A</span>
                <span>M</span>
                <span>+1</span>
              </div>
              <div className="auth-settle-note">
                <span className="auth-check">✓</span>
                <span>
                  <strong>All the numbers, together</strong>
                  <small>Everyone can see the same group ledger.</small>
                </span>
              </div>
            </div>
            <span className="auth-floating-note">
              <span>↗</span> Fewer transfers, clearer plans
            </span>
          </div>

          <div className="auth-story-footer">
            <span>Made for trips, shared flats, hostel life and everything in between.</span>
            <span className="auth-footer-spark">✳</span>
          </div>
          <div className="auth-decor auth-decor-one" />
          <div className="auth-decor auth-decor-two" />
        </aside>

        <section className="auth-main">
          <div className="auth-main-top">
            <span className="auth-mobile-brand">
              <span className="auth-brand-mark">
                <svg viewBox="0 0 36 36" aria-hidden="true">
                  <path
                    d="M8 18.5 14.1 24.5 28 10.8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M18 3.5a14.5 14.5 0 1 0 14.5 14.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    opacity=".7"
                  />
                </svg>
              </span>
              Setl-it<span>.</span>
            </span>
            <span className="auth-top-note">Split fair. Settle fast.</span>
          </div>

          <div className="auth-card-wrap">
            {/* LOGIN PANEL */}
            {panel === 'login' && (
              <section className="auth-panel" id="login-panel">
                <p className="auth-form-eyebrow">WELCOME BACK</p>
                <h2>Sign in to Setl-it</h2>
                <p className="auth-form-subtitle">Pick up where your group left off.</p>

                <form className="auth-form" onSubmit={handleLoginSubmit} noValidate>
                  <div className="auth-field">
                    <label htmlFor="login-email">Email address</label>
                    <div className="auth-input-wrap">
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <rect x="3" y="5" width="18" height="14" rx="2" />
                        <path d="m4 7 8 6 8-6" />
                      </svg>
                      <input
                        id="login-email"
                        type="email"
                        autoComplete="username"
                        placeholder="you@example.com"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-field">
                    <div className="auth-label-row">
                      <label htmlFor="login-password">Password</label>
                      <button
                        className="auth-text-button"
                        type="button"
                        onClick={() => {
                          setForgotError(null);
                          setForgotMessage(null);
                          setPanel('forgot');
                        }}
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="auth-input-wrap">
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <rect x="4" y="10" width="16" height="11" rx="2" />
                        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                      </svg>
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        required
                      />
                      <button
                        className="auth-show-password"
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        aria-label="Toggle password visibility"
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" />
                          <circle cx="12" cy="12" r="2.5" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  <label className="auth-remember">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span>Keep me signed in on this device</span>
                  </label>

                  {loginError && (
                    <div className="auth-message error" style={{ display: 'block', color: '#c25042', fontSize: '11px', marginTop: '6px' }}>
                      {loginError}
                    </div>
                  )}

                  <button className="auth-submit" type="submit" disabled={loginLoading}>
                    {loginLoading ? 'Signing in…' : 'Sign in'} <span aria-hidden="true">↗</span>
                  </button>
                </form>

                <button
                  className="auth-secondary-button auth-otp-switch"
                  type="button"
                  onClick={() => setPanel('otp')}
                >
                  Use mobile number + OTP <span aria-hidden="true">→</span>
                </button>

                <div className="auth-divider">
                  <span />
                  <small>NEW TO SETL-IT?</small>
                  <span />
                </div>

                <button
                  className="auth-secondary-button"
                  type="button"
                  onClick={() => setPanel('register')}
                >
                  Create an account <span aria-hidden="true">→</span>
                </button>

                <div className="auth-demo-box">
                  <div className="auth-demo-icon">✳</div>
                  <div className="auth-demo-copy">
                    <strong>Just exploring offline?</strong>
                    <p>Preview the interface with local sample data in this browser.</p>
                  </div>
                  <button className="auth-fill-demo" type="button" onClick={handleUseDemo}>
                    Use demo
                  </button>
                </div>
              </section>
            )}

            {/* OTP PANEL */}
            {panel === 'otp' && (
              <section className="auth-panel" id="otp-panel">
                <p className="auth-form-eyebrow">ONE-TIME PASSCODE</p>
                <h2>Sign in with your mobile</h2>
                <p className="auth-form-subtitle">
                  Request a 6-digit code. In local development, codes are logged in the backend terminal (no SMS is sent).
                </p>
                <div className="auth-form">
                  <div className="auth-field">
                    <label htmlFor="otp-phone">Mobile number</label>
                    <div className="auth-input-wrap">
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M6.6 3.5 9.2 3l2 4.6-1.7 1.5a15 15 0 0 0 5.4 5.4l1.5-1.7 4.6 2-.5 2.6a2 2 0 0 1-2.2 1.6A16.5 16.5 0 0 1 5 5.7a2 2 0 0 1 1.6-2.2Z" />
                      </svg>
                      <input
                        id="otp-phone"
                        type="tel"
                        placeholder="9876543210 or +919876543210"
                        value={otpPhone}
                        onChange={(e) => setOtpPhone(e.target.value)}
                      />
                    </div>
                  </div>

                  <button className="auth-submit" type="button" onClick={handleSendOtp} disabled={otpLoading}>
                    {otpLoading ? 'Requesting…' : otpSent ? 'Resend OTP ↗' : 'Send OTP ↗'}
                  </button>

                  {otpInfo && (
                    <div className="auth-message" style={{ display: 'block', color: '#1d9b72', fontSize: '11px', marginTop: '8px' }}>
                      {otpInfo}
                    </div>
                  )}

                  <div className="auth-field" style={{ marginTop: '14px' }}>
                    <label htmlFor="otp-code">One-time passcode</label>
                    <div className="auth-input-wrap">
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <rect x="3" y="5" width="18" height="14" rx="2" />
                        <path d="M7 9h.01M12 9h.01M17 9h.01M7 13h.01M12 13h.01M17 13h.01" />
                      </svg>
                      <input
                        id="otp-code"
                        type="text"
                        maxLength={6}
                        placeholder="6-digit verification code"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                      />
                    </div>
                  </div>

                  {otpError && (
                    <div className="auth-message error" style={{ display: 'block', color: '#c25042', fontSize: '11px', marginTop: '6px' }}>
                      {otpError}
                    </div>
                  )}

                  <button className="auth-submit" type="button" onClick={handleVerifyOtp} disabled={otpLoading}>
                    Verify & sign in <span aria-hidden="true">↗</span>
                  </button>
                </div>

                <div className="auth-signin-note">
                  Prefer a password?{' '}
                  <button className="auth-text-button" type="button" onClick={() => setPanel('login')}>
                    Back to email sign in
                  </button>
                </div>
              </section>
            )}

            {/* FORGOT / RESET PASSWORD PANEL */}
            {panel === 'forgot' && (
              <section className="auth-panel" id="forgot-panel">
                <p className="auth-form-eyebrow">ACCOUNT RECOVERY</p>
                <h2>Reset your password</h2>
                <p className="auth-form-subtitle">
                  Request a one-use reset token via the email adapter, or paste your reset token below.
                </p>

                <form className="auth-form" onSubmit={handleForgotSubmit} noValidate>
                  <div className="auth-field">
                    <label htmlFor="forgot-email">Registered email address</label>
                    <div className="auth-input-wrap">
                      <input
                        id="forgot-email"
                        type="email"
                        placeholder="you@example.com"
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                      />
                    </div>
                  </div>
                  <button className="auth-secondary-button" type="submit" disabled={forgotLoading}>
                    {forgotLoading ? 'Sending…' : 'Request reset link'}
                  </button>
                </form>

                <form className="auth-form" onSubmit={handleResetSubmit} style={{ marginTop: '14px' }} noValidate>
                  <div className="auth-field">
                    <label htmlFor="reset-token">Reset token</label>
                    <div className="auth-input-wrap">
                      <input
                        id="reset-token"
                        type="text"
                        placeholder="Paste reset token"
                        value={resetToken}
                        onChange={(e) => setResetToken(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="auth-field">
                    <label htmlFor="reset-new-password">New password</label>
                    <div className="auth-input-wrap">
                      <input
                        id="reset-new-password"
                        type="password"
                        placeholder="At least 8 characters"
                        value={resetNewPassword}
                        onChange={(e) => setResetNewPassword(e.target.value)}
                      />
                    </div>
                  </div>

                  {forgotMessage && (
                    <div className="auth-message" style={{ display: 'block', color: '#1d9b72', fontSize: '11px', marginTop: '6px' }}>
                      {forgotMessage}
                    </div>
                  )}
                  {forgotError && (
                    <div className="auth-message error" style={{ display: 'block', color: '#c25042', fontSize: '11px', marginTop: '6px' }}>
                      {forgotError}
                    </div>
                  )}

                  <button className="auth-submit" type="submit" disabled={forgotLoading}>
                    {forgotLoading ? 'Resetting…' : 'Set new password'} <span aria-hidden="true">↗</span>
                  </button>
                </form>

                <div className="auth-signin-note">
                  Remembered your password?{' '}
                  <button className="auth-text-button" type="button" onClick={() => setPanel('login')}>
                    Back to sign in
                  </button>
                </div>
              </section>
            )}

            {/* REGISTER PANEL */}
            {panel === 'register' && (
              <section className="auth-panel" id="register-panel">
                <p className="auth-form-eyebrow">MAKE SPACE FOR CLARITY</p>
                <h2>Create your account</h2>
                <p className="auth-form-subtitle">Bring your people and shared expenses together.</p>

                <form className="auth-form" onSubmit={handleRegisterSubmit} noValidate>
                  <div className="auth-field">
                    <label htmlFor="register-name">Your name</label>
                    <div className="auth-input-wrap">
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <circle cx="12" cy="8" r="4" />
                        <path d="M4 21a8 8 0 0 1 16 0" />
                      </svg>
                      <input
                        id="register-name"
                        placeholder="How should we call you?"
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="register-email">Email address</label>
                    <div className="auth-input-wrap">
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <rect x="3" y="5" width="18" height="14" rx="2" />
                        <path d="m4 7 8 6 8-6" />
                      </svg>
                      <input
                        id="register-email"
                        type="email"
                        placeholder="you@example.com"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="register-mobile">Mobile number *</label>
                    <div className="auth-input-wrap">
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M6.6 3.5 9.2 3l2 4.6-1.7 1.5a15 15 0 0 0 5.4 5.4l1.5-1.7 4.6 2-.5 2.6a2 2 0 0 1-2.2 1.6A16.5 16.5 0 0 1 5 5.7a2 2 0 0 1 1.6-2.2Z" />
                      </svg>
                      <input
                        id="register-mobile"
                        type="tel"
                        placeholder="+91 98765 43210"
                        value={regMobile}
                        onChange={(e) => setRegMobile(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="register-upi">UPI ID (optional)</label>
                    <div className="auth-input-wrap">
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <rect x="3" y="5" width="18" height="14" rx="2" />
                        <path d="M7 9h10M7 13h5" />
                      </svg>
                      <input
                        id="register-upi"
                        placeholder="name@bank (can add later in Settings)"
                        value={regUpi}
                        onChange={(e) => setRegUpi(e.target.value)}
                      />
                    </div>
                    <small className="auth-field-help">Optional at signup — needed only when receiving UPI payments.</small>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="register-password">Create password</label>
                    <div className="auth-input-wrap">
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <rect x="4" y="10" width="16" height="11" rx="2" />
                        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                      </svg>
                      <input
                        id="register-password"
                        type="password"
                        placeholder="At least 8 characters"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="register-confirm">Confirm password</label>
                    <div className="auth-input-wrap">
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <rect x="4" y="10" width="16" height="11" rx="2" />
                        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                      </svg>
                      <input
                        id="register-confirm"
                        type="password"
                        placeholder="Enter it again"
                        value={regConfirm}
                        onChange={(e) => setRegConfirm(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  {regError && (
                    <div className="auth-message error" style={{ display: 'block', color: '#c25042', fontSize: '11px', marginTop: '6px' }}>
                      {regError}
                    </div>
                  )}

                  <div className="check-list" style={{ marginTop: '8px', marginBottom: '12px' }}>
                    <label className="auth-remember">
                      <input
                        id="register-discover-name"
                        type="checkbox"
                        checked={discoverName}
                        onChange={(e) => setDiscoverName(e.target.checked)}
                      />
                      <span>Allow people to find me by name</span>
                    </label>
                    <label className="auth-remember">
                      <input
                        id="register-discover-mobile"
                        type="checkbox"
                        checked={discoverMobile}
                        onChange={(e) => setDiscoverMobile(e.target.checked)}
                      />
                      <span>Allow exact mobile lookup</span>
                    </label>
                    <label className="auth-remember">
                      <input
                        id="register-discover-upi"
                        type="checkbox"
                        checked={discoverUpi}
                        onChange={(e) => setDiscoverUpi(e.target.checked)}
                      />
                      <span>Allow exact UPI ID lookup</span>
                    </label>
                  </div>

                  <button className="auth-submit" type="submit" disabled={regLoading}>
                    {regLoading ? 'Creating account…' : 'Create account'} <span aria-hidden="true">↗</span>
                  </button>
                </form>

                <div className="auth-signin-note">
                  Already have an account?{' '}
                  <button className="auth-text-button" type="button" onClick={() => setPanel('login')}>
                    Sign in
                  </button>
                </div>
              </section>
            )}
          </div>

          <footer className="auth-main-footer">
            <span>© 2026 Setl-it · Split fair. Settle fast.</span>
            <span>
              <i
                style={{
                  background:
                    serverOnline === 'online'
                      ? '#32a879'
                      : serverOnline === 'offline'
                      ? '#d76565'
                      : '#e8a765',
                }}
              />{' '}
              {serverOnline === 'online'
                ? 'Service connected'
                : serverOnline === 'offline'
                ? 'Server unreachable — try Use demo'
                : 'Checking service…'}
            </span>
          </footer>
        </section>
      </main>
    </div>
  );
};
