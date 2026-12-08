const configuredApi = String(window.SMART_GYM_API || '').trim().replace(/\/+$/, '');
const API_BASE = configuredApi
  ? (configuredApi.endsWith('/api') ? configuredApi : `${configuredApi}/api`)
  : (window.location.port === '4000' ? `${window.location.origin}/api` : 'http://localhost:4000/api');
const $ = (id) => document.getElementById(id);
const formData = (form) => Object.fromEntries(new FormData(form).entries());
document.title = 'Smart Gym — Gym Portal Access';
document.querySelectorAll('.story .eyebrow').forEach((item) => { item.textContent = 'Gym Portal access'; });

function saveSession(data) {
  let existing = {};
  try { existing = JSON.parse(localStorage.getItem('smart_gym_state_v1') || '{}'); } catch {}
  localStorage.setItem('smart_gym_state_v1', JSON.stringify({ ...existing, isAuthenticated: true, authProvider: 'server', token: data.token, user: { ...(existing.user || {}), ...data.user } }));
}

async function submit(path, body) {
  const response = await fetch(`${API_BASE}/gym/auth/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Unable to sign in.');
  return data;
}

document.querySelectorAll('[data-panel]').forEach((button) => button.addEventListener('click', () => {
  document.querySelectorAll('[data-panel]').forEach((item) => item.classList.toggle('active', item === button));
  document.querySelectorAll('.panel').forEach((panel) => panel.classList.toggle('active', panel.id === `${button.dataset.panel}-panel`));
  $('error').hidden = true;
}));

async function handle(form, endpoint) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); $('error').hidden = true;
    try {
      const data = await submit(endpoint, formData(form));
      if (data.pending) {
        $('error').textContent = data.message || 'An admin must authorize this account before login.';
        $('error').hidden = false;
        document.querySelector('[data-panel="login"]')?.click();
        return;
      }
      if (!data.token) throw new Error('Authentication was not completed.');
      saveSession(data);
      const destination = data.user?.role === 'trainer' ? './trainer.html' : './admin.html';
      window.location.href = destination;
    }
    catch (error) { $('error').textContent = error.message; $('error').hidden = false; }
  });
}
handle($('login-panel'), 'login');
handle($('register-panel'), 'register');
function fillDemo(identifier, password) {
  const form = $('login-panel');
  form.identifier.value = identifier;
  form.password.value = password;
  form.requestSubmit();
}
const adminDemo = $('demo-login');
if (adminDemo) {
  const hint = adminDemo.parentElement.querySelector('.hint');
  if (hint) hint.innerHTML = 'Admin controls the full system. Trainer access requires admin authorization. Demo admin: <strong>admin@smartgym.local</strong> / <strong>SmartGymAdmin123!</strong>';
  adminDemo.id = 'demo-admin-login';
  adminDemo.textContent = 'Admin demo login';
  adminDemo.addEventListener('click', () => fillDemo('admin@smartgym.local', 'SmartGymAdmin123!'));
  const trainerDemo = adminDemo.cloneNode(true);
  trainerDemo.id = 'demo-trainer-login';
  trainerDemo.textContent = 'Trainer demo login';
  trainerDemo.addEventListener('click', () => fillDemo('trainer@smartgym.local', 'SmartGymTrainer123!'));
  adminDemo.parentElement.insertBefore(trainerDemo, adminDemo.nextSibling);
}
