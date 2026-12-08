import { store } from './store.js';

let regState = { gender: 'male' };

const HERO_PRESETS = {
  strength: {
    title: 'Full-Body Strength Session',
    duration: '30 mins',
    focus: 'Target: Progressive overload & balanced hypertrophy',
    score: '94 / 100',
    items: [
      { name: 'Bodyweight Squat', meta: '3 sets × 12 reps • Quads & Glutes', badge: 'Live Coach' },
      { name: 'Push-up (Standard or Knee)', meta: '3 sets × 10 reps • Chest & Triceps', badge: 'Live Coach' },
      { name: 'Forearm Plank', meta: '3 sets × 30 sec hold • Core Stability', badge: 'Live Coach' }
    ]
  },
  core: {
    title: 'Core & Metabolic Conditioning',
    duration: '25 mins',
    focus: 'Target: Elevated heart rate & trunk endurance',
    score: '91 / 100',
    items: [
      { name: 'Forearm Plank', meta: '4 sets × 40 sec hold • Deep Core', badge: 'Static Timer' },
      { name: 'Glute Bridge', meta: '3 sets × 15 reps • Posterior Chain', badge: 'Low Impact' },
      { name: 'Bird-Dog Core Stability', meta: '3 sets × 10 reps/side • Balance', badge: 'Spine Safe' }
    ]
  },
  mobility: {
    title: 'Joint-Safe Recovery Session',
    duration: '20 mins',
    focus: 'Target: Knee & lower-back protected movement',
    score: '96 / 100',
    items: [
      { name: 'Wall Push-Up', meta: '3 sets × 12 reps • Shoulder Friendly', badge: 'Protected' },
      { name: 'Glute Bridge', meta: '3 sets × 12 reps • Zero Knee Shear', badge: 'Protected' },
      { name: 'Bird-Dog Core Stability', meta: '2 sets × 8 reps • Lumbar Control', badge: 'Protected' }
    ]
  }
};

const STRENGTH_PILLARS = {
  hypertrophy: {
    badge: 'Maximal Force & Hypertrophy',
    protocol: '3–4 Sets × 6–10 Reps • 60–90s Rest',
    title: 'Building Functional & Structural Strength',
    desc: 'Strength training recruits high-threshold motor units, increases bone mineral density, and reinforces tendons around major joints. Smart Gym tracks your previous weights and rep targets so every session applies safe, measurable progressive overload.',
    exercises: ['Goblet Squat', 'Barbell Bench Press', 'One-Arm Dumbbell Row', 'Dumbbell Floor Press'],
    stats: [
      { label: 'Neuromuscular Output', val: '92%', color: 'emerald' },
      { label: 'Joint & Tendon Resilience', val: '85%', color: 'sky' },
      { label: 'Resting Metabolic Lift', val: '88%', color: 'emerald' }
    ]
  },
  core: {
    badge: 'Trunk Stability & Spinal Bracing',
    protocol: '3 Sets × 30–45s Holds • 45s Rest',
    title: 'Protecting the Spine & Transferring Power',
    desc: 'A strong core resists unwanted lumbar flexion and transfers force cleanly between upper and lower limbs. Smart Gym pairs isometric holds with anti-rotation drills and switches effortlessly between rep counters and static timers.',
    exercises: ['Forearm Plank', 'Bird-Dog Core Stability', 'Glute Bridge'],
    stats: [
      { label: 'Lumbar Spine Protection', val: '95%', color: 'emerald' },
      { label: 'Postural Endurance', val: '90%', color: 'sky' },
      { label: 'Force Transfer Efficiency', val: '86%', color: 'emerald' }
    ]
  },
  endurance: {
    badge: 'Work Capacity & Caloric Expenditure',
    protocol: '3–4 Sets × 12–15 Reps • 30–45s Rest',
    title: 'Sustained Stamina & Daily Energy Burn',
    desc: 'Higher-repetition training with shorter rest intervals improves mitochondrial density, cardiovascular recovery, and fat oxidation. FitWithAI calibrates your daily calorie burn using the Mifflin-St Jeor equation tailored to your biometrics.',
    exercises: ['Bodyweight Squat', 'Push-up', 'Seated Resistance Band Row'],
    stats: [
      { label: 'Aerobic & Muscular Stamina', val: '91%', color: 'emerald' },
      { label: 'Active Caloric Expenditure', val: '94%', color: 'sky' },
      { label: 'Inter-Set Recovery Speed', val: '87%', color: 'emerald' }
    ]
  },
  mobility: {
    badge: 'Range of Motion & Injury Prevention',
    protocol: '2–3 Sets × 8–12 Controlled Reps • 60s Rest',
    title: 'Pain-Free Movement Across Every Joint',
    desc: 'Controlled eccentric tempos strengthen muscles at end-range positions while protecting sensitive knees, shoulders, wrists, and lower backs. Any joint flagged during PAR-Q+ screening automatically filters out high-stress movements.',
    exercises: ['Wall Push-Up', 'Wall Sit', 'Glute Bridge', 'Bird-Dog Core Stability'],
    stats: [
      { label: 'Joint Safety & Low Impact', val: '98%', color: 'emerald' },
      { label: 'Active Range Control', val: '89%', color: 'sky' },
      { label: 'Week 4 Deload Recovery', val: '93%', color: 'emerald' }
    ]
  }
};

