import { authService } from './services/auth-service.js';
import { ApiError } from './api.js';

const $ = selector => document.querySelector(selector);

const loginPanel = $('#login-panel');
const registerPanel = $('#register-panel');
const otpPanel = $('#otp-panel');
const loginMessage = $('#login-message');
const registerMessage = $('#register-message');
const otpMessage = $('#otp-message');
let demoOtpRequested = false;

function showMessage(node, message, type = 'error') {
  if (!node) return;
  node.textContent = message;
  node.classList.add('show');
  node.classList.toggle('success', type === 'success');
}

function clearMessages() {
  [loginMessage, registerMessage, otpMessage].forEach(node => {
    if (!node) return;
    node.textContent = '';
    node.classList.remove('show', 'success');
  });
}

function setMode(mode) {
  clearMessages();
  if (loginPanel) loginPanel.hidden = mode !== 'login';
  if (registerPanel) registerPanel.hidden = mode !== 'register';
  if (otpPanel) otpPanel.hidden = mode !== 'otp';
  const title = mode === 'register' ? 'Create account' : mode === 'otp' ? 'Mobile OTP sign in' : 'Sign in';
  document.title = `${title} · Spliz`;
  if (mode === 'login') $('#login-email')?.focus();
  else if (mode === 'register') $('#register-name')?.focus();
  else $('#otp-phone')?.focus();
}

function dashboardPath() {
  const hash = sessionStorage.getItem('spliz_return_hash') || '';
  sessionStorage.removeItem('spliz_return_hash');
  return `./index.html${hash}`;
}

function beginDemoSession({ name = 'Sabareesh', email = 'demo@spliz.app', mobile = '+91 98765 43210' } = {}) {
  const session = JSON.stringify({ id: 'demo-user', name, email, mobile, mode: 'demo' });
  if ($('#remember-demo')?.checked) {
    localStorage.setItem('spliz_demo_session', session);
    sessionStorage.removeItem('spliz_demo_session');
  } else {
    sessionStorage.setItem('spliz_demo_session', session);
    localStorage.removeItem('spliz_demo_session');
  }
}

// Check session on load: verify real token with backend if present
async function checkExistingSession() {
  if (authService.hasToken()) {
    try {
      const user = await authService.getCurrentUser();
      if (user && user.id) {
        window.location.replace(dashboardPath());
        return;
      }
    } catch {
      // Token is expired or invalid, clear it
      await authService.logout();
    }
  }

  // Fallback check for prototype demo session
  const demoSession = sessionStorage.getItem('spliz_demo_session') || localStorage.getItem('spliz_demo_session');
  if (demoSession) {
    window.location.replace(dashboardPath());
  }
}

checkExistingSession();

document.body.addEventListener('click', event => {
  const button = event.target.closest('[data-auth-action]');
  const action = button?.dataset.authAction;
  if (!action) return;

  if (action === 'show-register') setMode('register');
  if (action === 'show-login') setMode('login');
  if (action === 'show-otp') {
    demoOtpRequested = false;
    if ($('#otp-code')) $('#otp-code').value = '';
    setMode('otp');
  }

  if (action === 'fill-demo') {
    $('#login-email').value = 'demo@spliz.app';
    $('#login-password').value = 'spliz123';
    clearMessages();
    $('#login-password').focus();
  }

  if (action === 'toggle-password') {
    const input = $('#login-password');
    if (input) {
      input.type = input.type === 'password' ? 'text' : 'password';
      button.setAttribute('aria-label', input.type === 'password' ? 'Show password' : 'Hide password');
    }
  }

  if (action === 'forgot-password') {
    showMessage(loginMessage, 'Password reset requires the Spring Boot account API and a verified email-delivery service. No email has been sent.');
  }

  if (action === 'request-demo-otp') {
    const mobile = $('#otp-phone')?.value.trim() || '';
    if (!/^\+?\d[\d\s()-]{8,16}$/.test(mobile)) {
      return showMessage(otpMessage, 'Enter a valid mobile number, including country code if needed.');
    }
    demoOtpRequested = true;
    showMessage(otpMessage, 'Preview OTP: 246810. Note: Real SMS OTP requires an SMS provider gateway; use email & password for backend authentication.', 'success');
    $('#otp-code')?.focus();
  }

  if (action === 'verify-demo-otp') {
    const mobile = $('#otp-phone')?.value.trim() || '';
    const code = $('#otp-code')?.value.trim() || '';
    if (!demoOtpRequested) {
      return showMessage(otpMessage, 'Select “Send OTP” first. In this preview, that displays a demo code.');
    }
    if (!/^\+?\d[\d\s()-]{8,16}$/.test(mobile)) {
      return showMessage(otpMessage, 'Enter a valid mobile number.');
    }
    if (code !== '246810') {
      return showMessage(otpMessage, 'That code does not match the demo OTP. Use 246810.');
    }
    beginDemoSession({ name: 'Demo User', email: 'demo@spliz.app', mobile });
    showMessage(otpMessage, 'Demo verification complete. Opening sample workspace…', 'success');
    window.setTimeout(() => window.location.replace(dashboardPath()), 350);
  }
});

