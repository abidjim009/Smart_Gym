import { EXERCISES, EXERCISE_RULES } from './exercises.js';
import { store } from './store.js';
import { LiveCameraCoach } from './coach.js';
import { initFitWithAI, renderFitWithAI } from './fitwithai.js';
import { initLandingAndAuth } from './landing.js?v=25';

// Onboarding, PAR-Q+, Today, Coach, Prescription, Library, Plan, Progress & Profile UI.

let activeWorkout = null;
let restTimerInterval = null;
let restSecondsRemaining = 0;
let pendingCameraScanTarget = null;
let coach = null;
let toastTimeout = null;
let editingBodyMetricId = null;
let selectedPlanDay = ((new Date().getDay() + 6) % 7) + 1;
let todayReadiness = 'normal';
let expandedDemoIds = new Set();
let cachedLibraryExercises = [...EXERCISES];

const $ = (id) => document.getElementById(id);

function openModal(id) {
  $(id)?.classList.remove('hidden');
}

function closeModal(id) {
  $(id)?.classList.add('hidden');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function showToast(message) {
  const toast = $('toast-banner');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.add('hidden'), 3000);
}

// ============================================================================
// CLICK-TO-PLAY YOUTUBE VIDEO HELPER
// ============================================================================
window.playExerciseVideo = (containerId, youtubeId, title = 'Exercise Tutorial') => {
  const box = document.getElementById(containerId);
  if (!box) return;
  box.innerHTML = `
    <iframe
      class="w-full h-full"
      src="https://www.youtube.com/embed/${encodeURIComponent(youtubeId)}?autoplay=1&rel=0"
      title="${escapeHtml(title)}"
      referrerpolicy="strict-origin-when-cross-origin"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowfullscreen
    ></iframe>
  `;
};

function renderVideoPreviewCard(containerId, youtubeId, title, compact = false) {
  const safeTitleAttr = escapeHtml(title).replaceAll('&#039;', '');
  return `
    <div id="${containerId}" class="relative aspect-video rounded-xl overflow-hidden bg-slate-950 border border-slate-800 ${compact ? '' : 'mb-2'} group">
      <img
        src="https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg"
        alt="${escapeHtml(title)}"
        class="w-full h-full object-cover opacity-80 group-hover:opacity-95 transition"
      />
      <button
        type="button"
        onclick="playExerciseVideo('${containerId}', '${encodeURIComponent(youtubeId)}', '${safeTitleAttr}')"
        class="absolute inset-0 flex flex-col items-center justify-center bg-black/35 hover:bg-black/20 transition"
      >
        <span class="${compact ? 'px-3.5 py-1.5 text-xs' : 'px-4 py-2 text-xs'} rounded-xl bg-emerald-500 text-slate-950 font-bold shadow-lg">
          ▶ Play Video Tutorial
        </span>
      </button>
    </div>
  `;
}

// ============================================================================
// INITIALIZATION
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js?v=34').catch(() => {});
  }

  initLandingAndAuth(() => {
    generateMonthlyPlan();
    initFitWithAI();
    renderAll();
    showToast(`Welcome, ${store.state.user.displayName}!`);
  });

  bindNavigation();
  bindWelcomeWizard();
  bindOnboarding();
  bindScreening();
  bindProfilePage();
  bindProfileActions();
  bindWeightTracking();
  bindAuth();
  bindModalCloseButtons();
  initCoach();
  bindPrescriptionPage();
  bindLibraryFilters();
  initFitWithAI();
  renderAll();
  syncLibraryFromServer();

  if (store.state.isAuthenticated && !store.state.profile.onboarded && !store.state.profile.skippedSetup) {
    openWelcomeOverlay(0);
  }
});

// ============================================================================
// WELCOME & 4-STEP ONBOARDING WIZARD
// ============================================================================
const welcomeDraft = {
  goal: store.state.profile.goal || 'build_strength',
  experience: store.state.profile.experience || 'new',
  equipment: store.state.profile.equipment || 'none'
};

function openWelcomeOverlay(step = 0) {
  if (!$('onboarding-overlay')) return;
  welcomeDraft.goal = store.state.profile.goal || 'build_strength';
  welcomeDraft.experience = store.state.profile.experience || 'new';
  welcomeDraft.equipment = store.state.profile.equipment || 'none';

  if ($('wiz-name')) {
    $('wiz-name').value = store.state.user.displayName !== 'Athlete' ? store.state.user.displayName : '';
  }
  if ($('wiz-days')) $('wiz-days').value = String(store.state.profile.daysPerWeek || 3);
  if ($('wiz-minutes')) $('wiz-minutes').value = String(store.state.profile.minutesPerSession || 25);
  if ($('wiz-units')) $('wiz-units').value = store.state.user.units || 'kg';
  if ($('wiz-lang')) $('wiz-lang').value = store.state.user.language || 'en';
  if ($('wiz-timezone')) $('wiz-timezone').value = store.state.user.timeZone || 'UTC';

  syncWelcomeCards('wiz-goal-cards', welcomeDraft.goal);
  syncWelcomeCards('wiz-exp-cards', welcomeDraft.experience);
  syncWelcomeCards('wiz-equip-cards', welcomeDraft.equipment);
  showWelcomeStep(step);
  $('onboarding-overlay').classList.remove('hidden');
}

function closeWelcomeOverlay() {
  $('onboarding-overlay')?.classList.add('hidden');
}

function showWelcomeStep(step) {
  for (let index = 0; index <= 4; index += 1) {
    const element = $(index === 4 ? 'form-wizard-complete' : `wizard-step-${index}`);
    element?.classList.toggle('hidden', index !== step);
  }

  const progress = $('wizard-progress-header');
  if (step === 0) {
    progress?.classList.add('hidden');
  } else {
    progress?.classList.remove('hidden');
    if ($('wizard-step-label')) $('wizard-step-label').textContent = `Step ${step} of 4`;
    if ($('wizard-progress-bar')) $('wizard-progress-bar').style.width = `${step * 25}%`;
  }
}

function syncWelcomeCards(containerId, selectedValue) {
  document.querySelectorAll(`#${containerId} .choice-card`).forEach((card) => {
    card.classList.toggle('selected', card.dataset.value === selectedValue);
  });
}

function bindWelcomeCards(containerId, draftKey) {
  document.querySelectorAll(`#${containerId} .choice-card`).forEach((card) => {
    card.addEventListener('click', () => {
      welcomeDraft[draftKey] = card.dataset.value;
      syncWelcomeCards(containerId, welcomeDraft[draftKey]);
    });
  });
}

function skipWelcomeSetup() {
  store.state.profile.skippedSetup = true;
  store.save();
  if (!store.state.monthlyPlan) generateMonthlyPlan();
  closeWelcomeOverlay();
  renderAll();
}

function defaultTrainingDays(daysPerWeek) {
  const count = Math.min(5, Math.max(2, Number(daysPerWeek) || 3));
  return Array.from({ length: count }, (_, index) => index + 1);
}

function getTrainingDays() {
  const configuredDays = Array.isArray(store.state.profile.trainingDays)
    ? [...new Set(store.state.profile.trainingDays.map(Number).filter((day) => Number.isInteger(day) && day >= 1 && day <= 7))]
      .sort((a, b) => a - b)
    : [];
  if (configuredDays.length >= 2 && configuredDays.length <= 5) return configuredDays;

  return defaultTrainingDays(store.state.profile.daysPerWeek);
}

function bindWelcomeWizard() {
  bindWelcomeCards('wiz-goal-cards', 'goal');
  bindWelcomeCards('wiz-exp-cards', 'experience');
  bindWelcomeCards('wiz-equip-cards', 'equipment');

  $('btn-welcome-start')?.addEventListener('click', () => showWelcomeStep(1));
  $('btn-welcome-skip')?.addEventListener('click', skipWelcomeSetup);
  $('btn-wizard-skip-top')?.addEventListener('click', skipWelcomeSetup);
  $('btn-reopen-welcome')?.addEventListener('click', () => openWelcomeOverlay(1));
  $('btn-edit-setup')?.addEventListener('click', () => openWelcomeOverlay(1));

  $('btn-welcome-signin')?.addEventListener('click', () => openModal('modal-auth'));
  $('btn-header-signin')?.addEventListener('click', () => openModal('modal-auth'));

  document.querySelectorAll('[data-wiz-next]').forEach((button) => {
    button.addEventListener('click', () => showWelcomeStep(Number(button.dataset.wizNext)));
  });
  document.querySelectorAll('[data-wiz-prev]').forEach((button) => {
    button.addEventListener('click', () => showWelcomeStep(Number(button.dataset.wizPrev)));
  });

  $('form-wizard-complete')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = new FormData(event.target);
    const riskFlagged = ['q_chest', 'q_dizzy', 'q_bone', 'q_meds'].some((key) => form.get(key) === 'yes');
    const limitations = form.getAll('limitations');

    const name = $('wiz-name')?.value.trim();
    if (name) store.state.user.displayName = name;
    if ($('wiz-units')) store.state.user.units = $('wiz-units').value;
    if ($('wiz-lang')) store.state.user.language = $('wiz-lang').value;
    if ($('wiz-timezone')) store.state.user.timeZone = $('wiz-timezone').value || 'UTC';

    store.state.profile = {
      ...store.state.profile,
      onboarded: true,
      skippedSetup: false,
      goal: riskFlagged ? 'recover' : welcomeDraft.goal,
      experience: welcomeDraft.experience,
      equipment: welcomeDraft.equipment,
      daysPerWeek: Number($('wiz-days')?.value || 3),
      minutesPerSession: Number($('wiz-minutes')?.value || 25)
    };
    store.state.profile.trainingDays = defaultTrainingDays(store.state.profile.daysPerWeek);
    store.state.screening = {
      completed: true,
      riskFlagged,
      answers: Object.fromEntries(form.entries()),
      completedAt: new Date().toISOString()
    };
    store.state.limitations = limitations;
    store.state.consents.healthData = true;
    store.save();

    await store.api('/me/profile', { method: 'PUT', body: JSON.stringify(store.state.profile) });
    await store.api('/screening', {
      method: 'POST',
      body: JSON.stringify({ answers: store.state.screening.answers, riskFlagged })
    });
    await store.api('/me/limitations', {
      method: 'PUT',
      body: JSON.stringify({ limitations })
    });

    generateMonthlyPlan();
    closeWelcomeOverlay();
    renderAll();
  });
}

function bindNavigation() {
  document.querySelectorAll('[data-tab]').forEach((button) => {
    button.addEventListener('click', () => switchTab(button.dataset.tab));
  });

  $('btn-header-profile')?.addEventListener('click', () => {
    switchTab('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  $('btn-header-auth')?.addEventListener('click', () => {
    if (store.state.authProvider !== 'guest') {
      store.logout();
      renderAll();
      showToast('Signed out. Switched to local offline mode.');
    } else {
      openModal('modal-auth');
    }
  });
}

function bindOnboarding() {
  $('form-onboarding')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = new FormData(event.target);

    store.state.user.displayName = form.get('displayName') || 'Athlete';
    store.state.user.units = form.get('units') || 'kg';
    store.state.profile = {
      ...store.state.profile,
      onboarded: true,
      goal: form.get('goal'),
      experience: form.get('experience'),
      equipment: form.get('equipment'),
      daysPerWeek: Number(form.get('daysPerWeek')),
      minutesPerSession: Number(form.get('minutesPerSession'))
    };
    store.state.profile.trainingDays = defaultTrainingDays(store.state.profile.daysPerWeek);
    store.save();
    const profileSync = await store.api('/me/profile', {
      method: 'PUT',
      body: JSON.stringify(store.state.profile)
    });

    closeModal('modal-onboarding');
    if (!store.state.screening.completed) openModal('modal-screening');
    else {
      generateMonthlyPlan();
      renderAll();
    }
  });
}

function bindScreening() {
  $('form-screening')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = new FormData(event.target);
    const riskAnswers = ['q_chest', 'q_dizzy', 'q_bone', 'q_meds'].filter((key) => form.get(key) === 'yes');

    store.state.screening = {
      completed: true,
      riskFlagged: riskAnswers.length > 0,
      answers: Object.fromEntries(form.entries()),
      completedAt: new Date().toISOString()
    };
    store.state.limitations = form.getAll('limitations');
    store.state.consents.healthData = true;
    if (store.state.screening.riskFlagged) store.state.profile.goal = 'recover';
    store.save();

    await store.api('/screening', {
      method: 'POST',
      body: JSON.stringify({
        answers: store.state.screening.answers,
        riskFlagged: store.state.screening.riskFlagged
      })
    });
    await store.api('/me/limitations', {
      method: 'PUT',
      body: JSON.stringify({ limitations: store.state.limitations })
    });

    closeModal('modal-screening');
    generateMonthlyPlan();
    renderAll();
  });
}