const MANUAL_STEPS = [
  {
    tag: 'Step 01 of 06 • Onboarding',
    title: 'Create Your Athlete Profile & Body Metrics',
    summary:
      'Choose Join Now to create an account with your basic profile, body metrics, training goal, and available equipment. Use the demo entry to explore the app without signing in.',
    checklist: [
      'Enter your name, email, age, height, and weight.',
      'Choose a training goal and the equipment you can use.',
      'Review the BMI and calorie estimates as general information, not medical advice.'
    ],
    tip: 'You can explore the demo first, then register when you want to save and sync account data.'
  },
  {
    tag: 'Step 02 of 06 • Safety',
    title: 'Complete PAR-Q+ Screening & Joint Guardrails',
    summary:
      'Complete the readiness questions and record any relevant joint limitations in Athlete & Safety. These settings help tailor exercise suggestions and training options.',
    checklist: [
      'Answer health-readiness questions honestly.',
      'Select relevant areas such as knees, lower back, shoulders, or wrists.',
      'Review your settings and update them if your situation changes.'
    ],
    tip: 'Smart Gym is not a medical assessment; consult a qualified professional if you have health concerns.'
  },
  {
    tag: 'Step 03 of 06 • Training',
    title: 'Build a Split and Log Your Workout',
    summary:
      'Use FitWithAI to plan a training split or open Today for your scheduled session. Log sets as you train and review the exercise library for equipment filters and movement tutorials.',
    checklist: [
      'Check your readiness and review the exercises for the day.',
      'Enter reps or hold time and the weight used, then log each set.',
      'Use the rest timer, exercise swaps, and the FitWithAI workout player as needed.'
    ],
    tip: 'Your workout history and previous set records help you review progress over time.'
  },
  {
    tag: 'Step 04 of 06 • Form Coach & ML',
    title: 'Use the Form Coach and Understand Its ML Features',
    summary:
      'The Form Coach uses MediaPipe in your browser for live camera or uploaded-video analysis. In local development, signed-in users with Express and FastAPI running can also send numeric pose landmarks for an additional model cue; it does not send the video.',
    checklist: [
      'Grant camera access and use HTTPS or localhost for live camera mode.',
      'Frame your full body clearly and follow the on-screen setup guidance.',
      'See the ML Integration section above for model service setup and fallback behavior.'
    ],
    tip: 'The local form coach continues to work independently of the optional server-side pose model.'
  },
  {
    tag: 'Step 05 of 06 • Nutrition',
    title: 'Create a Food Plan That Fits Your Preferences',
    summary:
      'Open Diet Planner to set your body metrics, goal, training load, diet preference, and meals per day. Select foods from the protein, carbohydrate, vegetable, fruit, and healthy-fat groups, then generate estimated targets and a flexible meal outline.',
    checklist: [
      'Choose the foods you enjoy; the available choices adjust to your diet preference.',
      'Review calories, macros, hydration, and meal adherence as estimates.',
      'Use Save Plan, Export JSON, or Download PDF (then choose Save as PDF in the print dialog).'
    ],
    tip: 'Targets are general estimates. Review every food suggestion for allergies; the exclusion field is not an automatic allergy filter.'
  },
  {
    tag: 'Step 06 of 06 • Progress & Data',
    title: 'Review Progress and Export Your Data',
    summary:
      'Use Progress to review training history, streaks, and form results. Visit Prescription to match exercises to notes, and use Athlete & Safety to manage consents, export account data, or request account deletion.',
    checklist: [
      'Review logged workouts, hydration, recovery, and progress history.',
      'Use Prescription as an exercise-matching aid, not as a replacement for your clinician.',
      'Export a JSON backup from Athlete & Safety when you need a copy of your account data.'
    ],
    tip: 'Guest activity is stored in this browser; signed-in data can sync through the backend.'
  }
];