// Login submission
$('#login-form')?.addEventListener('submit', async event => {
  event.preventDefault();
  clearMessages();

  const email = $('#login-email').value.trim().toLowerCase();
  const password = $('#login-password').value;
  const remember = $('#remember-demo')?.checked ?? true;
  const submitBtn = $('#login-form button[type="submit"]');

  if (!email || !password) {
    return showMessage(loginMessage, 'Enter your email address and password to continue.');
  }

  // If using demo credentials and user specifically wants offline preview
  if (email === 'demo@spliz.app' && password === 'spliz123') {
    // Attempt backend login first; if backend has no demo user, start demo session
    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Signing in…';
      await authService.login(email, password, remember);
      showMessage(loginMessage, 'Signed in successfully. Opening your workspace…', 'success');
      window.setTimeout(() => window.location.replace(dashboardPath()), 300);
      return;
    } catch (err) {
      if (err.status === 401 || err.code === 'NETWORK_ERROR') {
        // Fall back to demo session for demo credentials
        beginDemoSession();
        showMessage(loginMessage, 'Demo preview session ready. Opening workspace…', 'success');
        window.setTimeout(() => window.location.replace(dashboardPath()), 300);
        return;
      }
      showMessage(loginMessage, err.message || 'Sign in failed');
      return;
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = 'Sign in <span aria-hidden="true">↗</span>';
    }
  }

  // Real backend login
  try {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in…';
    await authService.login(email, password, remember);
    showMessage(loginMessage, 'Signed in successfully! Opening your workspace…', 'success');
    window.setTimeout(() => window.location.replace(dashboardPath()), 300);
  } catch (err) {
    let msg = err.message || 'Invalid email or password.';
    if (err.status === 401) {
      msg = 'Invalid email or password.';
    } else if (err.status === 0 || err.code === 'NETWORK_ERROR') {
      msg = 'Cannot connect to backend server at ' + err.message;
    }
    showMessage(loginMessage, msg);
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = 'Sign in <span aria-hidden="true">↗</span>';
  }
});

// Registration submission
$('#register-form')?.addEventListener('submit', async event => {
  event.preventDefault();
  clearMessages();

  const name = $('#register-name')?.value.trim();
  const email = $('#register-email')?.value.trim().toLowerCase();
  let mobile = $('#register-mobile')?.value.trim();
  let upi = $('#register-upi')?.value.trim().toLowerCase();
  const password = $('#register-password')?.value;
  const confirm = $('#register-confirm')?.value;

  const discoverName = $('#register-discover-name')?.checked ?? false;
  const discoverMobile = $('#register-discover-mobile')?.checked ?? false;
  const discoverUpi = $('#register-discover-upi')?.checked ?? false;

  const submitBtn = $('#register-form button[type="submit"]');

  if (!name || !email || !mobile || !upi || !password || !confirm) {
    return showMessage(registerMessage, 'Name, email, mobile number, UPI ID and both password fields are required.');
  }
  if (name.length < 2) {
    return showMessage(registerMessage, 'Enter a name with at least two characters.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return showMessage(registerMessage, 'Enter a valid email address.');
  }

  // Standardize mobile number: ensure E.164 format if missing country code
  if (!mobile.startsWith('+')) {
    const digits = mobile.replace(/\D/g, '');
    if (digits.length === 10) {
      mobile = `+91${digits}`;
    } else {
      mobile = `+${digits}`;
    }
  }
  if (!/^\+[1-9]\d{6,14}$/.test(mobile.replace(/[\s()-]/g, ''))) {
    return showMessage(registerMessage, 'Enter a valid mobile number in E.164 format (e.g. +919876543210).');
  }
  // Strip formatting spaces/dashes
  mobile = mobile.replace(/[\s()-]/g, '');

  if (!/^[\w.-]{2,}@[\w.-]{2,}$/.test(upi)) {
    return showMessage(registerMessage, 'Enter a valid UPI ID in username@provider format (e.g. name@okhdfcbank).');
  }
  if (password.length < 8) {
    return showMessage(registerMessage, 'Use at least 8 characters for your password.');
  }
  if (password !== confirm) {
    return showMessage(registerMessage, 'The passwords do not match.');
  }

  const payload = {
    name,
    email,
    mobile,
    upiId: upi,
    password,
    discoverability: {
      name: discoverName,
      mobile: discoverMobile,
      upi: discoverUpi
    }
  };

  try {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating account…';

    await authService.register(payload);

    showMessage(registerMessage, 'Account created! Signing you in…', 'success');

    // Auto-login to establish session and JWT token
    try {
      await authService.login(email, password, true);
      window.setTimeout(() => window.location.replace(dashboardPath()), 400);
    } catch {
      showMessage(registerMessage, 'Account created successfully! Please sign in with your credentials.', 'success');
      window.setTimeout(() => setMode('login'), 1200);
    }
  } catch (err) {
    let msg = err.message || 'Account registration failed.';
    if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
      const details = Object.entries(err.fieldErrors)
        .map(([field, errText]) => `${field}: ${errText}`)
        .join(', ');
      msg = `${err.message} (${details})`;
    }
    showMessage(registerMessage, msg);
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = 'Create account <span aria-hidden="true">↗</span>';
  }
});