function bindProfileActions() {
  $('btn-export-data')?.addEventListener('click', () => {
    const blob = new Blob([store.exportAllData()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `smart-gym-${(store.state.user.displayName || 'athlete').toLowerCase()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Personal data exported as JSON.');
  });

  $('btn-delete-account')?.addEventListener('click', async () => {
    if (!confirm('Delete all personal data, screening answers, logs, and account? This cannot be undone.')) return;
    try {
      await store.deleteAccount();
      location.reload();
    } catch (error) {
      alert(error.message || 'The account could not be deleted. Please try again.');
    }
  });
}

function bindAuth() {
  const authForm = $('form-auth');
  const authMode = authForm?.querySelector('[name="authMode"]');
  const syncAuthFields = () => {
    const isRegister = authMode?.value === 'register';
    authForm?.querySelectorAll('[data-auth-register-only]').forEach((field) => {
      field.classList.toggle('hidden', !isRegister);
      field.querySelectorAll('input, select').forEach((input) => {
        input.disabled = !isRegister;
      });
    });
    authForm?.querySelectorAll('[data-auth-login-only]').forEach((field) => {
      field.classList.toggle('hidden', isRegister);
      field.querySelectorAll('input, select').forEach((input) => {
        input.disabled = isRegister;
      });
    });
  };
  authMode?.addEventListener('change', syncAuthFields);
  syncAuthFields();

  authForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = new FormData(event.target);
    const error = $('auth-error');
    error?.classList.add('hidden');

    try {
      const mode = form.get('authMode');
      const credentials = mode === 'register'
        ? {
          username: form.get('username'),
          email: form.get('email'),
          password: form.get('password'),
          displayName: form.get('displayName'),
          birthYear: Number(form.get('birthYear') || 2000)
        }
        : {
          identifier: form.get('identifier'),
          password: form.get('password')
        };
      await store.loginOrRegister(mode, credentials);
      closeModal('modal-auth');
      closeWelcomeOverlay();
      renderAll();
    } catch (caught) {
      if (error) {
        error.textContent = `${caught.message}. Start the backend on port 4000 or explore locally.`;
        error.classList.remove('hidden');
      }
    }
  });
}

// ============================================================================
// SAFE MONTHLY PLAN BUILDER
// ============================================================================
function getSafeExercises() {
  const { equipment } = store.state.profile;

  return EXERCISES.filter((exercise) => {
    if (equipment === 'none' && exercise.equipment !== 'none') return false;
    if (equipment === 'home_basics' && exercise.equipment === 'full_gym') return false;
    return !exercise.bodyPartsLoaded.some((part) => store.state.limitations.includes(part));
  });
}

function generateMonthlyPlan(reduceLoad = false) {
  const safePool = getSafeExercises();
  const pool = safePool.length >= 3
    ? safePool
    : EXERCISES.filter((exercise) => exercise.equipment === 'none');

  const trainingDays = new Set(getTrainingDays());
  const riskAdjusted = store.state.screening.riskFlagged || reduceLoad;
  const baseSets = riskAdjusted ? 2 : 3;
  const baseReps = store.state.profile.goal === 'build_strength' ? 8 : 12;

  const weeks = [1, 2, 3, 4].map((weekNumber) => {
    const deload = weekNumber === 4;
    const sets = deload ? Math.max(2, baseSets - 1) : baseSets + (weekNumber === 3 ? 1 : 0);
    const reps = deload ? Math.max(6, baseReps - 2) : baseReps + (weekNumber - 1);

    const days = [];
    for (let day = 1; day <= 7; day += 1) {
      if (trainingDays.has(day)) {
        const items = [];
        for (let i = 0; i < Math.min(4, pool.length); i += 1) {
          const exercise = pool[(day + weekNumber + i) % pool.length];
          items.push({
            exerciseId: exercise.id,
            name: exercise.name,
            sets,
            reps: exercise.slug === 'plank' ? '30s' : reps
          });
        }
        days.push({
          day,
          isRest: false,
          title: `Day ${day} Full-Body Session`,
          items
        });
      } else {
        days.push({
          day,
          isRest: true,
          title: 'Active Recovery / Rest',
          suggestion: '20-minute easy walk or gentle mobility stretch'
        });
      }
    }

    return {
      week: weekNumber,
      label: deload ? 'Week 4 (Lighter Deload)' : `Week ${weekNumber}`,
      days
    };
  });

  store.state.monthlyPlan = {
    createdAt: new Date().toISOString(),
    goal: store.state.profile.goal,
    weeks
  };
  store.save();
  store.api('/plans/generate', {
    method: 'POST',
    body: JSON.stringify(store.state.monthlyPlan)
  });
}

function getTodaysPlanDay(dayOverride = null) {
  if (!store.state.monthlyPlan) generateMonthlyPlan();
  const dayNum = dayOverride || selectedPlanDay || (((new Date().getDay() + 6) % 7) + 1);
  return store.state.monthlyPlan.weeks[0].days.find((day) => day.day === dayNum)
    || store.state.monthlyPlan.weeks[0].days[0];
}

// ============================================================================
// TODAY DASHBOARD & 4-BLOCK ACTIVE WORKOUT LOGGER
// ============================================================================
function resolveCoachSlug(exerciseSlug) {
  if (EXERCISE_RULES[exerciseSlug]) return exerciseSlug;
  if (['wall_sit', 'goblet_squat'].includes(exerciseSlug)) return 'squat';
  if (['wall_pushup', 'dumbbell_floor_press', 'barbell_bench'].includes(exerciseSlug)) return 'pushup';
  if (exerciseSlug === 'bird_dog') return 'plank';
  return 'squat';
}

function buildActiveItem(rawItem, lastWeight = 0) {
  const exObj = EXERCISES.find((e) => e.id === rawItem.exerciseId) || EXERCISES.find((e) => e.slug === rawItem.slug);
  const slug = exObj?.slug || rawItem.slug || 'squat';
  const isStatic = slug === 'plank' || slug === 'wall_sit' || String(rawItem.reps).toLowerCase().endsWith('s');
  const numericTarget = parseInt(String(rawItem.reps), 10) || (isStatic ? 30 : 10);
  let targetSets = rawItem.sets || 3;
  let adjustedTarget = numericTarget;

  if (todayReadiness === 'tired') {
    targetSets = Math.max(2, targetSets - 1);
    adjustedTarget = isStatic ? Math.max(15, numericTarget - 10) : Math.max(6, numericTarget - 2);
  } else if (todayReadiness === 'energized') {
    adjustedTarget = isStatic ? numericTarget + 5 : numericTarget + 2;
  }

  return {
    exerciseId: exObj?.id || rawItem.exerciseId || 1,
    slug,
    name: rawItem.name,
    targetSets,
    setsCompleted: 0,
    isStatic,
    targetReps: adjustedTarget,
    inputMode: 'manual',
    manualValue: lastWeight || 0,
    scanCode: '',
    lastScanScore: null
  };
}

window.selectTodayDay = (dayNum) => {
  selectedPlanDay = dayNum;
  renderToday();
};

window.setTodayReadiness = (level) => {
  todayReadiness = level;
  renderToday();
  const labels = {
    energized: 'Energized mode: +2 reps added to today’s targets!',
    normal: 'Balanced mode: Standard plan targets active.',
    tired: 'Recovery mode: Volume reduced for gentle movement.'
  };
  showToast(labels[level]);
};

window.addTodayWater = (ml) => {
  const habits = getDailyHabits();
  habits.waterMl = Math.min(4000, Math.max(0, (habits.waterMl || 0) + ml));
  saveDailyHabits(habits);
  renderToday();
};

window.toggleDailyHabit = (key) => {
  const habits = getDailyHabits();
  habits[key] = !habits[key];
  saveDailyHabits(habits);
  renderToday();
};

window.toggleInlineDemo = (exerciseId) => {
  if (expandedDemoIds.has(exerciseId)) expandedDemoIds.delete(exerciseId);
  else expandedDemoIds.add(exerciseId);
  renderToday();
};

window.loadFitWithAIDayIntoToday = () => {
  const fit = getFitWithAISnapshot();
  if (!fit?.generatedPlan?.days?.length) {
    switchTab('fitwithai');
    return;
  }
  const splitDay = fit.generatedPlan.days[fit.selectedDayIndex || 0] || fit.generatedPlan.days[0];
  activeWorkout = {
    id: Date.now(),
    startedAt: new Date().toISOString(),
    title: `FitWithAI: ${splitDay.dayTitle}`,
    items: splitDay.exercises.map((ex) =>
      buildActiveItem({
        exerciseId: EXERCISES.find((e) => e.slug === ex.slug)?.id || 1,
        slug: ex.slug,
        name: ex.name,
        sets: ex.sets,
        reps: ex.reps
      })
    ),
    loggedSets: []
  };
  renderToday();
  showToast(`Loaded "${splitDay.dayTitle}" into Today!`);
};

window.launchQuickCameraTest = () => {
  const selectEl = $('coach-exercise-select');
  if (selectEl) selectEl.value = 'squat';
  switchTab('coach');
};

window.startTodayWorkout = () => {
  const today = getTodaysPlanDay();
  const rawItems = today.isRest
    ? [{ exerciseId: 4, name: 'Glute Bridge', sets: 2, reps: 10 }, { exerciseId: 11, name: 'Bird-Dog Core Stability', sets: 2, reps: 8 }]
    : today.items;
  activeWorkout = {
    id: Date.now(),
    startedAt: new Date().toISOString(),
    title: today.isRest ? 'Gentle Recovery Session' : today.title,
    items: rawItems.map((item) => buildActiveItem(item, 0)),
    loggedSets: []
  };
  renderToday();
};

window.repeatLastWorkout = () => {
  const last = store.state.workoutLogs[0];
  if (!last) return alert('No previous workout logged yet.');
  const grouped = {};
  last.sets.forEach((set) => {
    if (!grouped[set.exerciseId]) {
      grouped[set.exerciseId] = {
        exerciseId: set.exerciseId,
        name: set.exerciseName,
        sets: 0,
        reps: set.reps,
        lastWeight: set.weight || 0
      };
    }
    grouped[set.exerciseId].sets += 1;
  });
  activeWorkout = {
    id: Date.now(),
    startedAt: new Date().toISOString(),
    title: `Repeat: ${last.title}`,
    items: Object.values(grouped).map((item) => buildActiveItem(item, item.lastWeight)),
    loggedSets: []
  };
  renderToday();
};

window.resetExerciseSets = (index) => {
  const item = activeWorkout?.items?.[index];
  if (!item) return;
  item.setsCompleted = 0;
  activeWorkout.loggedSets = activeWorkout.loggedSets.filter((set) => set.exerciseId !== item.exerciseId);
  renderToday();
  showToast(`${item.name}: Set counter restarted to 0.`);
};

window.toggleExerciseStatic = (index) => {
  const item = activeWorkout?.items?.[index];
  if (!item) return;
  item.isStatic = !item.isStatic;
  renderToday();
};

window.updateExerciseReps = (index, val) => {
  const item = activeWorkout?.items?.[index];
  if (item) item.targetReps = Math.max(1, Number(val) || 1);
};

window.setBlock3Mode = (index, mode) => {
  const item = activeWorkout?.items?.[index];
  if (!item) return;
  item.inputMode = mode;
  renderToday();
};

window.updateBlock3Value = (index, val) => {
  const item = activeWorkout?.items?.[index];
  if (!item) return;
  if (item.inputMode === 'scan') item.scanCode = val;
  else item.manualValue = Number(val) || 0;
};

window.swapExercise = (index) => {
  const current = activeWorkout.items[index];
  const ex = EXERCISES.find((item) => item.id === current.exerciseId);
  const alt = EXERCISES.find((item) => item.id === (ex?.alternatives?.[0] || 4)) || EXERCISES[0];
  activeWorkout.items[index] = buildActiveItem(
    { exerciseId: alt.id, name: `${alt.name} (Swapped)`, sets: current.targetSets, reps: current.targetReps },
    0
  );
  renderToday();
};

window.logSet = (index) => {
  const item = activeWorkout?.items?.[index];
  if (!item) return;
  item.setsCompleted += 1;
  activeWorkout.loggedSets.push({
    exerciseId: item.exerciseId,
    exerciseName: item.name,
    setNumber: item.setsCompleted,
    reps: item.targetReps,
    isStatic: item.isStatic,
    weight: item.inputMode === 'manual' ? Number(item.manualValue || 0) : 0,
    scanCode: item.inputMode === 'scan' ? item.scanCode : null,
    scanScore: item.lastScanScore,
    effort: item.lastScanScore ? `scan:${item.lastScanScore}%` : 'moderate'
  });
  startRestTimer(60);
  renderToday();
  showToast(`Logged Set #${item.setsCompleted} for ${item.name}`);
};

window.redirectToCameraScan = async (index) => {
  const item = activeWorkout?.items?.[index];
  if (!item) return;
  const ruleSlug = resolveCoachSlug(item.slug);
  pendingCameraScanTarget = { index, exerciseId: item.exerciseId, exerciseName: item.name, ruleSlug };
  const select = $('coach-exercise-select');
  if (select) {
    select.value = ruleSlug;
    const rule = EXERCISE_RULES[ruleSlug];
    if (rule && $('coach-setup-guide')) {
      $('coach-setup-guide').textContent = `Camera setup for ${item.name}: ${rule.cameraPosition}`;
    }
  }
  switchTab('coach');
  $('btn-mode-live')?.click();
  const consent = $('coach-consent-check');
  if (consent) consent.checked = true;
  store.state.consents.cameraOnDevice = true;
  store.save();
  coach.setExercise(ruleSlug, store.state.limitations);
  $('coach-report-box')?.classList.add('hidden');
  $('coach-start-controls')?.classList.add('hidden');
  $('coach-active-controls')?.classList.remove('hidden');
  try {
    await coach.startCamera(false);
    showToast(`Camera opened to scan ${item.name}. Check your position, then begin the set.`);
  } catch (error) {
    $('coach-active-controls')?.classList.add('hidden');
    $('coach-start-controls')?.classList.remove('hidden');
    alert(`Camera could not start: ${error?.message || 'Camera permission or device access failed.'}`);
  }
};

window.returnScannedSetToToday = () => {
  pendingCameraScanTarget = null;
  switchTab('today');
};

window.adjustRestTimer = (delta) => {
  restSecondsRemaining = Math.max(5, restSecondsRemaining + delta);
  if ($('rest-timer-val')) $('rest-timer-val').textContent = `${restSecondsRemaining}s`;
};

window.skipRestTimer = () => {
  clearInterval(restTimerInterval);
  restSecondsRemaining = 0;
  $('rest-timer-box')?.classList.add('hidden');
};

function startRestTimer(seconds) {
  clearInterval(restTimerInterval);
  restSecondsRemaining = seconds;
  const box = $('rest-timer-box');
  if (!box) return;
  box.classList.remove('hidden');
  if ($('rest-timer-val')) $('rest-timer-val').textContent = `${restSecondsRemaining}s`;
  restTimerInterval = setInterval(() => {
    restSecondsRemaining -= 1;
    if (restSecondsRemaining <= 0) {
      clearInterval(restTimerInterval);
      box.classList.add('hidden');
    } else if ($('rest-timer-val')) {
      $('rest-timer-val').textContent = `${restSecondsRemaining}s`;
    }
  }, 1000);
}

window.stopWorkoutEmergency = () => {
  clearInterval(restTimerInterval);
  activeWorkout = null;
  pendingCameraScanTarget = null;
  alert('Workout stopped. Rest, hydrate, and seek medical help if pain or symptoms persist.');
  renderToday();
};

window.finishWorkout = async () => {
  if (!activeWorkout) return;
  const painReported = $('workout-pain-check')?.checked || false;
  const completed = {
    id: activeWorkout.id,
    date: new Date().toISOString().slice(0, 10),
    title: activeWorkout.title,
    durationMin: Math.max(5, Math.round((Date.now() - new Date(activeWorkout.startedAt)) / 60000)),
    sets: activeWorkout.loggedSets,
    painReported
  };
  store.state.workoutLogs.unshift(completed);
  if (painReported) generateMonthlyPlan(true);
  store.save();
  await store.api('/workouts', { method: 'POST', body: JSON.stringify(completed) });
  activeWorkout = null;
  pendingCameraScanTarget = null;
  clearInterval(restTimerInterval);
  renderAll();
  showToast('Workout saved to your history!');
};

function renderActiveWorkout(riskBanner) {
  const totalTarget = activeWorkout.items.reduce((sum, item) => sum + item.targetSets, 0);
  const totalDone = activeWorkout.items.reduce((sum, item) => sum + item.setsCompleted, 0);
  const progress = totalTarget ? Math.min(100, Math.round((totalDone / totalTarget) * 100)) : 0;

  $('today-content').innerHTML = `
    <div class="today-dashboard today-active-view">
      ${riskBanner}
      <section class="today-active-session">
        <div class="today-active-heading">
          <div><p class="today-eyebrow"><span class="today-live-dot"></span> SESSION IN PROGRESS</p><h1>${escapeHtml(activeWorkout.title)}</h1></div>
          <button type="button" onclick="stopWorkoutEmergency()" class="today-button today-button-danger">Stop session</button>
        </div>
        <div class="today-progress-summary"><span>${totalDone} of ${totalTarget} sets completed</span><strong>${progress}%</strong></div>
        <div class="today-progress-track" role="progressbar" aria-label="Workout progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><div style="width:${progress}%"></div></div>

        <div id="rest-timer-box" class="${restSecondsRemaining > 0 ? '' : 'hidden'} today-rest-timer flex flex-wrap items-center justify-between gap-3">
          <div><span class="today-rest-kicker">Rest timer</span><div id="rest-timer-val" class="today-rest-value">${restSecondsRemaining}s</div></div>
          <div class="today-rest-controls"><button type="button" onclick="adjustRestTimer(-15)">-15s</button><button type="button" onclick="adjustRestTimer(15)">+15s</button><button type="button" onclick="skipRestTimer()">Skip</button></div>
        </div>

        <div class="today-active-exercise-list">
        ${activeWorkout.items.map((item, idx) => {
          const ex = EXERCISES.find((e) => e.id === item.exerciseId);
          const demoOpen = expandedDemoIds.has(item.exerciseId);
          return `<article class="today-active-exercise">
            <div class="today-active-exercise-heading"><div><h2>${escapeHtml(item.name)}</h2><p>Target: ${item.targetSets} × ${item.targetReps}${item.isStatic ? 's (Static)' : ' reps'} <span>•</span> Logged: <strong>${item.setsCompleted} sets</strong></p></div><div class="today-active-exercise-actions">${ex ? `<button type="button" onclick="toggleInlineDemo(${item.exerciseId})">${demoOpen ? 'Hide Guide' : '▶ Demo & Steps'}</button>` : ''}<button type="button" onclick="swapExercise(${idx})">Swap</button></div></div>
            ${demoOpen && ex ? `<div class="p-3.5 rounded-xl bg-slate-950 border border-slate-800 grid md:grid-cols-2 gap-3">${renderVideoPreviewCard(`active-vid-${item.exerciseId}`, ex.youtubeId, ex.name, true)}<div><p class="font-bold text-emerald-400 text-xs mb-1">Form Steps:</p><ol class="list-decimal pl-4 text-xs text-slate-300 space-y-1">${ex.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ol></div></div>` : ''}
            <div class="today-active-block-grid">
              <div class="today-active-block"><div><span>1 · Sets done</span><button type="button" onclick="resetExerciseSets(${idx})">Reset</button></div><strong>${item.setsCompleted}</strong><small>of ${item.targetSets} sets</small></div>
              <div class="today-active-block"><div><span>${item.isStatic ? '2 · Hold time' : '2 · Repetitions'}</span><button type="button" onclick="toggleExerciseStatic(${idx})">${item.isStatic ? 'Switch to reps' : 'Switch to hold'}</button></div><input aria-label="Target repetitions or hold time" type="number" min="1" value="${item.targetReps}" onchange="updateExerciseReps(${idx},this.value)"></div>
              <div class="today-active-block"><div><span>3 · ${item.inputMode === 'scan' ? 'Scan entry' : 'Manual (' + escapeHtml(store.state.user.units) + ')'}</span><div class="today-input-mode"><button type="button" onclick="setBlock3Mode(${idx},'manual')" class="${item.inputMode === 'manual' ? 'is-selected' : ''}">Manual</button><button type="button" onclick="setBlock3Mode(${idx},'scan')" class="${item.inputMode === 'scan' ? 'is-selected' : ''}">Scan</button></div></div>${item.inputMode === 'scan' ? `<input aria-label="Scan code or score" type="text" value="${escapeHtml(item.scanCode || '')}" onchange="updateBlock3Value(${idx},this.value)" placeholder="Scan code or score...">` : `<input aria-label="Weight or score" type="number" step="0.5" value="${item.manualValue}" onchange="updateBlock3Value(${idx},this.value)">`}</div>
              <div class="today-active-block"><span>4 · Log this set</span><div class="today-log-actions"><button type="button" onclick="logSet(${idx})">+ Log set</button><button type="button" onclick="redirectToCameraScan(${idx})">Camera scan</button></div></div>
            </div>
          </article>`;
        }).join('')}
        </div>

        <div class="today-active-footer"><label><input id="workout-pain-check" type="checkbox">Report joint or muscle discomfort</label><button type="button" onclick="finishWorkout()" class="today-button today-button-primary">Finish workout</button></div>
      </section>
    </div>
  `;
}

function getTodayDateKey() {
  return new Date().toISOString().slice(0, 10);
}

function getDailyHabits() {
  try {
    return JSON.parse(localStorage.getItem(`smart_gym_habits_${getTodayDateKey()}`))
      || { waterMl: 750, waterGoal: 2500, warmup: false, stretch: false };
  } catch {
    return { waterMl: 750, waterGoal: 2500, warmup: false, stretch: false };
  }
}

function saveDailyHabits(habits) {
  localStorage.setItem(`smart_gym_habits_${getTodayDateKey()}`, JSON.stringify(habits));
}

function getFitWithAISnapshot() {
  try {
    return JSON.parse(localStorage.getItem('smart_gym_fitwithai_v1'));
  } catch {
    return null;
  }
}

function getAthleteStatsSummary() {
  const u = store.state.user || {};
  const p = store.state.profile || {};
  const heightCm = Number(p.heightCm || 178);
  const weightKg = Number(p.weightKg || 70);
  const age = Number(u.age || (u.birthYear ? new Date().getFullYear() - u.birthYear : 23));
  const gender = p.gender || 'male';
  const bmi = Number((weightKg / (Math.max(1.2, heightCm / 100) ** 2)).toFixed(1));
  const bmiLabel = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Healthy Zone' : bmi < 30 ? 'Overweight' : 'High BMI';
  const s = gender === 'female' ? -161 : 5;
  const dailyKcal = Math.round((10 * weightKg + 6.25 * heightCm - 5 * age + s) * 1.2);
  const goalLabels = {
    build_strength: 'Build Muscle & Strength',
    lose_weight: 'Lose Weight & Burn Fat',
    move_more: 'Move More & Build Habit',
    stay_mobile: 'Stay Mobile & Flexible',
    recover: 'Gentle Injury Recovery'
  };
  return {
    name: u.displayName || 'Athlete',
    age,
    heightCm,
    weightKg,
    bmi,
    bmiLabel,
    dailyKcal,
    goalTitle: goalLabels[p.goal] || 'Build Muscle & Strength',
    equipment: (p.equipment || 'none').replace('_', ' '),
    daysPerWeek: p.daysPerWeek || 4,
    minutesPerSession: p.minutesPerSession || 30
  };
}

function getGreeting() {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}

function renderToday() {
  const container = $('today-content');
  if (!container) return;
  const stats = getAthleteStatsSummary();
  const fit = getFitWithAISnapshot();
  const habits = getDailyHabits();
  const latestRx = (store.state.prescriptionHistory || [])[0] || null;
  const logs = store.state.workoutLogs || [];
  const liveSessions = store.state.liveSessions || [];

  if (activeWorkout) {
    renderActiveWorkout(
      store.state.screening.riskFlagged
        ? '<div class="today-safety-alert" role="alert"><span class="today-safety-alert-mark" aria-hidden="true">!</span><p><strong>Health screening notice</strong>Check with your doctor before starting. Stop if anything feels painful or unusual.</p></div>'
        : ''
    );
    return;
  }

  const selectedDay = getTodaysPlanDay(selectedPlanDay);
  const todayNum = ((new Date().getDay() + 6) % 7) + 1;
  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const trainingDays = new Set(getTrainingDays());
  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const sessionItems = Array.isArray(selectedDay.items) ? selectedDay.items : [];
  const currentUtc = new Date();
  const weekStartUtc = new Date(Date.UTC(currentUtc.getUTCFullYear(), currentUtc.getUTCMonth(), currentUtc.getUTCDate()));
  weekStartUtc.setUTCDate(weekStartUtc.getUTCDate() - ((weekStartUtc.getUTCDay() + 6) % 7));
  const nextWeekStartUtc = new Date(weekStartUtc);
  nextWeekStartUtc.setUTCDate(nextWeekStartUtc.getUTCDate() + 7);
  const weekStartKey = weekStartUtc.toISOString().slice(0, 10);
  const nextWeekStartKey = nextWeekStartUtc.toISOString().slice(0, 10);
  const workoutsThisWeek = logs.filter((log) => {
    const loggedDate = typeof log.date === 'string' ? log.date.slice(0, 10) : '';
    return loggedDate >= weekStartKey && loggedDate < nextWeekStartKey;
  }).length;
  const waterPct = Math.min(100, Math.round(((habits.waterMl || 0) / (habits.waterGoal || 2500)) * 100));
  const latestScore = liveSessions[0]?.score ?? null;
  const limitations = store.state.limitations?.length
    ? store.state.limitations.map((l) => `<span class="today-profile-chip today-protection-chip">${escapeHtml(l.replace('_', ' '))} protected</span>`).join('')
    : '<span class="today-profile-chip today-mobility-chip">Full joint mobility</span>';
  const readinessNotes = {
    energized: 'A little extra energy? Your workout targets will include a small progression.',
    normal: 'Balanced mode is on. Your plan targets stay as written.',
    tired: 'Taking it lighter? Your session will use reduced volume.'
  };
  const riskBanner = store.state.screening.riskFlagged
    ? '<div class="today-safety-alert" role="alert"><span class="today-safety-alert-mark" aria-hidden="true">!</span><p><strong>Health screening notice</strong>Check with your doctor before starting. Stop if anything feels painful or unusual.</p></div>'
    : '';

  container.innerHTML = `
    <div class="today-dashboard">
      ${riskBanner}

      <section class="today-hero today-motion-item">
        <div class="today-hero-copy">
          <p class="today-eyebrow"><span class="today-live-dot"></span>${escapeHtml(dateLabel)} <span class="today-eyebrow-divider">/</span> YOUR TRAINING DAY</p>
          <h1>${getGreeting()}, ${escapeHtml(stats.name)}.</h1>
          <p class="today-hero-lede">A steady session today is progress. Move at your pace and make room for recovery.</p>
          <div class="today-goal-block"><span class="today-goal-label">YOUR CURRENT GOAL</span><strong>${escapeHtml(stats.goalTitle)}</strong></div>
          <div class="today-profile-chips">${limitations}<span class="today-profile-chip today-equipment-chip">${escapeHtml(stats.equipment)}</span></div>
        </div>
        <div class="today-hero-art" aria-hidden="true">
          <span class="today-hero-orbit today-hero-orbit-one"></span><span class="today-hero-orbit today-hero-orbit-two"></span>
          <span class="today-hero-art-label">SHOW UP<br>FOR YOURSELF</span>
        </div>
        <button type="button" onclick="switchTab('profile')" class="today-button today-button-quiet today-edit-profile">Edit goal &amp; metrics</button>
      </section>

      <section class="today-stats-grid" aria-label="Your training snapshot">
        <article class="today-stat-card today-motion-item">
          <span class="today-stat-label">Body mass index</span>
          <div class="today-stat-primary"><strong>${stats.bmi}</strong><span>${escapeHtml(stats.bmiLabel)}</span></div>
          <p>${stats.heightCm} cm <i></i> ${stats.weightKg} kg <i></i> ${stats.age} years</p>
        </article>
        <article class="today-stat-card today-motion-item">
          <span class="today-stat-label">Daily energy estimate</span>
          <div class="today-stat-primary"><strong>${stats.dailyKcal.toLocaleString()}</strong><span>kcal</span></div>
          <p>Profile-based estimate</p>
        </article>
        <article class="today-stat-card today-motion-item">
          <span class="today-stat-label">Weekly workout target</span>
          <div class="today-stat-primary"><strong>${Math.min(workoutsThisWeek, stats.daysPerWeek)} <small>/ ${stats.daysPerWeek}</small></strong><span>sessions</span></div>
          <p>${stats.minutesPerSession} min per session</p>
        </article>
        <article class="today-stat-card today-motion-item">
          <span class="today-stat-label">Latest form score</span>
          <div class="today-stat-primary"><strong>${latestScore !== null ? `${latestScore}%` : 'Ready'}</strong></div>
          <p>${liveSessions.length} camera ${liveSessions.length === 1 ? 'check' : 'checks'}</p>
        </article>
      </section>

      <section class="today-planning-row">
        <div class="today-panel today-schedule-panel today-motion-item">
          <div class="today-section-heading"><div><p class="today-section-kicker">PLAN YOUR WEEK</p><h2>Weekly schedule</h2></div><span class="today-hint">Choose a day to preview</span></div>
          <div class="today-week-grid">
            ${dayNames.map((label, i) => {
              const d = i + 1;
              const selected = d === selectedPlanDay;
              const workout = trainingDays.has(d);
              const status = d === todayNum ? 'Today' : workout ? 'Train' : 'Rest';
              return `<button type="button" onclick="selectTodayDay(${d})" aria-label="${label}, ${status}" aria-pressed="${selected}" class="today-day-button${selected ? ' is-selected' : ''}${d === todayNum ? ' is-today' : ''}${workout ? ' is-training' : ' is-rest'}"><span class="today-day-name">${label}</span><span class="today-day-dot"></span><span class="today-day-status">${status}</span></button>`;
            }).join('')}
          </div>
        </div>
        <div class="today-panel today-readiness-panel today-motion-item">
          <div class="today-section-heading"><div><p class="today-section-kicker">CHECK IN</p><h2>How do you feel?</h2></div></div>
          <div class="today-readiness-options" role="group" aria-label="Choose today's readiness">
            ${[['energized', 'High energy'], ['normal', 'Ready'], ['tired', 'Sore / light']].map(([key, label]) => `<button type="button" onclick="setTodayReadiness('${key}')" aria-pressed="${todayReadiness === key}" class="today-readiness-button${todayReadiness === key ? ' is-selected' : ''}">${label}</button>`).join('')}
          </div>
          <p class="today-readiness-note">${readinessNotes[todayReadiness] || readinessNotes.normal}</p>
        </div>
      </section>

      <section class="today-session-panel today-motion-item">
        <div class="today-session-heading">
          <div><p class="today-section-kicker">${selectedPlanDay === todayNum ? "TODAY'S SCHEDULED SESSION" : `PREVIEWING ${dayNames[selectedPlanDay - 1].toUpperCase()}`}</p><h2>${escapeHtml(selectedDay.title)}</h2><p>${selectedDay.isRest ? 'Recovery is part of training. Keep movement gentle and optional.' : `${sessionItems.length} planned ${sessionItems.length === 1 ? 'movement' : 'movements'} · ${stats.minutesPerSession} min target`}</p></div>
          <div class="today-session-actions">${logs.length ? '<button type="button" onclick="repeatLastWorkout()" class="today-button today-button-quiet">Repeat last</button>' : ''}<button type="button" onclick="startTodayWorkout()" class="today-button today-button-primary">${selectedDay.isRest ? 'Start gentle stretch' : 'Start workout'} <span aria-hidden="true">→</span></button></div>
        </div>
        ${selectedDay.isRest
          ? '<div class="today-recovery-message"><span class="today-recovery-icon" aria-hidden="true">↗</span><div><strong>Make space to recover</strong><p>Try a comfortable walk or a few minutes of gentle mobility. Skip anything that does not feel right.</p></div></div>'
          : `<div class="today-exercise-grid" aria-label="Planned exercises">${sessionItems.map((it, index) => {
          const ex = EXERCISES.find((e) => e.id === it.exerciseId);
          const open = expandedDemoIds.has(it.exerciseId);
          return `<article class="today-exercise-card">
            <span class="today-exercise-number">${String(index + 1).padStart(2, '0')}</span>
            <div class="today-exercise-copy"><h3>${escapeHtml(it.name)}</h3><p>${escapeHtml(it.sets)} sets <span>×</span> ${escapeHtml(it.reps)}</p></div>
            <button type="button" onclick="toggleInlineDemo(${it.exerciseId})" aria-expanded="${open}" class="today-demo-button">${open ? 'Hide demo' : '▶ Demo'}</button>
            ${open && ex ? `<div id="today-exercise-demo-${it.exerciseId}" class="today-exercise-demo">${renderVideoPreviewCard(`today-vid-${it.exerciseId}`, ex.youtubeId, ex.name, true)}<p>${escapeHtml(ex.steps[0])}</p></div>` : ''}
          </article>`;
        }).join('') || '<p class="today-empty-session">No movements are scheduled for this session yet.</p>'}</div>`}
      </section>

      <section class="today-tools-grid" aria-label="Daily tools">
        <article class="today-tool-card today-tool-fit today-motion-item">
          <span class="today-tool-icon" aria-hidden="true">✦</span>
          <p class="today-section-kicker">YOUR PERSONAL SPLIT</p>
          ${fit?.generatedPlan ? `<h2>${escapeHtml(fit.generatedPlan.programName)}</h2><p>${escapeHtml(fit.generatedPlan.days[fit.selectedDayIndex || 0]?.dayTitle || 'Custom Split')} · ${fit.generatedPlan.days.length} training days</p><button type="button" onclick="loadFitWithAIDayIntoToday()" class="today-tool-link">Load into Today <span aria-hidden="true">→</span></button>` : '<h2>FitWithAI split</h2><p>Build a personalized strength split based on your body metrics.</p>'}
          <button type="button" onclick="switchTab('fitwithai')" class="today-tool-button">${fit?.generatedPlan ? 'Open FitWithAI' : 'Build a split plan'} <span aria-hidden="true">→</span></button>
        </article>

        <article class="today-tool-card today-tool-prescription today-motion-item">
          <span class="today-tool-icon" aria-hidden="true">+</span>
          <p class="today-section-kicker">PRESCRIPTION GUIDANCE</p>
          ${latestRx ? `<h2>Latest clinical match</h2><p>${escapeHtml(latestRx.summaryNote || 'Prescription exercises analyzed.')}</p>` : '<h2>Have a doctor’s note?</h2><p>Analyze a prescription for safe exercise matches and demo videos.</p>'}
          <button type="button" onclick="switchTab('prescription')" class="today-tool-button">${latestRx ? 'View prescription details' : 'Analyze prescription'} <span aria-hidden="true">→</span></button>
        </article>

        <article class="today-tool-card today-habits-card today-motion-item">
          <div class="today-water-heading"><div><p class="today-section-kicker">SMALL STEPS COUNT</p><h2>Daily readiness</h2></div><span class="today-water-value">${habits.waterMl} <small>/ ${habits.waterGoal} ml</small></span></div>
          <div class="today-water-track" role="progressbar" aria-label="Water intake" aria-valuemin="0" aria-valuemax="${habits.waterGoal}" aria-valuenow="${Math.min(habits.waterMl, habits.waterGoal)}"><div style="width:${waterPct}%"></div></div>
          <div class="today-water-actions"><button type="button" onclick="addTodayWater(250)">+250 ml</button><button type="button" onclick="addTodayWater(500)">+500 ml</button></div>
          <label class="today-habit-option"><input type="checkbox" ${habits.warmup ? 'checked' : ''} onchange="toggleDailyHabit('warmup')"><span>5-minute mobility warmup</span></label>
          <label class="today-habit-option"><input type="checkbox" ${habits.stretch ? 'checked' : ''} onchange="toggleDailyHabit('stretch')"><span>Cooldown stretch</span></label>
          <button type="button" onclick="launchQuickCameraTest()" class="today-camera-button">Quick camera form check</button>
        </article>
      </section>
      <p class="today-disclaimer">Your body metrics and energy figures are estimates for general fitness planning, not medical advice.</p>
    </div>
  `;
}

// ============================================================================
// NAVIGATION & COACH (LIVE CAMERA + MANUAL VIDEO UPLOAD)
// ============================================================================
function switchTab(target) {
  if (target !== 'coach' && coach?.running) coach.stopCamera(false);
  try {
    sessionStorage.setItem('smart_gym_active_tab_v1', target);
  } catch {
    // Session storage may be unavailable in restricted browser contexts.
  }
  document.querySelectorAll('.tab-panel').forEach((panel) => panel.classList.add('hidden'));
  $(`tab-${target}`)?.classList.remove('hidden');
  document.querySelectorAll('#app-taskbar [data-tab]').forEach((item) => {
    item.classList.remove(
      'bg-[#4A9DAE]',
      'bg-sky-600',
      'bg-emerald-600',
      'text-[#F6F2E8]',
      'text-white',
      'shadow-sm',
      'font-semibold',
      'active'
    );
    item.removeAttribute('aria-current');
  });
  document.querySelectorAll(`#app-taskbar [data-tab="${target}"]`).forEach((item) => {
    item.classList.add('active');
    item.setAttribute('aria-current', 'page');
  });
  renderAll();
  if (target === 'progress' && store.state.token) {
    store.syncProgress().then(() => renderProgress());
  }
}

window.switchTab = switchTab;

function initCoach() {
  if (!$('coach-video') || typeof LiveCameraCoach !== 'function') return;

  const selectEl = $('coach-exercise-select');
  const setCoachModeSelection = (mode) => {
    const liveSelected = mode === 'live';
    $('btn-mode-live')?.classList.toggle('is-selected', liveSelected);
    $('btn-mode-live')?.setAttribute('aria-pressed', String(liveSelected));
    $('btn-mode-upload')?.classList.toggle('is-selected', !liveSelected);
    $('btn-mode-upload')?.setAttribute('aria-pressed', String(!liveSelected));
  };

  if (selectEl && selectEl.options.length === 0) {
    Object.values(EXERCISE_RULES).forEach((rule) => {
      const opt = document.createElement('option');
      opt.value = rule.id;
      opt.textContent = rule.name;
      selectEl.appendChild(opt);
    });
    selectEl.addEventListener('change', () => {
      const rule = EXERCISE_RULES[selectEl.value];
      if (rule && $('coach-setup-guide')) {
        $('coach-setup-guide').textContent = `Camera setup: ${rule.cameraPosition}`;
      }
    });
  }

  coach = new LiveCameraCoach({
    videoEl: $('coach-video'),
    canvasEl: $('coach-canvas'),
    onStatus: (message, passed = false) => {
      const status = $('coach-setup-status');
      if (status) status.textContent = message;
      const begin = $('btn-coach-begin-set');
      if (begin) begin.disabled = !passed;
    },
    onCue: (cue) => {
      if ($('coach-live-cue')) $('coach-live-cue').textContent = cue;
    },
    onExerciseMatch: ({ mismatch, selectedName, detectedName }) => {
      const stage = document.querySelector('.coach-camera-stage');
      const warning = $('coach-exercise-warning');
      const detectedLabel = $('coach-detected-exercise');
      stage?.classList.toggle('is-exercise-mismatch', Boolean(mismatch));
      if (warning) {
        warning.classList.toggle('hidden', !mismatch);
        warning.textContent = mismatch
          ? `Wrong exercise: camera sees ${detectedName}. Selected exercise: ${selectedName}.`
          : '';
      }
      if (detectedLabel) {
        detectedLabel.textContent = detectedName
          ? `Movement detected: ${detectedName}${mismatch ? ` (selected: ${selectedName})` : ''}`
          : 'Position yourself inside the frame before starting your setup check.';
      }
    },
    onRep: (count, score) => {
      if ($('coach-rep-count')) $('coach-rep-count').textContent = count;
      if ($('coach-last-score')) $('coach-last-score').textContent = `${score}/100`;
    },
    onFinish: async (report) => {
      $('coach-active-controls')?.classList.add('hidden');
      $('coach-start-controls')?.classList.remove('hidden');
      $('btn-upload-finish')?.classList.add('hidden');
      $('btn-upload-stop')?.classList.add('hidden');

      const session = { id: Date.now(), date: new Date().toISOString().slice(0, 10), ...report };
      store.state.liveSessions.unshift(session);
      store.save();
      await store.api('/live/sessions', { method: 'POST', body: JSON.stringify(session) });

      let returnButton = '';
      if (pendingCameraScanTarget && activeWorkout?.items?.[pendingCameraScanTarget.index]) {
        const target = activeWorkout.items[pendingCameraScanTarget.index];
        if (report.reps > 0) {
          target.targetReps = report.reps;
          target.isStatic = report.repType === 'hold';
        }
        target.inputMode = 'scan';
        target.lastScanScore = report.score ?? report.confidence;
        const resultLabel = report.repType === 'hold' ? `${report.reps}s` : `${report.reps}R`;
        target.scanCode = `SCAN-${resultLabel}-${report.score ?? report.confidence}%`;
        returnButton =
          '<div class="mt-3 pt-3 border-t border-slate-700"><button type="button" onclick="returnScannedSetToToday()" class="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm">✓ Apply Scanned Evaluation & Return to Today Workout →</button></div>';
      }

      const sourceBadge =
        report.sourceMode === 'upload'
          ? '<span class="text-xs px-2 py-0.5 rounded bg-sky-950 text-sky-300 ml-2">Uploaded Video</span>'
          : '<span class="text-xs px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 ml-2">Live Camera</span>';
      const box = $('coach-report-box');
      box?.classList.remove('hidden');
      if (box) {
        const movementCheck = report.exerciseMismatchFound
          ? `<p class="text-sm mt-1 text-rose-700"><strong>Exercise mismatch:</strong> Selected ${escapeHtml(report.exerciseName)}; camera detected ${escapeHtml(report.detectedExercise || 'a different movement')}.</p>`
          : `<p class="text-sm mt-1"><strong>Movement detected:</strong> ${escapeHtml(report.detectedExercise || 'Not enough clear movement to identify confidently')}.</p>`;
        box.innerHTML = `<h4 class="font-bold text-emerald-400 text-lg">Analysis Report — ${escapeHtml(report.exerciseName)}${sourceBadge}</h4><p class="text-sm">Detected: <strong>${report.reps} ${report.repType === 'hold' ? 'seconds' : 'reps'}</strong> · Confidence: <strong>${report.confidence}%</strong></p>${movementCheck}<p class="text-sm mt-1">Overall Form Score: <strong>${report.score === null ? 'Low confidence — ensure full body is visible' : `${report.score}/100`}</strong></p>${returnButton}<p class="text-xs text-slate-400 mt-2">Coaching is informational only. Stop if you feel pain.</p>`;
      }
      renderProgress();
      showToast('Analysis report saved!');
    }
  });

  $('btn-mode-live')?.addEventListener('click', () => {
    if (coach?.running) coach.stopCamera(false);
    $('panel-coach-live')?.classList.remove('hidden');
    $('panel-coach-upload')?.classList.add('hidden');
    setCoachModeSelection('live');
  });

  $('btn-mode-upload')?.addEventListener('click', () => {
    if (coach?.running) coach.stopCamera(false);
    $('panel-coach-live')?.classList.add('hidden');
    $('panel-coach-upload')?.classList.remove('hidden');
    setCoachModeSelection('upload');
  });

  $('btn-coach-check')?.addEventListener('click', async () => {
    if (!$('coach-consent-check')?.checked) return alert('Please confirm camera consent first.');
    store.state.consents.cameraOnDevice = true;
    store.save();
    if (selectEl) coach.setExercise(selectEl.value, store.state.limitations);
    $('coach-report-box')?.classList.add('hidden');
    const startButton = $('btn-coach-check');
    if (startButton) {
      startButton.disabled = true;
      startButton.textContent = 'Opening camera...';
    }
    try {
      await coach.startCamera(false);
      $('coach-start-controls')?.classList.add('hidden');
      $('coach-active-controls')?.classList.remove('hidden');
    } catch (err) {
      $('coach-active-controls')?.classList.add('hidden');
      $('coach-start-controls')?.classList.remove('hidden');
      alert(`Camera error: ${err.name === 'NotAllowedError'
        ? 'Camera permission was denied. Allow camera access in browser settings, then try again.'
        : err.message}`);
    } finally {
      if (startButton) {
        startButton.disabled = false;
        startButton.innerHTML = '1. Start Camera &amp; Run Setup Check';
      }
    }
  });

  $('btn-coach-begin-set')?.addEventListener('click', () => coach.beginActiveSet());
  $('btn-coach-finish')?.addEventListener('click', () => coach.stopCamera(true));
  $('btn-coach-stop')?.addEventListener('click', () => {
    coach.stopCamera(false);
    $('coach-active-controls')?.classList.add('hidden');
    $('coach-start-controls')?.classList.remove('hidden');
  });

  $('btn-upload-analyze')?.addEventListener('click', async () => {
    const file = $('coach-video-file')?.files?.[0];
    if (!file) return alert('Please choose a video file (MP4, WebM, or MOV) first.');
    const speed = Number($('coach-upload-speed')?.value || 1.0);
    if (selectEl) coach.setExercise(selectEl.value, store.state.limitations);
    $('coach-report-box')?.classList.add('hidden');
    $('btn-upload-finish')?.classList.remove('hidden');
    $('btn-upload-stop')?.classList.remove('hidden');
    const analyzeButton = $('btn-upload-analyze');
    if (analyzeButton) {
      analyzeButton.disabled = true;
      analyzeButton.textContent = 'Preparing video...';
    }
    try {
      await coach.startVideoFile(file, speed);
    } catch (err) {
      alert(err.message);
    } finally {
      if (analyzeButton) {
        analyzeButton.disabled = false;
        analyzeButton.textContent = 'Analyze Uploaded Video';
      }
    }
  });

  $('btn-upload-finish')?.addEventListener('click', () => coach.stopCamera(true));
  $('btn-upload-stop')?.addEventListener('click', () => {
    coach.stopCamera(false);
    $('btn-upload-finish')?.classList.add('hidden');
    $('btn-upload-stop')?.classList.add('hidden');
  });
}

// ============================================================================
// EXERCISE LIBRARY (CLICK-TO-PLAY PREVIEWS + DIRECT YOUTUBE LINKS)
// ============================================================================
async function syncLibraryFromServer() {
  try {
    const res = await fetch('http://localhost:4000/api/exercises');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.exercises) && data.exercises.length > 0) {
        const localBySlug = new Map(EXERCISES.map((item) => [item.slug, item]));
        cachedLibraryExercises = data.exercises.map((srvEx) => {
          const verified = localBySlug.get(srvEx.slug);
          return {
            ...srvEx,
            youtubeId: verified?.youtubeId || srvEx.youtubeId
          };
        });
        renderLibrary();
      }
    }
  } catch {
    // Keep local EXERCISES fallback if offline
  }
}

function bindLibraryFilters() {
  ($('library-equip-filter') || document.querySelector('#tab-library select'))?.addEventListener('change', renderLibrary);
  ($('library-search') || document.querySelector('#tab-library input'))?.addEventListener('input', renderLibrary);
}

function renderLibrary() {
  const grid = $('library-grid');
  if (!grid) return;

  const filterEl = $('library-equip-filter') || document.querySelector('#tab-library select');
  const searchEl = $('library-search') || document.querySelector('#tab-library input');
  const filter = filterEl?.value || 'all';
  const search = (searchEl?.value || '').toLowerCase().trim();

  const list = cachedLibraryExercises.filter((ex) => {
    if (filter !== 'all' && ex.equipment !== filter) return false;
    if (search) {
      const hay = `${ex.name} ${(ex.muscles || []).join(' ')}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  if (list.length === 0) {
    grid.innerHTML = `<p class="text-sm text-slate-400 col-span-2">No exercises match "${escapeHtml(search)}".</p>`;
    return;
  }

  grid.innerHTML = list
    .map((ex) => {
      const flagged = (ex.bodyPartsLoaded || []).some((p) => store.state.limitations.includes(p));
      const ytUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(ex.youtubeId)}`;

      return `
      <div class="library-motion-card p-4 rounded-2xl bg-slate-900 border ${flagged ? 'border-amber-500/60' : 'border-slate-800'} flex flex-col justify-between space-y-3">
        <div>
          <div class="flex items-center justify-between gap-2 mb-2">
            <span class="text-xs px-2.5 py-0.5 rounded-lg bg-slate-800 text-emerald-400 uppercase">${escapeHtml((ex.equipment || 'none').replace('_', ' '))}</span>
            ${ex.hasLiveCoach ? '<span class="text-xs px-2.5 py-0.5 rounded-lg bg-emerald-950 text-emerald-300 border border-emerald-600/40">Live Camera</span>' : ''}
          </div>
          <h3 class="font-bold text-white text-lg">${escapeHtml(ex.name)}</h3>
          <p class="text-xs text-slate-400 mb-3">Muscles: ${escapeHtml((ex.muscles || []).join(', '))}</p>
          ${flagged ? '<p class="text-xs text-amber-300 mb-2">⚠ Loads a body part flagged in your limitations.</p>' : ''}

          ${renderVideoPreviewCard(`lib-vid-${ex.id}`, ex.youtubeId, ex.name, false)}

          <a href="${ytUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 underline mb-2">
            ▶ Watch Video on YouTube ↗
          </a>

          <ul class="text-xs text-slate-300 list-disc pl-4 space-y-1">
            ${(ex.steps || []).map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
          </ul>
        </div>
      </div>`;
    })
    .join('');
}

// ============================================================================
// MONTHLY PLAN & PROGRESS RENDERERS
// ============================================================================
function renderPlan() {
  const el = $('plan-content');
  if (!el) return;
  if (!store.state.monthlyPlan) generateMonthlyPlan();

  const weeks = store.state.monthlyPlan.weeks;
  const totalDays = weeks.reduce((total, week) => total + week.days.length, 0);
  const totalSessions = weeks.reduce(
    (total, week) => total + week.days.filter((day) => !day.isRest).length,
    0
  );
  const sessionsPerWeek = weeks[0]?.days.filter((day) => !day.isRest).length || 0;
  const phaseLabels = ['Find your rhythm', 'Build consistency', 'Progress steadily', 'Lighter recovery'];

  el.innerHTML = `
    <div class="monthly-plan">
      <header class="monthly-plan-hero">
        <div class="monthly-plan-hero-copy">
          <span class="monthly-plan-eyebrow"><span aria-hidden="true"></span> YOUR NEXT FOUR WEEKS</span>
          <h2>Your training plan, week by week</h2>
          <p>A practical rhythm of strength sessions and recovery days, built from your available exercise library.</p>
          <p class="monthly-plan-disclaimer">General fitness guidance only. Adjust or skip any movement that does not feel right for you.</p>
        </div>
        <button id="btn-rebuild-plan" type="button" class="monthly-plan-rebuild" aria-label="Rebuild your 4-week training plan">
          <span aria-hidden="true">↻</span> Rebuild plan
        </button>
      </header>

      <section class="monthly-plan-overview" aria-label="Plan at a glance">
        <article class="monthly-plan-stat">
          <span class="monthly-plan-stat-icon" aria-hidden="true">▦</span>
          <div><small>PLAN LENGTH</small><strong>${totalDays} days</strong><span>4 weeks</span></div>
        </article>
        <article class="monthly-plan-stat">
          <span class="monthly-plan-stat-icon" aria-hidden="true">↗</span>
          <div><small>TRAINING SESSIONS</small><strong>${totalSessions}</strong><span>${sessionsPerWeek} per week</span></div>
        </article>
        <article class="monthly-plan-stat monthly-plan-stat-recovery">
          <span class="monthly-plan-stat-icon" aria-hidden="true">☼</span>
          <div><small>RECOVERY</small><strong>Week 4</strong><span>A lighter deload week</span></div>
        </article>
      </section>

      <div class="monthly-plan-section-heading">
        <div><span>YOUR PROGRAM</span><h3>One week at a time</h3></div>
        <p>Open a training day to see its exercises.</p>
      </div>

      <div class="monthly-plan-week-grid">
      ${weeks
        .map(
          (week, index) => {
            const weekNumber = week.week || index + 1;
            const workouts = week.days.filter((day) => !day.isRest).length;
            const recoveryDays = week.days.length - workouts;
            const phase = phaseLabels[index] || 'Keep showing up';

            return `
        <article class="monthly-plan-week" style="--week-delay: ${index * 70}ms">
          <header class="monthly-plan-week-heading">
            <span class="monthly-plan-week-number" aria-hidden="true">${String(weekNumber).padStart(2, '0')}</span>
            <div class="monthly-plan-week-copy">
              <span>WEEK ${String(weekNumber).padStart(2, '0')}</span>
              <h3>${escapeHtml(week.label)}</h3>
              <p>${workouts} sessions <span aria-hidden="true">·</span> ${recoveryDays} recovery days</p>
            </div>
            <span class="monthly-plan-phase">${phase}</span>
          </header>
          <div class="monthly-plan-days">
            ${week.days
              .map(
                (day) => {
                  if (day.isRest) {
                    return `
              <article class="monthly-plan-day monthly-plan-rest">
                <span class="monthly-plan-day-icon" aria-hidden="true">☼</span>
                <div class="monthly-plan-day-copy">
                  <span>DAY ${day.day} <i aria-hidden="true">·</i> RECOVERY</span>
                  <strong>Active recovery or rest</strong>
                  <p>${escapeHtml(day.suggestion || 'Take an easy walk or enjoy a full rest day.')}</p>
                </div>
                <span class="monthly-plan-day-tag">EASY</span>
              </article>`;
                  }

                  const items = Array.isArray(day.items) ? day.items : [];
                  const sessionTitle = String(day.title || 'Full-body session').replace(/^Day\s+\d+\s*/i, '');
                  const prescription = items.length
                    ? `${items.length} exercises · ${items[0].sets} sets each`
                    : 'Exercise details unavailable';

                  return `
              <details class="monthly-plan-day monthly-plan-workout">
                <summary class="monthly-plan-day-summary" aria-label="View exercises for Day ${day.day}">
                  <span class="monthly-plan-day-icon" aria-hidden="true">↗</span>
                  <span class="monthly-plan-day-copy">
                    <span>DAY ${day.day} <i aria-hidden="true">·</i> STRENGTH</span>
                    <strong>${escapeHtml(sessionTitle)}</strong>
                    <p>${prescription}</p>
                  </span>
                  <span class="monthly-plan-day-tag">${items.length} MOVES</span>
                  <span class="monthly-plan-chevron" aria-hidden="true">⌄</span>
                </summary>
                <ul class="monthly-plan-exercise-list">
                  ${items.length
                    ? items.map((item) => {
                        const reps = item.reps === '30s' ? '30 sec' : `${escapeHtml(item.reps)} reps`;
                        return `<li><span>${escapeHtml(item.name)}</span><strong>${escapeHtml(item.sets)} sets × ${reps}</strong></li>`;
                      }).join('')
                    : '<li><span>Exercise details are not available for this session.</span></li>'}
                </ul>
              </details>`;
                }
              )
              .join('')}
          </div>
        </article>`;
          }
        )
        .join('')}
      </div>
    </div>
  `;

  $('btn-rebuild-plan')?.addEventListener('click', () => {
    generateMonthlyPlan();
    renderPlan();
    showToast('4-week plan rebuilt!');
  });
}

function getProgressDateKey(value) {
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  if (value === null || value === undefined || value === '') return null;

  const raw = String(value).trim();
  const datePrefix = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?=$|[T\s])/);
  if (datePrefix) {
    const [, yearText, monthText, dayText] = datePrefix;
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const parsedDate = new Date(year, month - 1, day);
    if (
      parsedDate.getFullYear() === year &&
      parsedDate.getMonth() === month - 1 &&
      parsedDate.getDate() === day
    ) {
      return `${yearText}-${monthText}-${dayText}`;
    }
    return null;
  }

  const parsed = new Date(raw);
  if (!Number.isFinite(parsed.getTime())) return null;
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDateFromProgressKey(key) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function getRecentWorkoutStreak(logs) {
  const workoutDays = new Set(
    logs.map((log) => getProgressDateKey(log.date ?? log.createdAt ?? log.created_at)).filter(Boolean)
  );
  if (workoutDays.size === 0) return 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = getProgressDateKey(today);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getProgressDateKey(yesterday);
  const latestKey = [...workoutDays].sort().pop();

  if (latestKey !== todayKey && latestKey !== yesterdayKey) return 0;

  let streak = 0;
  const cursor = getDateFromProgressKey(latestKey);
  while (workoutDays.has(getProgressDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function buildWorkoutActivityChart(days) {
  const width = 640;
  const height = 236;
  const left = 38;
  const right = 18;
  const top = 18;
  const baseline = 188;
  const plotHeight = baseline - top;
  const plotWidth = width - left - right;
  const maxCount = Math.max(1, ...days.map((day) => day.workouts));
  const axisMax = Math.max(3, Math.ceil(maxCount / 3) * 3);
  const slot = plotWidth / days.length;
  const barWidth = Math.min(42, slot * 0.52);
  const ticks = [axisMax, axisMax * (2 / 3), axisMax / 3, 0];
  const grid = ticks.map((tick) => {
    const y = baseline - (tick / axisMax) * plotHeight;
    return `<line class="progress-grid-line" x1="${left}" y1="${y}" x2="${width - right}" y2="${y}" />
      <text class="progress-axis-label" x="${left - 10}" y="${y + 4}" text-anchor="end">${tick}</text>`;
  }).join('');
  const bars = days.map((day, index) => {
    const x = left + slot * index + (slot - barWidth) / 2;
    const barHeight = day.workouts ? Math.max(4, (day.workouts / axisMax) * plotHeight) : 2;
    const y = baseline - barHeight;
    const fill = day.workouts ? '#4A9DAE' : '#D5CDB6';
    const dateLabel = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(day.date);
    return `<g>
      <title>${dateLabel}: ${day.workouts} ${day.workouts === 1 ? 'workout' : 'workouts'}</title>
      <rect class="progress-bar" style="--bar-delay:${index * 55}ms" x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" rx="7" fill="${fill}" />
      <text class="progress-axis-label" x="${x + barWidth / 2}" y="216" text-anchor="middle">${day.label}</text>
    </g>`;
  }).join('');
  const total = days.reduce((sum, day) => sum + day.workouts, 0);

  return `<figure class="progress-chart-figure" role="img" aria-label="Workout activity for the last seven days: ${total} saved sessions.">
    <svg class="progress-chart-svg" viewBox="0 0 ${width} ${height}" aria-hidden="true">
      <title>Workouts logged by day for the last seven days</title>${grid}${bars}
    </svg>
    <figcaption class="progress-chart-note">${total ? 'Counts include saved workouts only.' : 'Log a workout to start building your activity graph.'}</figcaption>
  </figure>`;
}

function buildFormScoreChart(scores) {
  const width = 640;
  const height = 236;
  const left = 38;
  const right = 18;
  const top = 18;
  const baseline = 188;
  const plotHeight = baseline - top;
  const plotWidth = width - left - right;
  const ticks = [100, 50, 0];
  const grid = ticks.map((tick) => {
    const y = top + ((100 - tick) / 100) * plotHeight;
    return `<line class="progress-grid-line" x1="${left}" y1="${y}" x2="${width - right}" y2="${y}" />
      <text class="progress-axis-label" x="${left - 10}" y="${y + 4}" text-anchor="end">${tick}</text>`;
  }).join('');
  const points = scores.slice(-8).map((session, index, list) => {
    const x = list.length === 1 ? left + plotWidth / 2 : left + (plotWidth * index) / (list.length - 1);
    const y = top + ((100 - session.score) / 100) * plotHeight;
    const dateLabel = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(getDateFromProgressKey(session.dateKey));
    return { x, y, session, dateLabel };
  });
  const path = points.length > 1
    ? `<path class="progress-score-line" pathLength="1000" d="${points.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ')}" />`
    : '';
  const markers = points.map((point) => `<g>
    <title>${point.session.score}% form score on ${point.dateLabel}</title>
    <circle class="progress-score-point" cx="${point.x}" cy="${point.y}" r="5" />
    <text class="progress-axis-label" x="${point.x}" y="216" text-anchor="middle">${point.dateLabel}</text>
  </g>`).join('');
  const empty = points.length === 0
    ? '<text class="progress-empty-label" x="330" y="106" text-anchor="middle">No form checks recorded yet</text>'
    : '';

  return `<figure class="progress-chart-figure" role="img" aria-label="${points.length ? `Form score trend from ${points.length} recent saved coaching checks.` : 'No form scores have been saved yet.'}">
    <svg class="progress-chart-svg" viewBox="0 0 ${width} ${height}" aria-hidden="true">
      <title>Recent saved coaching form scores</title>${grid}${path}${markers}${empty}
    </svg>
    <figcaption class="progress-chart-note">${points.length ? 'Scores are shown oldest to newest, up to the latest eight checks.' : 'Complete a camera or video form check to see your trend.'}</figcaption>
  </figure>`;
}

function getBodyMetricEntries() {
  const entries = Array.isArray(store.state.bodyMetrics) ? store.state.bodyMetrics : [];
  return entries.map((metric) => {
    if (!metric || typeof metric !== 'object') return null;
    const id = Number(metric.id);
    const weightKg = Number(metric.weight);
    const dateKey = getProgressDateKey(metric.recordedAt ?? metric.recorded_at ?? metric.date);
    if (!Number.isSafeInteger(id) || id < 1 || !Number.isFinite(weightKg) || weightKg <= 0 || !dateKey) return null;
    return { ...metric, id, weightKg, dateKey };
  }).filter(Boolean).sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.id - b.id);
}

function getWeightUnit() {
  return store.state.user.units === 'lb' ? 'lb' : 'kg';
}

function toDisplayWeight(weightKg, units) {
  return units === 'lb' ? weightKg * 2.20462 : weightKg;
}

function formatDisplayWeight(weightKg, units) {
  return `${toDisplayWeight(weightKg, units).toFixed(1)} ${units}`;
}

function buildWeightTrendChart(metrics, units) {
  const width = 640;
  const height = 236;
  const left = 58;
  const right = 18;
  const top = 20;
  const baseline = 188;
  const plotHeight = baseline - top;
  const plotWidth = width - left - right;
  const pointsToShow = metrics.slice(-8);
  if (!pointsToShow.length) {
    return `<figure class="progress-chart-figure" role="img" aria-label="No weight check-ins have been saved yet.">
      <svg class="progress-chart-svg" viewBox="0 0 ${width} ${height}" aria-hidden="true">
        <text class="progress-empty-label" x="${width / 2}" y="106" text-anchor="middle">No weigh-ins recorded yet</text>
      </svg>
      <figcaption class="progress-chart-note">Save a check-in to start your weight trend.</figcaption>
    </figure>`;
  }

  const values = pointsToShow.map((metric) => toDisplayWeight(metric.weightKg, units));
  const step = units === 'kg' ? 0.5 : 1;
  const domainMin = Math.floor((Math.min(...values) - step) / step) * step;
  const domainMax = Math.ceil((Math.max(...values) + step) / step) * step;
  const range = Math.max(step * 2, domainMax - domainMin);
  const ticks = [domainMax, domainMin + range / 2, domainMin];
  const grid = ticks.map((tick) => {
    const y = top + ((domainMax - tick) / range) * plotHeight;
    return `<line class="progress-grid-line" x1="${left}" y1="${y}" x2="${width - right}" y2="${y}" />
      <text class="progress-axis-label" x="${left - 10}" y="${y + 4}" text-anchor="end">${tick.toFixed(1)}</text>`;
  }).join('');
  const points = pointsToShow.map((metric, index) => {
    const x = pointsToShow.length === 1
      ? left + plotWidth / 2
      : left + (plotWidth * index) / (pointsToShow.length - 1);
    const value = values[index];
    const y = top + ((domainMax - value) / range) * plotHeight;
    const dateLabel = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
      .format(getDateFromProgressKey(metric.dateKey));
    return { x, y, value, metric, dateLabel };
  });
  const path = points.length > 1
    ? `<path class="progress-score-line" pathLength="1000" d="${points.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ')}" />`
    : '';
  const markers = points.map((point) => `<g>
    <title>${point.dateLabel}: ${point.value.toFixed(1)} ${units}</title>
    <circle class="progress-score-point" cx="${point.x}" cy="${point.y}" r="5" />
    <text class="progress-axis-label" x="${point.x}" y="216" text-anchor="middle">${point.dateLabel}</text>
  </g>`).join('');

  return `<figure class="progress-chart-figure" role="img" aria-label="Weight trend from ${points.length} recent saved check-ins, shown in ${units}.">
    <svg class="progress-chart-svg" viewBox="0 0 ${width} ${height}" aria-hidden="true">
      <title>Recent saved weight check-ins in ${units}</title>${grid}${path}${markers}
    </svg>
    <figcaption class="progress-chart-note">Shown oldest to newest, up to the latest eight check-ins. Vertical scale is in ${units}.</figcaption>
  </figure>`;
}

function renderWeightTracking() {
  const metrics = getBodyMetricEntries();
  const units = getWeightUnit();
  const latest = metrics[metrics.length - 1];
  const latestEl = $('progress-weight-latest');
  const changeEl = $('progress-weight-change');
  const guidanceEl = $('progress-weight-guidance');
  const chartEl = $('progress-weight-chart');
  const historyEl = $('progress-weight-history');
  const weightInput = $('progress-weight-value');
  const dateInput = $('progress-weight-date');

  if (latestEl) {
    latestEl.textContent = latest ? `Latest: ${formatDisplayWeight(latest.weightKg, units)}` : 'No weight logged';
  }
  if (changeEl) {
    if (metrics.length < 2) {
      changeEl.textContent = 'Record two check-ins to see your change.';
    } else {
      const change = toDisplayWeight(latest.weightKg - metrics[0].weightKg, units);
      changeEl.textContent = Math.abs(change) < 0.05
        ? 'No change since first check-in.'
        : `${change > 0 ? '+' : ''}${change.toFixed(1)} ${units} since first check-in.`;
    }
  }
  if (guidanceEl) {
    if (!latest) {
      guidanceEl.textContent = 'Log your starting weight, then check in again in about 10 days.';
    } else {
      const nextDate = getDateFromProgressKey(latest.dateKey);
      nextDate.setDate(nextDate.getDate() + 10);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const daysUntil = Math.ceil((nextDate.getTime() - today.getTime()) / 86400000);
      const nextLabel = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(nextDate);
      guidanceEl.textContent = daysUntil > 0
        ? `Next suggested check-in: ${nextLabel} (in ${daysUntil} days).`
        : `Your 10-day check-in is due; suggested date was ${nextLabel}.`;
    }
  }
  if (chartEl) chartEl.innerHTML = buildWeightTrendChart(metrics, units);

  if (historyEl) {
    historyEl.innerHTML = metrics.length
      ? metrics.slice().reverse().slice(0, 20).map((metric) => {
        const dateLabel = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
          .format(getDateFromProgressKey(metric.dateKey));
        return `<div class="progress-history-row flex flex-wrap justify-between items-center gap-3 p-3.5 rounded-xl bg-[#EAE4D4] border border-[#D5CDB6] text-sm">
          <div><p class="font-semibold text-[#091315]">${formatDisplayWeight(metric.weightKg, units)}</p><p class="text-xs text-[#4F5C5E]">${dateLabel}</p></div>
          <button type="button" class="px-3 py-1.5 rounded-lg border border-[#A9A18D] text-[#2B3A3D] text-xs font-semibold hover:bg-[#F6F2E8]" data-weight-edit="${metric.id}">Edit</button>
        </div>`;
      }).join('')
      : '<p class="text-sm text-[#4F5C5E] bg-[#EAE4D4] border border-[#D5CDB6] rounded-xl px-4 py-3">Your saved weigh-ins will appear here.</p>';
  }

  const unitLabel = $('progress-weight-unit-label');
  if (unitLabel) unitLabel.textContent = units;
  if (weightInput) {
    weightInput.min = units === 'lb' ? '66.1' : '30';
    weightInput.max = units === 'lb' ? '661.4' : '300';
  }
  if (dateInput && !dateInput.value) {
    dateInput.value = getProgressDateKey(new Date());
    dateInput.max = dateInput.value;
  }
}

function resetBodyMetricForm() {
  editingBodyMetricId = null;
  $('form-weight-checkin')?.reset();
  $('progress-weight-date').value = getProgressDateKey(new Date());
  $('progress-weight-date').max = getProgressDateKey(new Date());
  $('progress-weight-form-title').textContent = 'Add a weigh-in';
  $('progress-weight-submit').textContent = 'Save weigh-in';
  $('progress-weight-cancel')?.classList.add('hidden');
  $('progress-weight-feedback').textContent = '';
}

function beginBodyMetricEdit(id) {
  const metric = getBodyMetricEntries().find((entry) => entry.id === Number(id));
  if (!metric) {
    showToast('That weigh-in is no longer available.');
    return;
  }
  const units = getWeightUnit();
  editingBodyMetricId = metric.id;
  $('progress-weight-value').value = toDisplayWeight(metric.weightKg, units).toFixed(1);
  $('progress-weight-date').value = metric.dateKey;
  $('progress-weight-form-title').textContent = 'Edit weigh-in';
  $('progress-weight-submit').textContent = 'Update check-in';
  $('progress-weight-cancel').classList.remove('hidden');
  $('progress-weight-feedback').textContent = `Editing the ${metric.dateKey} check-in.`;
  $('progress-weight-value').focus();
}

function bindWeightTracking() {
  const form = $('form-weight-checkin');
  const history = $('progress-weight-history');
  const weightInput = $('progress-weight-value');
  const dateInput = $('progress-weight-date');
  const submitButton = $('progress-weight-submit');
  const feedback = $('progress-weight-feedback');

  history?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-weight-edit]');
    if (button) beginBodyMetricEdit(button.dataset.weightEdit);
  });
  $('progress-weight-cancel')?.addEventListener('click', resetBodyMetricForm);
  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const units = getWeightUnit();
    const enteredWeight = Number(weightInput.value);
    const weightKg = units === 'lb' ? enteredWeight / 2.20462 : enteredWeight;
    const recordedAt = dateInput.value;
    if (!Number.isFinite(weightKg) || weightKg < 30 || weightKg > 300 || getProgressDateKey(recordedAt) !== recordedAt) {
      feedback.textContent = `Enter a weight between ${units === 'lb' ? '66.1 and 661.4 lb' : '30 and 300 kg'} and a valid check-in date.`;
      return;
    }

    const isEditing = editingBodyMetricId !== null;
    const path = isEditing ? `/me/body-metrics/${editingBodyMetricId}` : '/me/body-metrics';
    let metric;
    if (store.state.token) {
      submitButton.disabled = true;
      const result = await store.api(path, {
        method: isEditing ? 'PUT' : 'POST',
        body: JSON.stringify({ weight: Number(weightKg.toFixed(2)), recordedAt })
      });
      submitButton.disabled = false;
      if (!result?.metric) {
        feedback.textContent = 'The check-in could not be saved to your account. Please try again.';
        showToast('Weight check-in was not synced. Please try again.');
        return;
      }
      metric = {
        ...result.metric,
        id: Number(result.metric.id),
        weight: Number(result.metric.weight),
        recordedAt: result.metric.recordedAt || recordedAt
      };
    } else {
      metric = {
        id: isEditing ? editingBodyMetricId : Date.now(),
        weight: Number(weightKg.toFixed(2)),
        recordedAt
      };
    }

    const entries = Array.isArray(store.state.bodyMetrics) ? store.state.bodyMetrics : [];
    store.state.bodyMetrics = isEditing
      ? entries.map((entry) => Number(entry.id) === editingBodyMetricId ? metric : entry)
      : [...entries, metric];
    const latest = getBodyMetricEntries().at(-1);
    if (latest) store.state.profile.weightKg = latest.weightKg;
    store.syncToFitWithAI?.();
    store.save();
    resetBodyMetricForm();
    renderProgress();
    showToast(store.state.token
      ? `Weight check-in ${isEditing ? 'updated' : 'saved'} and synced.`
      : `Weight check-in ${isEditing ? 'updated' : 'saved'} on this device.`);
  });
}

