const loginForm = document.querySelector('#loginForm');
const formError = document.querySelector('#formError');
const loginButton = document.querySelector('#loginButton');
let mode = 'login';

async function api(path, options = {}) {
  const token = sessionStorage.getItem('balayToken');
  const headers = { 'Content-Type': 'application/json', ...(options.headers ?? {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(path, { ...options, headers });
  if (response.status === 204) return null;

  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Something went wrong.');
  return body;
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  formError.textContent = '';

  const formData = new FormData(loginForm);
  const name = String(formData.get('name') ?? '').trim();
  const email = String(formData.get('email')).trim();
  const password = String(formData.get('password'));
  const role = String(formData.get('role'));

  if (mode === 'register' && name.length < 2) {
    formError.textContent = 'Enter your name (at least 2 characters).';
    return;
  }

  if (!email || !password) {
    formError.textContent = 'Enter both your email and password.';
    return;
  }

  if (mode === 'register' && password.length < 8) {
    formError.textContent = 'Use a password with at least 8 characters.';
    return;
  }

  loginButton.disabled = true;
  loginButton.querySelector('span:first-child').textContent =
    mode === 'register' ? 'Creating account...' : 'Logging in...';

  try {
    const result = await api(mode === 'register' ? '/api/auth/register' : '/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, role })
    });
    sessionStorage.setItem('balayToken', result.token);
    sessionStorage.setItem('balayUser', JSON.stringify(result.user));
    window.location.assign(result.user.role === 'tenant' ? '/student/account' : '/');
  } catch (error) {
    formError.textContent = error.message;
  } finally {
    loginButton.disabled = false;
    loginButton.querySelector('span:first-child').textContent =
      mode === 'register' ? 'Create account' : 'Log in';
  }
});

document.querySelector('#modeToggle').addEventListener('click', () => {
  mode = mode === 'login' ? 'register' : 'login';
  const isRegistering = mode === 'register';
  document.querySelector('#formEyebrow').textContent = isRegistering ? 'JOIN BALAY' : 'WELCOME BACK';
  document.querySelector('#formTitle').textContent = isRegistering ? 'Create your account' : 'Log in to your account';
  document.querySelector('#formSubtitle').textContent = isRegistering
    ? 'Choose your role and enter your details.'
    : 'Choose the role you want to use.';
  document.querySelector('#nameField').hidden = !isRegistering;
  document.querySelector('#name').required = isRegistering;
  document.querySelector('#password').autocomplete = isRegistering ? 'new-password' : 'current-password';
  document.querySelector('#formOptions').hidden = isRegistering;
  document.querySelector('#demoNote').hidden = isRegistering;
  document.querySelector('#switchText').textContent = isRegistering ? 'Already have an account?' : 'New to Balay?';
  document.querySelector('#modeToggle').textContent = isRegistering ? 'Log in' : 'Create an account';
  loginButton.querySelector('span:first-child').textContent = isRegistering ? 'Create account' : 'Log in';
  formError.textContent = '';
});

document.querySelector('#passwordToggle').addEventListener('click', (event) => {
  const password = document.querySelector('#password');
  const showPassword = password.type === 'password';
  password.type = showPassword ? 'text' : 'password';
  event.currentTarget.setAttribute('aria-label', showPassword ? 'Hide password' : 'Show password');
});

document.querySelectorAll('[data-demo]').forEach((button) => {
  button.addEventListener('click', () => {
    const role = button.dataset.demo;
    const radio = loginForm.querySelector(`input[name="role"][value="${role}"]`);
    radio.checked = true;
    document.querySelector('#email').value = `${role}@balay.test`;
    document.querySelector('#password').value = `${role}123`;
  });
});

document.querySelector('#forgotPassword').addEventListener('click', (event) => {
  event.preventDefault();
  formError.textContent = 'Password recovery will be available after account setup.';
});