function bindLandingInteractivity() {
  // 1. Hero Routine Switcher
  document.querySelectorAll('[data-hero-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.heroPreset;
      const preset = HERO_PRESETS[key];
      if (!preset) return;

      document.querySelectorAll('[data-hero-preset]').forEach((b) => {
        b.className =
          b.dataset.heroPreset === key
            ? 'py-2 px-2 rounded-lg bg-emerald-500 text-slate-950 font-bold transition'
            : 'py-2 px-2 rounded-lg text-slate-300 hover:text-white font-semibold transition';
      });

      const titleEl = document.getElementById('hero-preview-title');
      const durEl = document.getElementById('hero-preview-duration');
      const focusEl = document.getElementById('hero-preview-focus');
      const scoreEl = document.getElementById('hero-preview-score');
      const listEl = document.getElementById('hero-preview-list');

      if (titleEl) titleEl.textContent = preset.title;
      if (durEl) durEl.textContent = preset.duration;
      if (focusEl) focusEl.textContent = preset.focus;
      if (scoreEl) scoreEl.textContent = preset.score;
      if (listEl) {
        listEl.innerHTML = preset.items
          .map(
            (item) => `
            <div class="p-3.5 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-between animate-step">
              <div>
                <p class="font-semibold text-white">${item.name}</p>
                <p class="text-xs text-slate-400">${item.meta}</p>
              </div>
              <span class="text-xs font-semibold text-emerald-400">${item.badge}</span>
            </div>`
          )
          .join('');
      }
    });
  });

  // 2. Physical Strength Pillar Explorer
  document.querySelectorAll('[data-pillar]').forEach((card) => {
    card.addEventListener('click', () => {
      const key = card.dataset.pillar;
      const data = STRENGTH_PILLARS[key];
      if (!data) return;

      document.querySelectorAll('[data-pillar]').forEach((c) => {
        c.classList.toggle('selected', c.dataset.pillar === key);
      });

      const badge = document.getElementById('pillar-badge');
      const protocol = document.getElementById('pillar-protocol');
      const title = document.getElementById('pillar-title');
      const desc = document.getElementById('pillar-desc');
      const exWrap = document.getElementById('pillar-exercises');

      if (badge) badge.textContent = data.badge;
      if (protocol) protocol.textContent = data.protocol;
      if (title) title.textContent = data.title;
      if (desc) desc.textContent = data.desc;
      if (exWrap) {
        exWrap.innerHTML = data.exercises
          .map(
            (ex) =>
              `<span class="text-xs px-3 py-1 rounded-full bg-slate-950 border border-slate-800 text-slate-300">${ex}</span>`
          )
          .join('');
      }

      data.stats.forEach((st, idx) => {
        const statEl = document.getElementById(`pillar-stat-${idx + 1}`);
        const barEl = document.getElementById(`pillar-bar-${idx + 1}`);
        if (statEl) {
          statEl.textContent = st.val;
          statEl.previousElementSibling.textContent = st.label;
        }
        if (barEl) barEl.style.width = st.val;
      });
    });
  });

  // 3. Interactive 6-Step User Manual
  let currentManualIdx = 0;
  function renderManualStep(index) {
    currentManualIdx = (index + MANUAL_STEPS.length) % MANUAL_STEPS.length;
    const step = MANUAL_STEPS[currentManualIdx];

    document.querySelectorAll('[data-manual-step]').forEach((btn) => {
      const idx = Number(btn.dataset.manualStep);
      const isSelected = idx === currentManualIdx;
      btn.classList.toggle('selected', isSelected);
      const numBadge = btn.querySelector('span');
      if (numBadge) {
        numBadge.className = isSelected
          ? 'w-8 h-8 rounded-lg bg-emerald-500 text-slate-950 font-extrabold text-xs flex items-center justify-center shrink-0'
          : 'w-8 h-8 rounded-lg bg-slate-800 text-sky-400 font-extrabold text-xs flex items-center justify-center shrink-0';
      }
    });

    const tagEl = document.getElementById('manual-step-tag');
    const titleEl = document.getElementById('manual-title');
    const sumEl = document.getElementById('manual-summary');
    const listEl = document.getElementById('manual-checklist');
    const tipEl = document.getElementById('manual-tip');

    if (tagEl) tagEl.textContent = step.tag;
    if (titleEl) titleEl.textContent = step.title;
    if (sumEl) sumEl.textContent = step.summary;
    if (listEl) {
      listEl.innerHTML = step.checklist.map((item) => `<li>${item}</li>`).join('');
    }
    if (tipEl) {
      tipEl.innerHTML = `<strong class="text-emerald-400">Pro Tip:</strong> ${step.tip}`;
    }
  }

  document.querySelectorAll('[data-manual-step]').forEach((btn) => {
    btn.addEventListener('click', () => renderManualStep(Number(btn.dataset.manualStep)));
  });
  document.getElementById('btn-manual-prev')?.addEventListener('click', () => renderManualStep(currentManualIdx - 1));
  document.getElementById('btn-manual-next')?.addEventListener('click', () => renderManualStep(currentManualIdx + 1));
}