function renderProgress() {
  const logs = Array.isArray(store.state.workoutLogs)
    ? store.state.workoutLogs.filter((log) => log && typeof log === 'object' && !Array.isArray(log))
    : [];
  const live = Array.isArray(store.state.liveSessions)
    ? store.state.liveSessions.filter((session) => session && typeof session === 'object' && !Array.isArray(session))
    : [];

  if ($('stat-workouts')) $('stat-workouts').textContent = String(logs.length);
  const streak = getRecentWorkoutStreak(logs);
  if ($('stat-streak')) $('stat-streak').textContent = `${streak} ${streak === 1 ? 'day' : 'days'}`;

  const validScores = live.map((session) => {
    if (session.score === null || session.score === undefined || session.score === '') return null;
    const score = Number(session.score);
    if (!Number.isFinite(score) || score < 0 || score > 100) return null;
    return { score, dateKey: getProgressDateKey(session.date ?? session.createdAt ?? session.created_at) };
  }).filter(Boolean);
  const avgForm = validScores.length
    ? `${Math.round(validScores.reduce((sum, session) => sum + session.score, 0) / validScores.length)}%`
    : '—';
  if ($('stat-form-score')) $('stat-form-score').textContent = avgForm;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const activityDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(date.getDate() - (6 - index));
    return {
      date,
      key: getProgressDateKey(date),
      label: new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(date),
      workouts: 0
    };
  });
  const activityByDate = new Map(activityDays.map((day) => [day.key, day]));
  logs.forEach((log) => {
    const key = getProgressDateKey(log.date ?? log.createdAt ?? log.created_at);
    const day = activityByDate.get(key);
    if (day) day.workouts += 1;
  });

  const workoutChart = $('progress-workout-chart');
  if (workoutChart) workoutChart.innerHTML = buildWorkoutActivityChart(activityDays);
  const weekTotal = activityDays.reduce((sum, day) => sum + day.workouts, 0);
  if ($('progress-week-total')) $('progress-week-total').textContent = `${weekTotal} ${weekTotal === 1 ? 'workout' : 'workouts'} this week`;

  const formChart = $('progress-form-chart');
  if (formChart) {
    const datedScores = validScores
      .filter((session) => session.dateKey)
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    formChart.innerHTML = buildFormScoreChart(datedScores);
  }

  renderWeightTracking();

  const historyEl = $('progress-history');
  if (!historyEl) return;
  historyEl.innerHTML = logs.length === 0
    ? '<p class="text-sm text-[#4F5C5E] bg-[#EAE4D4] border border-[#D5CDB6] rounded-xl px-4 py-3">Complete a workout on the Today tab to see your history here.</p>'
    : logs.map((log) => {
      const date = getProgressDateKey(log.date ?? log.createdAt ?? log.created_at) || 'Date not recorded';
      const setCount = Array.isArray(log.sets) ? log.sets.length : 0;
      const duration = Number(log.durationMin ?? log.duration_min);
      const durationLabel = Number.isFinite(duration) && duration > 0 ? `${duration} min` : '—';
      return `<div class="progress-history-row flex flex-wrap justify-between items-center gap-3 p-3.5 rounded-xl bg-[#EAE4D4] border border-[#D5CDB6] text-sm">
        <div>
          <p class="font-semibold text-[#091315]">${escapeHtml(log.title || 'Workout session')}</p>
          <p class="text-xs text-[#4F5C5E]">${escapeHtml(date)} • ${setCount} sets logged</p>
        </div>
        <span class="text-[#2A6B7A] font-semibold">${durationLabel}</span>
      </div>`;
    }).join('');
}

