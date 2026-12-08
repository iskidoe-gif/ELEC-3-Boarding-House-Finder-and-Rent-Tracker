const token = sessionStorage.getItem('balayToken');
const accountMain = document.querySelector('#accountMain');
const accountStatus = document.querySelector('#accountStatus');
const accountError = document.querySelector('#accountError');
const accountContent = document.querySelector('#accountContent');
const logoutButton = document.querySelector('#logoutButton');

function clearSession() {
  sessionStorage.removeItem('balayToken');
  sessionStorage.removeItem('balayUser');
}

function redirectToLogin() {
  clearSession();
  window.location.replace('/login');
}

function showError(message) {
  accountStatus.hidden = true;
  accountError.textContent = message;
  accountError.hidden = false;
  accountMain.setAttribute('aria-busy', 'false');
}

async function loadAccount() {
  if (!token) {
    redirectToLogin();
    return;
  }

  try {
    const response = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (response.status === 401) {
      redirectToLogin();
      return;
    }

    if (!response.ok) {
      throw new Error('Unable to load your account. Please try again.');
    }

    const user = await response.json();
    if (user.role !== 'tenant') {
      window.location.replace('/');
      return;
    }

    const name = user.name.trim();
    const initials = name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');

    document.querySelector('#profileAvatar').textContent = initials;
    document.querySelector('#profileName').textContent = name;
    document.querySelector('#profileEmail').textContent = user.email;
    document.querySelector('#welcomeName').textContent = name.split(/\s+/)[0];
    document.querySelector('#detailName').textContent = name;
    document.querySelector('#detailEmail').textContent = user.email;
    accountContent.hidden = false;
    accountStatus.hidden = true;
    logoutButton.disabled = false;
    accountMain.setAttribute('aria-busy', 'false');
  } catch (error) {
    showError(error.message);
  }
}

logoutButton.addEventListener('click', async () => {
  logoutButton.disabled = true;
  logoutButton.textContent = 'Logging out…';

  try {
    const response = await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!response.ok && response.status !== 401) {
      throw new Error('Unable to log out. Please try again.');
    }

    clearSession();
    window.location.assign('/');
  } catch (error) {
    logoutButton.disabled = false;
    logoutButton.textContent = 'Log out';
    showError(error.message);
  }
});

loadAccount();
