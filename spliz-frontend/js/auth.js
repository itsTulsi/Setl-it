const $ = selector => document.querySelector(selector);

const loginPanel = $('#login-panel');
const registerPanel = $('#register-panel');
const otpPanel = $('#otp-panel');
const loginMessage = $('#login-message');
const registerMessage = $('#register-message');
const otpMessage = $('#otp-message');
let demoOtpRequested = false;

function getDemoSession() {
  return sessionStorage.getItem('spliz_demo_session') || localStorage.getItem('spliz_demo_session');
}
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
  loginPanel.hidden = mode !== 'login';
  registerPanel.hidden = mode !== 'register';
  if (otpPanel) otpPanel.hidden = mode !== 'otp';
  const title = mode === 'register' ? 'Create account' : mode === 'otp' ? 'Mobile OTP sign in' : 'Sign in';
  document.title = `${title} · Spliz`;
  if (mode === 'login') $('#login-email')?.focus();
  else if (mode === 'register') $('#register-name')?.focus();
  else $('#otp-phone')?.focus();
}
function dashboardPath() { const hash = sessionStorage.getItem('spliz_return_hash') || ''; sessionStorage.removeItem('spliz_return_hash'); return `./index.html${hash}`; }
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

// This gate only controls the prototype navigation. It is not real authentication.
if (getDemoSession()) window.location.replace(dashboardPath());

document.body.addEventListener('click', event => {
  const button = event.target.closest('[data-auth-action]');
  const action = button?.dataset.authAction;
  if (!action) return;
  if (action === 'show-register') setMode('register');
  if (action === 'show-login') setMode('login');
  if (action === 'show-otp') { demoOtpRequested = false; $('#otp-code').value = ''; setMode('otp'); }
  if (action === 'fill-demo') {
    $('#login-email').value = 'demo@spliz.app';
    $('#login-password').value = 'spliz123';
    clearMessages();
    $('#login-password').focus();
  }
  if (action === 'toggle-password') {
    const input = $('#login-password');
    input.type = input.type === 'password' ? 'text' : 'password';
    button.setAttribute('aria-label', input.type === 'password' ? 'Show password' : 'Hide password');
  }
  if (action === 'forgot-password') showMessage(loginMessage, 'Password reset requires the Spring Boot account API and a verified email-delivery service. No email has been sent.');
  if (action === 'request-demo-otp') {
    const mobile = $('#otp-phone').value.trim();
    if (!/^\+?\d[\d\s()-]{8,16}$/.test(mobile)) return showMessage(otpMessage, 'Enter a valid mobile number, including country code if needed.');
    demoOtpRequested = true;
    showMessage(otpMessage, 'Preview OTP: 246810. No SMS was sent; this is a local demo.', 'success');
    $('#otp-code').focus();
  }
  if (action === 'verify-demo-otp') {
    const mobile = $('#otp-phone').value.trim();
    const code = $('#otp-code').value.trim();
    if (!demoOtpRequested) return showMessage(otpMessage, 'Select “Send OTP” first. In this preview, that only displays a demo code.');
    if (!/^\+?\d[\d\s()-]{8,16}$/.test(mobile)) return showMessage(otpMessage, 'Enter a valid mobile number.');
    if (code !== '246810') return showMessage(otpMessage, 'That code does not match the demo OTP. Use 246810.');
    beginDemoSession({ name: 'Sabareesh', email: 'demo@spliz.app', mobile });
    showMessage(otpMessage, 'Demo verification complete. Opening the sample workspace…', 'success');
    window.setTimeout(() => window.location.replace(dashboardPath()), 350);
  }
});

$('#login-form').addEventListener('submit', event => {
  event.preventDefault();
  clearMessages();
  const email = $('#login-email').value.trim().toLowerCase();
  const password = $('#login-password').value;
  if (!email || !password) return showMessage(loginMessage, 'Enter your email address and password to continue.');
  if (email !== 'demo@spliz.app' || password !== 'spliz123') {
    return showMessage(loginMessage, 'This is a frontend preview. Use the demo credentials below, or connect the real Spring Boot authentication API for account sign-in.');
  }
  beginDemoSession();
  showMessage(loginMessage, 'Demo session ready. Opening your workspace…', 'success');
  window.setTimeout(() => window.location.replace(dashboardPath()), 300);
});

$('#register-form').addEventListener('submit', event => {
  event.preventDefault();
  clearMessages();
  const name = $('#register-name').value.trim();
  const email = $('#register-email').value.trim().toLowerCase();
  const mobile = $('#register-mobile').value.trim();
  const upi = $('#register-upi').value.trim();
  const password = $('#register-password').value;
  const confirm = $('#register-confirm').value;
  if (!name || !email || !mobile || !upi || !password || !confirm) return showMessage(registerMessage, 'Name, email, mobile number, UPI ID and both password fields are required.');
  if (name.length < 2) return showMessage(registerMessage, 'Enter a name with at least two characters.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showMessage(registerMessage, 'Enter a valid email address.');
  if (!/^\+?\d[\d\s()-]{8,16}$/.test(mobile)) return showMessage(registerMessage, 'Enter a valid mobile number.');
  if (!/^[\w.-]{2,}@[\w.-]{2,}$/.test(upi)) return showMessage(registerMessage, 'Enter a UPI ID in name@provider format.');
  if (password.length < 8) return showMessage(registerMessage, 'Use at least 8 characters for your password.');
  if (password !== confirm) return showMessage(registerMessage, 'The passwords do not match.');
  showMessage(registerMessage, 'All required fields look valid. No account has been created: registration must be connected to POST /api/auth/register, verified contact details and the database.', 'success');
});