// ============================================================================
// PRESCRIPTION ANALYZER & LIBRARY MATCHER
// ============================================================================
const EXERCISE_KEYWORDS = {
  squat: ['squat', 'squats', 'bodyweight squat', 'chair squat'],
  pushup: ['pushup', 'push-up', 'push up', 'pushups', 'knee pushup'],
  plank: ['plank', 'forearm plank', 'core hold', 'abdominal plank'],
  glute_bridge: ['glute bridge', 'bridge', 'hip bridge', 'bridging'],
  dumbbell_row: ['dumbbell row', 'one arm row', 'single arm row', 'bent over row'],
  goblet_squat: ['goblet squat', 'weighted squat'],
  barbell_bench: ['bench press', 'barbell bench', 'chest press'],
  wall_sit: ['wall sit', 'wall squat', 'isometric squat', 'static wall'],
  wall_pushup: ['wall pushup', 'wall push-up', 'incline pushup', 'incline push-up'],
  dumbbell_floor_press: ['floor press', 'dumbbell press'],
  bird_dog: ['bird dog', 'bird-dog', 'quadruped', 'opposite arm leg'],
  band_row: ['band row', 'resistance band row', 'seated row', 'row']
};

const CONDITION_KEYWORDS = {
  knee: ['knee', 'patella', 'meniscus', 'acl', 'mcl'],
  lower_back: ['lower back', 'lumbar', 'sciatica', 'spine', 'disc', 'back pain', 'back stiffness'],
  shoulder: ['shoulder', 'rotator cuff', 'deltoid', 'impingement'],
  wrist: ['wrist', 'carpal', 'hand strain']
};