function initLandingMotion() {
  const landing = document.getElementById('landing-page');
  if (
    !landing ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !('IntersectionObserver' in window)
  ) return;

  const targets = landing.querySelectorAll(
    'main > section > div > :first-child, main > section .lp-card, #strength-pillar-tabs > *, #manual-step-buttons > *'
  );
  const observer = new IntersectionObserver((entries, currentObserver) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      currentObserver.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -36px 0px' });

  targets.forEach((target, index) => {
    target.classList.add('lp-reveal');
    target.style.setProperty('--lp-reveal-delay', `${Math.min(index % 6, 5) * 65}ms`);
    observer.observe(target);
  });
}

export function initLandingAndAuth(onEnterMainApp) {
  let loginLockTimer = null;
  const landing = document.getElementById('landing-page');
  const auth = document.getElementById('auth-page');
  const app = document.getElementById('main-app-shell');

  bindLandingInteractivity();
  initLandingMotion();

  function clearAuthForms() {
    const registerForm = document.getElementById('form-athlete-register');
    const loginForm = document.getElementById('form-athlete-login');
    registerForm?.reset();
    loginForm?.reset();
    registerForm?.querySelectorAll('input').forEach((input) => { input.value = ''; });
    loginForm?.querySelectorAll('input').forEach((input) => { input.value = ''; });
    registerForm?.querySelectorAll('input').forEach((input) => { input.setAttribute('autocomplete', 'off'); });
    document.getElementById('reg-error')?.classList.add('hidden');
    document.getElementById('login-error')?.classList.add('hidden');
    regState.gender = 'male';
    document.querySelectorAll('[data-reg-gender]').forEach((button) => {
      button.className = button.dataset.regGender === 'male'
        ? 'py-2.5 rounded-xl border-2 border-emerald-400 bg-emerald-950/50 text-sm font-semibold'
        : 'py-2.5 rounded-xl border border-slate-700 text-sm font-semibold';
    });
    updateMetrics();
  }

  function showView(view) {
    if (view !== 'auth') clearAuthForms();
    landing?.classList.toggle('hidden', view !== 'landing');
    auth?.classList.toggle('hidden', view !== 'auth');
    app?.classList.toggle('hidden', view !== 'app');
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    window.scrollTo({ top: 0, behavior });
  }

  function switchTab(tab) {
    const targetTab = document.getElementById(tab === 'register' ? 'tab-btn-register' : 'tab-btn-login');
    targetTab?.click();
  }

  window.openLandingPage = () => showView('landing');
  window.openAuthGateway = (tab = 'register') => {
    showView('auth');
    switchTab(tab);
    updateMetrics();
    if (tab === 'register') {
      clearAuthForms();
      window.setTimeout(clearAuthForms, 100);
    }
  };
  window.signOutToLanding = () => {
    store.logout();
    try {
      sessionStorage.removeItem('smart_gym_active_tab_v1');
    } catch {
      // Session storage may be unavailable in restricted browser contexts.
    }
    showView('landing');
  };

  // Support direct shareable links: ?mode=register or ?mode=login
  const urlParams = new URLSearchParams(window.location.search);
  const requestedMode = urlParams.get('mode');

  if (requestedMode === 'register' || requestedMode === 'login') {
    window.openAuthGateway(requestedMode);
  } else if (store.state.isAuthenticated) {
    showView('app');
    const allowedTabs = new Set([
      'today', 'fitwithai', 'coach', 'prescription',
      'plan', 'library', 'progress', 'profile'
    ]);
    let activeTab = 'today';
    try {
      const savedTab = sessionStorage.getItem('smart_gym_active_tab_v1');
      if (allowedTabs.has(savedTab)) activeTab = savedTab;
    } catch {
      // The app still opens on Today when session storage is unavailable.
    }
    window.switchTab?.(activeTab);
  } else {
    showView('landing');
    window.setTimeout(clearAuthForms, 250);
  }

  document.getElementById('tab-btn-register')?.addEventListener('click', () => switchTab('register'));
  document.getElementById('tab-btn-login')?.addEventListener('click', () => switchTab('login'));

  document.querySelectorAll('[data-reg-gender]').forEach((btn) =>
    btn.addEventListener('click', () => {
      regState.gender = btn.dataset.regGender;
      document.querySelectorAll('[data-reg-gender]').forEach((b) => {
        b.className =
          b.dataset.regGender === regState.gender
            ? 'py-2.5 rounded-xl border-2 border-emerald-400 bg-emerald-950/50 text-sm font-semibold'
            : 'py-2.5 rounded-xl border border-slate-700 text-sm font-semibold';
      });
      updateMetrics();
    })
  );

  function updateMetrics() {
    const hUnit = document.getElementById('reg-height-unit')?.value || 'cm';
    const wUnit = document.getElementById('reg-weight-unit')?.value || 'kg';
    const rawH = Number(document.getElementById('reg-height')?.value || 178);
    const rawW = Number(document.getElementById('reg-weight')?.value || 70);
    const age = Number(document.getElementById('reg-age')?.value || 23);

    const height = hUnit === 'ft' ? rawH * 30.48 : rawH;
    const weight = wUnit === 'lb' ? rawW * 0.453592 : rawW;
    const hM = Math.max(1.2, height / 100);
    const bmi = (weight / (hM * hM)).toFixed(1);
    const s = regState.gender === 'female' ? -161 : 5;
    const kcal = Math.round((10 * weight + 6.25 * height - 5 * age + s) * 1.2);
    const zone =
      Number(bmi) < 18.5
        ? 'Underweight'
        : Number(bmi) < 25
        ? 'Healthy Zone'
        : Number(bmi) < 30
        ? 'Overweight'
        : 'High BMI';

    const el = document.getElementById('reg-live-metrics');
    if (el) {
      el.innerHTML = `<span>Live Analysis: <strong class="text-emerald-400">BMI ${bmi}</strong> (${zone})</span><span>Est. Daily Burn: <strong class="text-sky-400">${kcal.toLocaleString()} kcal</strong></span>`;
    }
  }

  ['reg-height', 'reg-weight', 'reg-age', 'reg-height-unit', 'reg-weight-unit'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', updateMetrics);
    document.getElementById(id)?.addEventListener('change', updateMetrics);
  });

  document.getElementById('form-athlete-register')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = document.getElementById('reg-error');
    err?.classList.add('hidden');

    const age = Number(document.getElementById('reg-age').value);
    const hUnit = document.getElementById('reg-height-unit').value;
    const wUnit = document.getElementById('reg-weight-unit').value;
    const payload = {
      displayName: document.getElementById('reg-name').value.trim(),
      username: document.getElementById('reg-username').value.trim(),
      email: document.getElementById('reg-email').value.trim(),
      password: document.getElementById('reg-password').value,
      age,
      birthYear: new Date().getFullYear() - age,
      gender: regState.gender,
      heightCm: Number(
        (hUnit === 'ft'
          ? Number(document.getElementById('reg-height').value) * 30.48
          : Number(document.getElementById('reg-height').value)
        ).toFixed(1)
      ),
      weightKg: Number(
        (wUnit === 'lb'
          ? Number(document.getElementById('reg-weight').value) * 0.453592
          : Number(document.getElementById('reg-weight').value)
        ).toFixed(1)
      ),
      goal: document.getElementById('reg-goal').value,
      equipment: document.getElementById('reg-equipment').value,
      units: wUnit,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    };

    try {
      await store.loginOrRegister('register', payload);
      showView('app');
      onEnterMainApp();
    } catch (caught) {
      if (err) {
        err.textContent = String(caught.message).includes('Failed to fetch')
          ? 'The account service is unavailable. Start the backend and try again.'
          : caught.message;
        err.classList.remove('hidden');
      }
    }
  });

  document.getElementById('form-athlete-login')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = document.getElementById('login-error');
    err?.classList.add('hidden');

    const identifier = document.getElementById('login-identifier').value.trim();
    const password = document.getElementById('login-password').value;

    try {
      await store.loginOrRegister('login', { identifier, password });
      if (['admin', 'trainer'].includes(store.state.user?.role)) {
        window.location.href = store.state.user.role === 'trainer' ? './trainer.html' : './admin.html';
        return;
      }
      showView('app');
      onEnterMainApp();
    } catch (caught) {
      if (err) {
        const retryAfter = Number(caught.retryAfter || 0);
        err.textContent = String(caught.message).includes('Failed to fetch')
          ? 'The account service is unavailable. Start the backend and try again.'
          : caught.message;
        err.classList.remove('hidden');
        if (retryAfter > 0) startLoginLockout(retryAfter, err);
      }
    }
  });

  function startLoginLockout(seconds, errorElement) {
    const form = document.getElementById('form-athlete-login');
    const button = document.getElementById('btn-login-submit');
    if (!form || !button) return;
    if (loginLockTimer) clearInterval(loginLockTimer);
    let remaining = Math.max(1, Math.ceil(seconds));
    form.querySelectorAll('input').forEach((input) => { input.disabled = true; });
    button.disabled = true;
    const tick = () => {
      errorElement.textContent = `Too many failed password attempts. Try again in ${remaining} seconds.`;
      if (remaining <= 0) {
        clearInterval(loginLockTimer);
        loginLockTimer = null;
        form.querySelectorAll('input').forEach((input) => { input.disabled = false; });
        button.disabled = false;
        errorElement.textContent = 'You can try signing in again now.';
        return;
      }
      remaining -= 1;
    };
    tick();
    loginLockTimer = setInterval(tick, 1000);
  }

  document.getElementById('btn-enter-demo-mode')?.addEventListener('click', () => {
    store.enterOfflineDemo({ displayName: 'Athlete', age: 23, gender: 'male', heightCm: 178, weightKg: 70 });
    showView('app');
    onEnterMainApp();
  });

  document.getElementById('btn-planner-enter-app')?.addEventListener('click', () => {
    const weightField = document.getElementById('lp-calc-weight');
    const heightField = document.getElementById('lp-calc-height');
    if (!weightField?.reportValidity() || !heightField?.reportValidity()) return;

    const goalMap = {
      strength: 'build_strength',
      fatloss: 'lose_weight',
      mobility: 'stay_mobile'
    };

    store.enterOfflineDemo({
      displayName: store.state.user.displayName || 'Athlete',
      age: store.state.user.age || 23,
      gender: store.state.profile.gender || 'male',
      heightCm: Number(heightField.value),
      weightKg: Number(weightField.value),
      goal: goalMap[document.getElementById('lp-calc-goal')?.value] || 'build_strength',
      equipment: store.state.profile.equipment || 'none'
    });
    showView('app');
    onEnterMainApp();
  });
}
