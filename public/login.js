const loginPage = document.querySelector('#loginPage');
const dashboard = document.querySelector('#dashboard');
const loginForm = document.querySelector('#loginForm');
const formError = document.querySelector('#formError');
const loginButton = document.querySelector('#loginButton');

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
  const email = String(formData.get('email')).trim();
  const password = String(formData.get('password'));
  const role = String(formData.get('role'));

  if (!email || !password) {
    formError.textContent = 'Enter both your email and password.';
    return;
  }

  loginButton.disabled = true;
  loginButton.querySelector('span:first-child').textContent = 'Signing in...';

  try {
    const result = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, role })
    });
    sessionStorage.setItem('balayToken', result.token);
    sessionStorage.setItem('balayUser', JSON.stringify(result.user));
    await showDashboard(result.user);
  } catch (error) {
    formError.textContent = error.message;
  } finally {
    loginButton.disabled = false;
    loginButton.querySelector('span:first-child').textContent = 'Sign in';
  }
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

document.querySelector('#logoutButton').addEventListener('click', async () => {
  try {
    await api('/api/auth/logout', { method: 'POST' });
  } finally {
    sessionStorage.removeItem('balayToken');
    sessionStorage.removeItem('balayUser');
    dashboard.hidden = true;
    loginPage.hidden = false;
  }
});

async function showDashboard(user) {
  const endpoint = user.role === 'landlord' ? '/api/dashboard/landlord' : '/api/dashboard/tenant';
  const data = await api(endpoint);
  loginPage.hidden = true;
  dashboard.hidden = false;
  document.querySelector('#dashboardTitle').textContent = data.title;
  document.querySelector('#dashboardEyebrow').textContent = `${user.role.toUpperCase()} ACCOUNT`;
  document.querySelector('#userName').textContent = user.name;
  document.querySelector('#userRole').textContent = user.role === 'landlord' ? 'Landlord' : 'Tenant';
  document.querySelector('#avatar').textContent = user.name.split(' ').map((part) => part[0]).join('').slice(0, 2);

  document.querySelector('#dashboardCards').innerHTML = data.cards.map((card) => `
    <article class="dashboard-card">
      <span>${card.label}</span>
      <strong>${card.value}</strong>
    </article>
  `).join('');
}

async function restoreSession() {
  const savedUser = sessionStorage.getItem('balayUser');
  if (!savedUser) return;

  try {
    const user = await api('/api/auth/me');
    await showDashboard(user);
  } catch {
    sessionStorage.removeItem('balayToken');
    sessionStorage.removeItem('balayUser');
  }
}

restoreSession();