function analyzePrescriptionLocally(text) {
  const lower = (text || '').toLowerCase();
  const detectedLimitations = Object.entries(CONDITION_KEYWORDS)
    .filter(([, terms]) => terms.some((t) => lower.includes(t)))
    .map(([part]) => part);

  const prescribedExercises = EXERCISES.filter((ex) => {
    const aliases = EXERCISE_KEYWORDS[ex.slug] || [ex.name.toLowerCase()];
    return aliases.some((alias) => lower.includes(alias));
  });

  const prescribedIds = new Set(prescribedExercises.map((e) => e.id));
  const suggestedExercises = EXERCISES.filter((ex) => {
    if (prescribedIds.has(ex.id)) return false;
    const loadsFlaggedPart = ex.bodyPartsLoaded.some((p) => detectedLimitations.includes(p));
    return !loadsFlaggedPart && ex.difficulty === 'beginner' && ex.equipment !== 'full_gym';
  }).slice(0, 4);

  return {
    detectedLimitations,
    prescribedExercises,
    suggestedExercises,
    summaryNote:
      prescribedExercises.length > 0
        ? `Matched ${prescribedExercises.length} doctor-recommended exercise(s) with step-by-step instructions and video demos.${detectedLimitations.length ? ` Detected precautions: ${detectedLimitations.join(', ')}.` : ' No specific precaution was recognized in the provided text.'}`
        : `Suggested ${suggestedExercises.length} safe, low-impact library exercises based on your prescription text.${detectedLimitations.length ? ` Detected precautions: ${detectedLimitations.join(', ')}.` : ' No specific precaution was recognized in the provided text.'}`
  };
}

const PRESCRIPTION_PDFJS_VERSION = '6.5.438';
let prescriptionPdfJsPromise;

async function extractPrescriptionPdfText(file) {
  const cdnBase = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PRESCRIPTION_PDFJS_VERSION}/build`;
  if (!prescriptionPdfJsPromise) {
    prescriptionPdfJsPromise = import(`${cdnBase}/pdf.min.mjs`)
      .then((pdfjs) => {
        pdfjs.GlobalWorkerOptions.workerSrc = `${cdnBase}/pdf.worker.min.mjs`;
        return pdfjs;
      })
      .catch((error) => {
        prescriptionPdfJsPromise = null;
        throw error;
      });
  }

  const pdfjs = await prescriptionPdfJsPromise;
  const loadingTask = pdfjs.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
    useSystemFonts: true
  });
  const pdf = await loadingTask.promise;

  try {
    const pages = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const { items } = await page.getTextContent();
      let pageText = '';
      items.forEach((item) => {
        if (typeof item.str !== 'string') return;
        pageText += `${item.str}${item.hasEOL ? '\n' : ' '}`;
      });
      pages.push(pageText.trim());
    }
    return pages.join('\n').trim();
  } finally {
    await loadingTask.destroy();
  }
}

function isPrescriptionPdf(file) {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
}

function isPrescriptionTextFile(file) {
  return file.type === 'text/plain' || /\.txt$/i.test(file.name);
}

async function readPrescriptionUploadText(file) {
  if (isPrescriptionPdf(file)) return extractPrescriptionPdfText(file);
  if (isPrescriptionTextFile(file)) return (await file.text()).trim();
  return '';
}

function bindPrescriptionPage() {
  const fileTextPromises = new WeakMap();
  const getFileText = (file) => {
    if (!fileTextPromises.has(file)) {
      fileTextPromises.set(file, readPrescriptionUploadText(file));
    }
    return fileTextPromises.get(file);
  };
  const hidePreviousResults = () => $('rx-results-container')?.classList.add('hidden');
  const fileStatus = $('rx-file-status');
  const defaultFileStatus = 'PDF text extraction runs in your browser. Scanned PDFs and images need notes pasted.';

  document.querySelectorAll('[data-rx-sample]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if ($('rx-text-input')) $('rx-text-input').value = btn.dataset.rxSample;
      if ($('rx-consent-check')) $('rx-consent-check').checked = true;
      hidePreviousResults();
    });
  });

  $('rx-text-input')?.addEventListener('input', hidePreviousResults);

  $('rx-file-input')?.addEventListener('change', async () => {
    const file = $('rx-file-input').files?.[0];
    hidePreviousResults();
    if (file && file.type.startsWith('image/') && $('rx-image-preview')) {
      $('rx-image-preview').src = URL.createObjectURL(file);
      $('rx-image-preview-wrap')?.classList.remove('hidden');
    } else {
      $('rx-image-preview-wrap')?.classList.add('hidden');
    }

    if (!file) {
      if (fileStatus) fileStatus.textContent = defaultFileStatus;
      return;
    }

    const isPdf = isPrescriptionPdf(file);
    const isText = isPrescriptionTextFile(file);
    if (!isPdf && !isText) {
      if (fileStatus) {
        fileStatus.textContent = file.type.startsWith('image/')
          ? 'Image text is not extracted yet. Paste the prescription text into the notes field.'
          : 'Choose a TXT or PDF file, or paste the prescription text into the notes field.';
      }
      return;
    }

    if (fileStatus) fileStatus.textContent = isPdf ? 'Extracting selectable PDF text in your browser…' : 'Reading TXT file…';
    try {
      const text = await getFileText(file);
      if (file !== $('rx-file-input')?.files?.[0]) return;
      if (text) {
        const notesInput = $('rx-text-input');
        if (notesInput) {
          if (isText) {
            notesInput.value = text;
          } else {
            const existingNotes = notesInput.value.trim();
            notesInput.value = existingNotes && !existingNotes.includes(text)
              ? `${existingNotes}\n\n${text}`
              : existingNotes || text;
          }
        }
        if (fileStatus) fileStatus.textContent = isPdf
          ? 'PDF text extracted. Review or edit it before analysis.'
          : 'TXT text loaded. Review or edit it before analysis.';
      } else if (fileStatus) {
        fileStatus.textContent = isPdf
          ? 'No selectable text found. This may be a scanned PDF; paste its text into the notes field.'
          : 'The TXT file is empty. Add prescription text to the notes field.';
      }
    } catch (error) {
      if (file !== $('rx-file-input')?.files?.[0]) return;
      fileTextPromises.delete(file);
      console.error('Unable to read the prescription file:', error);
      if (fileStatus) fileStatus.textContent = isPdf
        ? 'Unable to read this PDF. Check that it opens correctly, or paste its text into the notes field.'
        : 'Unable to read this TXT file. Paste its text into the notes field.';
    }
  });

  $('btn-rx-clear')?.addEventListener('click', () => {
    if ($('rx-file-input')) $('rx-file-input').value = '';
    if ($('rx-text-input')) $('rx-text-input').value = '';
    $('rx-image-preview-wrap')?.classList.add('hidden');
    $('rx-results-container')?.classList.add('hidden');
    if (fileStatus) fileStatus.textContent = defaultFileStatus;
  });

  $('form-prescription-analyze')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!$('rx-consent-check')?.checked) return alert('Please check explicit consent first.');
    const file = $('rx-file-input')?.files?.[0];
    const notesText = ($('rx-text-input')?.value || '').trim();
    let prescriptionText = notesText;
    hidePreviousResults();
    if (file && (isPrescriptionTextFile(file) || isPrescriptionPdf(file))) {
      try {
        const fileText = (await getFileText(file)).trim();
        if (!prescriptionText.includes(fileText)) {
          prescriptionText = [prescriptionText, fileText].filter(Boolean).join('\n').trim();
        }
      } catch (error) {
        console.error('Unable to read the prescription file:', error);
        if (fileStatus) fileStatus.textContent = isPrescriptionPdf(file)
          ? 'Unable to read this PDF. Check that it opens correctly, or paste its text into the notes field.'
          : 'Unable to read this TXT file. Paste its text into the notes field.';
        return alert('We could not read this file. Paste the prescription text into the notes field, then try again.');
      }
    }
    if (!file && !prescriptionText) return alert('Please upload a prescription file or enter prescription notes.');
    if (file && !prescriptionText) {
      return alert(isPrescriptionTextFile(file)
        ? 'The TXT file is empty. Add prescription text to the notes field.'
        : isPrescriptionPdf(file)
          ? 'No selectable text could be read from this PDF. It may be scanned; paste its text into the notes field for tailored guidance.'
          : 'Text cannot be extracted from this image yet. Paste the prescription text into the notes field for tailored guidance.');
    }

    const submitBtn = $('btn-rx-submit');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Analyzing...';
    }

    try {
      let analysis = analyzePrescriptionLocally(prescriptionText);
      let serverId = null;

      if (store.state.token) {
        const formData = new FormData();
        formData.append('notes', prescriptionText);
        formData.append('consent', 'true');
        if (file) formData.append('prescriptionFile', file);

        try {
          const res = await fetch('http://localhost:4000/api/prescriptions/analyze', {
            method: 'POST',
            headers: { Authorization: `Bearer ${store.state.token}` },
            body: formData
          });
          if (!res.ok) {
            const errorData = await res.json();
            alert(errorData.error || 'Unable to analyze this prescription.');
            return;
          }
          if (res.ok) {
            const serverData = await res.json();
            if (serverData.analysis) analysis = serverData.analysis;
            serverId = serverData.prescriptionId || null;
          }
        } catch {
          // Keep offline analysis if server unreachable
        }
      }

      const record = {
        id: Date.now(),
        serverId,
        date: new Date().toISOString().slice(0, 10),
        notes: prescriptionText,
        ...analysis
      };

      store.state.prescriptionHistory.unshift(record);
      store.save();
      renderPrescriptionResults(record);
      renderPrescriptionHistory();
      showToast('Prescription analyzed!');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Analyze Prescription & Match Exercises';
      }
    }
  });
}

function renderExercisePrescriptionCard(ex, badgeText, badgeClass) {
  const youtubeUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(ex.youtubeId)}`;
  const cardVidId = `rx-vid-${ex.id}-${badgeText.replace(/\s+/g, '')}`;
  return `
    <div class="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between space-y-3">
      <div>
        <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span class="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full ${badgeClass}">${badgeText}</span>
          <span class="text-xs text-slate-400 capitalize">${escapeHtml((ex.equipment || 'none').replace('_', ' '))}</span>
        </div>
        <h4 class="text-lg font-bold text-white">${escapeHtml(ex.name)}</h4>
        <p class="text-xs text-slate-400 mb-3">Muscles: ${escapeHtml((ex.muscles || []).join(', '))}</p>
        ${renderVideoPreviewCard(cardVidId, ex.youtubeId, ex.name, false)}
        <a href="${youtubeUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 underline mb-3">
          ▶ Watch Video Tutorial on YouTube ↗
        </a>
        <div class="p-3 rounded-xl bg-slate-800/70 border border-slate-700/70 space-y-1.5">
          <p class="text-xs font-bold text-emerald-300">Written Instructions:</p>
          <ol class="text-xs text-slate-200 list-decimal pl-4 space-y-1">
            ${(ex.steps || []).map((step) => `<li>${escapeHtml(step)}</li>`).join('')}
          </ol>
        </div>
      </div>
      <button type="button" onclick="addPrescribedExerciseToToday(${ex.id})" class="w-full min-h-[42px] rounded-xl bg-slate-800 hover:bg-emerald-600 text-white font-semibold text-xs border border-slate-700 transition">
        + Add "${escapeHtml(ex.name)}" to Today's Plan
      </button>
    </div>
  `;
}

function renderPrescriptionResults(record) {
  const container = $('rx-results-container');
  if (!container) return;
  container.classList.remove('hidden');

  const prescribedSection = record.prescribedExercises?.length
    ? `<div><h3 class="text-lg font-bold text-emerald-400 mb-3">Doctor-Recommended Exercises (${record.prescribedExercises.length})</h3><div class="grid md:grid-cols-2 gap-4">${record.prescribedExercises.map((ex) => renderExercisePrescriptionCard(ex, 'Doctor Prescribed', 'bg-emerald-950 text-emerald-300 border border-emerald-500/40')).join('')}</div></div>`
    : '';

  const suggestedSection = record.suggestedExercises?.length
    ? `<div><h3 class="text-lg font-bold text-sky-400 mb-3">Suggested Safe Library Exercises (${record.suggestedExercises.length})</h3><div class="grid md:grid-cols-2 gap-4">${record.suggestedExercises.map((ex) => renderExercisePrescriptionCard(ex, 'Safe Suggestion', 'bg-sky-950 text-sky-300 border border-sky-500/40')).join('')}</div></div>`
    : '';

  container.innerHTML = `
    <div class="p-5 rounded-2xl bg-slate-900 border border-emerald-600/50">
      <h3 class="text-lg font-bold text-white">Analysis Summary</h3>
      <p class="text-sm text-slate-300 mt-1">${escapeHtml(record.summaryNote)}</p>
    </div>
    ${prescribedSection}
    ${suggestedSection}
  `;
}

function renderPrescriptionHistory() {
  const listEl = $('rx-history-list');
  if (!listEl) return;
  const items = store.state.prescriptionHistory || [];
  if (!items.length) {
    listEl.innerHTML = '<p class="text-xs text-slate-400">No prescriptions analyzed yet.</p>';
    return;
  }
  listEl.innerHTML = items
    .map(
      (item, idx) => `
      <div class="p-3.5 rounded-xl bg-slate-800/70 border border-slate-700 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p class="font-semibold text-white text-xs sm:text-sm">${escapeHtml(item.notes.slice(0, 90))}</p>
          <p class="text-[11px] text-slate-400 mt-0.5">${escapeHtml(item.date)}</p>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" onclick="viewSavedPrescription(${idx})" class="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs text-emerald-300 font-semibold">View Details</button>
          <button type="button" onclick="deleteSavedPrescription(${idx})" class="px-3 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-xs text-rose-300 font-semibold" aria-label="Delete saved prescription ${idx + 1}">Delete</button>
        </div>
      </div>`
    )
    .join('');
}

window.deleteSavedPrescription = async (index) => {
  const record = store.state.prescriptionHistory[index];
  if (!record) return;
  if (record.serverId && !store.state.token) {
    showToast('Sign in to delete this prescription from your account.');
    return;
  }
  const confirmation = record.serverId
    ? 'Delete this saved prescription and its uploaded file from your account? This cannot be undone.'
    : 'Remove this older saved prescription from this device? It is not linked to a server record.';
  if (!window.confirm(confirmation)) return;

  if (record.serverId) {
    try {
      const response = await fetch(`http://localhost:4000/api/prescriptions/${encodeURIComponent(record.serverId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${store.state.token}` }
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to delete prescription.');
    } catch (error) {
      showToast(error.message || 'Unable to delete prescription.');
      return;
    }
  }

  store.state.prescriptionHistory.splice(index, 1);
  store.save();
  $('rx-results-container')?.classList.add('hidden');
  renderPrescriptionHistory();
  showToast('Saved prescription deleted.');
};

window.viewSavedPrescription = (index) => {
  const rec = store.state.prescriptionHistory[index];
  if (rec) renderPrescriptionResults(rec);
};

window.addPrescribedExerciseToToday = (exerciseId) => {
  const ex = EXERCISES.find((e) => e.id === exerciseId);
  if (!ex) return;
  if (!store.state.monthlyPlan) generateMonthlyPlan();
  const today = getTodaysPlanDay();
  if (today.isRest) {
    today.isRest = false;
    today.title = 'Doctor-Guided Recovery Session';
    today.items = [];
  }
  if (!today.items.some((i) => i.exerciseId === ex.id)) {
    today.items.push({ exerciseId: ex.id, name: ex.name, sets: 2, reps: ex.slug === 'plank' ? '30s' : 10 });
  }
  store.save();
  switchTab('today');
  showToast(`Added "${ex.name}" to Today's workout!`);
};

// ============================================================================
// ATHLETE & SAFETY PROFILE PAGE
// ============================================================================
function bindProfilePage() {
  $('btn-prof-wizard')?.addEventListener('click', () => openWelcomeOverlay(1));
  $('btn-retake-screening')?.addEventListener('click', () => openWelcomeOverlay(4));

  $('prof-photo')?.addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Choose an image file for your profile photo.');
      event.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('Choose an image smaller than 10 MB.');
      event.target.value = '';
      return;
    }

    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      store.state.profile.avatarPhoto = canvas.toDataURL('image/jpeg', 0.82);
      renderProfile();
      showToast('Photo added. Save preferences to keep it on your profile.');
    } catch {
      showToast('This image could not be opened. Try another photo.');
    }
    event.target.value = '';
  });

  $('btn-prof-photo-remove')?.addEventListener('click', () => {
    store.state.profile.avatarPhoto = null;
    renderProfile();
    showToast('Photo removed. Save preferences to apply the change.');
  });

  $('btn-prof-auth-action')?.addEventListener('click', () => {
    if (store.state.authProvider !== 'guest') {
      store.logout();
      renderAll();
      showToast('Signed out. Switched to local offline mode.');
    } else {
      openModal('modal-auth');
    }
  });

  document.querySelectorAll('.prof-training-day').forEach((checkbox) => {
    checkbox.addEventListener('change', () => {
      const selectedCount = document.querySelectorAll('.prof-training-day:checked').length;
      const summary = $('prof-training-days-count');
      if (summary) summary.textContent = `${selectedCount} selected · choose 2–5 days`;
    });
  });

  $('form-profile-prefs')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const trainingDays = Array.from(document.querySelectorAll('.prof-training-day:checked'))
      .map((checkbox) => Number(checkbox.value))
      .sort((a, b) => a - b);
    if (trainingDays.length < 2 || trainingDays.length > 5) {
      showToast('Choose between 2 and 5 workout days.');
      return;
    }

    if ($('prof-name')) store.state.user.displayName = $('prof-name').value.trim() || 'Athlete';
    if ($('prof-goal')) store.state.profile.goal = $('prof-goal').value;
    if ($('prof-exp')) store.state.profile.experience = $('prof-exp').value;
    if ($('prof-equip')) store.state.profile.equipment = $('prof-equip').value;
    store.state.profile.trainingDays = trainingDays;
    store.state.profile.daysPerWeek = trainingDays.length;
    if ($('prof-mins')) store.state.profile.minutesPerSession = Number($('prof-mins').value || 25);
    if ($('prof-units')) store.state.user.units = $('prof-units').value;
    if ($('prof-lang')) store.state.user.language = $('prof-lang').value;
    if ($('prof-timezone')) store.state.user.timeZone = $('prof-timezone').value.trim() || 'UTC';
    if ($('prof-height')) store.state.profile.heightCm = Number($('prof-height').value || 178);
    if ($('prof-weight')) store.state.profile.weightKg = Number($('prof-weight').value || 70);

    store.state.profile.onboarded = true;
    store.save();
    store.syncToFitWithAI?.();
    await store.api('/me/profile', {
      method: 'PUT',
      body: JSON.stringify({
        ...store.state.profile,
        avatarPhoto: store.state.profile.avatarPhoto || null,
        displayName: store.state.user.displayName,
        units: store.state.user.units,
        locale: store.state.user.language,
        timeZone: store.state.user.timeZone
      })
    });
    generateMonthlyPlan();
    renderAll();
    showToast(store.state.token && !profileSync
      ? 'Profile saved on this device, but account sync failed. Try again when the server is available.'
      : 'Athlete profile saved.');
  });

  document.querySelectorAll('.prof-lim-check').forEach((chk) => {
    chk.addEventListener('change', async () => {
      const selected = Array.from(document.querySelectorAll('.prof-lim-check:checked')).map((c) => c.value);
      store.state.limitations = selected;
      store.save();
      await store.api('/me/limitations', { method: 'PUT', body: JSON.stringify({ limitations: selected }) });
      generateMonthlyPlan();
      renderAll();
      showToast('Joint guardrails updated!');
    });
  });

  $('form-profile-reminders')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    store.state.reminders = {
      enabled: Boolean($('rem-enabled')?.checked),
      time: $('rem-time')?.value || '18:00',
      quietStart: $('rem-quiet-start')?.value || '22:00',
      quietEnd: $('rem-quiet-end')?.value || '07:00'
    };
    store.save();
    await store.api('/me/reminders', { method: 'PUT', body: JSON.stringify(store.state.reminders) });
    showToast('Reminder schedule saved!');
  });

  $('consent-camera')?.addEventListener('change', async (e) => {
    store.state.consents.cameraOnDevice = e.target.checked;
    store.save();
    await store.api('/me/consents', { method: 'POST', body: JSON.stringify({ consentType: 'camera', granted: e.target.checked }) });
    showToast(e.target.checked ? 'Camera consent granted.' : 'Camera consent withdrawn.');
  });

  $('consent-health')?.addEventListener('change', async (e) => {
    store.state.consents.healthData = e.target.checked;
    store.save();
    await store.api('/me/consents', { method: 'POST', body: JSON.stringify({ consentType: 'health', granted: e.target.checked }) });
    showToast(e.target.checked ? 'Health data consent granted.' : 'Health data consent withdrawn.');
  });
}

function renderProfile() {
  const name = store.state.user.displayName || 'Athlete';
  const isSynced = store.state.authProvider === 'server';
  const hasLocalAccount = store.state.authProvider === 'local';

  const avatar = $('prof-hero-avatar');
  if (avatar) {
    avatar.replaceChildren();
    if (store.state.profile.avatarPhoto) {
      const image = document.createElement('img');
      image.src = store.state.profile.avatarPhoto;
      image.alt = `${name}'s profile photo`;
      avatar.append(image);
    } else {
      avatar.textContent = name.charAt(0).toUpperCase();
    }
  }
  $('btn-prof-photo-remove')?.classList.toggle('hidden', !store.state.profile.avatarPhoto);
  if ($('prof-hero-name')) $('prof-hero-name').textContent = name;
  if ($('prof-hero-meta')) {
    $('prof-hero-meta').textContent = `${store.state.user.email} • Units: ${(store.state.user.units || 'kg').toUpperCase()} • Time Zone: ${store.state.user.timeZone || 'UTC'}`;
  }
  if ($('prof-hero-status')) {
    $('prof-hero-status').textContent = isSynced ? 'Synced with MySQL' : hasLocalAccount ? 'Local Account' : 'Guest Mode';
  }
  if ($('btn-prof-auth-action')) {
    $('btn-prof-auth-action').textContent = isSynced || hasLocalAccount ? 'Sign Out' : 'Connect Account';
  }

  if ($('prof-name')) $('prof-name').value = name;
  if ($('prof-goal')) $('prof-goal').value = store.state.profile.goal || 'build_strength';
  if ($('prof-exp')) $('prof-exp').value = store.state.profile.experience || 'new';
  if ($('prof-equip')) $('prof-equip').value = store.state.profile.equipment || 'none';
  const trainingDays = getTrainingDays();
  document.querySelectorAll('.prof-training-day').forEach((checkbox) => {
    checkbox.checked = trainingDays.includes(Number(checkbox.value));
  });
  const trainingDayCount = $('prof-training-days-count');
  if (trainingDayCount) trainingDayCount.textContent = `${trainingDays.length} selected · choose 2–5 days`;
  if ($('prof-mins')) $('prof-mins').value = String(store.state.profile.minutesPerSession || 25);
  if ($('prof-units')) $('prof-units').value = store.state.user.units || 'kg';
  if ($('prof-lang')) $('prof-lang').value = store.state.user.language || 'en';
  if ($('prof-timezone')) $('prof-timezone').value = store.state.user.timeZone || 'UTC';
  if ($('prof-height')) $('prof-height').value = store.state.profile.heightCm || 178;
  if ($('prof-weight')) $('prof-weight').value = store.state.profile.weightKg || 70;

  const screenBanner = $('prof-screening-banner');
  if (screenBanner) {
    if (!store.state.screening.completed) {
      screenBanner.dataset.screeningState = 'pending';
      screenBanner.innerHTML = '<strong>Screening Pending:</strong> Complete the PAR-Q+ check so we can tailor safe movement limits.';
    } else if (store.state.screening.riskFlagged) {
      screenBanner.dataset.screeningState = 'caution';
      screenBanner.innerHTML = '<strong>Doctor Check Advised:</strong> Gentle movement mode active.';
    } else {
      screenBanner.dataset.screeningState = 'cleared';
      screenBanner.innerHTML = '<strong>Screening Cleared:</strong> Standard training intensity active.';
    }
  }

  document.querySelectorAll('.prof-lim-check').forEach((chk) => {
    chk.checked = store.state.limitations.includes(chk.value);
  });

  if ($('rem-enabled')) $('rem-enabled').checked = Boolean(store.state.reminders?.enabled);
  if ($('rem-time')) $('rem-time').value = store.state.reminders?.time || '18:00';
  if ($('rem-quiet-start')) $('rem-quiet-start').value = store.state.reminders?.quietStart || '22:00';
  if ($('rem-quiet-end')) $('rem-quiet-end').value = store.state.reminders?.quietEnd || '07:00';

  if ($('consent-camera')) $('consent-camera').checked = Boolean(store.state.consents?.cameraOnDevice);
  if ($('consent-health')) $('consent-health').checked = Boolean(store.state.consents?.healthData);
}

// ============================================================================
// MASTER RENDER & MODALS
// ============================================================================
function renderAll() {
  const name = store.state.user.displayName || 'Athlete';
  const initial = name.charAt(0).toUpperCase();
  const isSynced = store.state.authProvider === 'server';
  const isLocalAccount = store.state.authProvider === 'local';
  $('btn-header-auth')?.classList.toggle('hidden', store.state.isAuthenticated);

  if ($('header-user-name')) $('header-user-name').textContent = name;
  const headerAvatar = $('header-user-avatar');
  if (headerAvatar) {
    headerAvatar.replaceChildren();
    if (store.state.profile.avatarPhoto) {
      const image = document.createElement('img');
      image.src = store.state.profile.avatarPhoto;
      image.alt = `${name}'s profile photo`;
      headerAvatar.append(image);
    } else {
      headerAvatar.textContent = initial;
    }
  }
  if ($('header-sync-badge')) {
    $('header-sync-badge').textContent = isSynced ? 'Synced' : isLocalAccount ? 'Local' : 'Guest';
  }
  renderGymPortalLink();

  renderToday();
  renderFitWithAI();
  renderLibrary();
  renderPlan();
  renderProgress();
  renderPrescriptionHistory();
  renderProfile();
}

function renderGymPortalLink() {
  const authButton = $('btn-header-auth');
  const headerActions = authButton?.parentElement;
  if (!headerActions) return;
  let link = $('btn-gym-portal');
  const isStaff = ['admin', 'trainer'].includes(store.state.user?.role);
  if (!isStaff) {
    link?.remove();
    return;
  }
  if (!link) {
    link = document.createElement('a');
    link.id = 'btn-gym-portal';
    link.href = store.state.user?.role === 'trainer' ? './trainer.html' : './admin.html';
    link.textContent = 'Gym Portal';
    link.className = 'font-display uppercase tracking-wider min-h-[38px] px-3.5 py-2 rounded-xl border border-[#B7D8DF] bg-[#E4EFF1] text-[#2A6B7A] font-bold text-xs inline-flex items-center';
    headerActions.insertBefore(link, authButton);
  }
}

function bindModalCloseButtons() {
  document.querySelectorAll('[data-close-modal]').forEach((button) => {
    button.addEventListener('click', () => $(button.dataset.closeModal)?.classList.add('hidden'));
  });
}
