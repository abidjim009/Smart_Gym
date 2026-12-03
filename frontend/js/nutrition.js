import { store } from './store.js';

const NUTRITION_KEY = 'smart_gym_nutrition_v2';
const $ = (id) => document.getElementById(id);

const FOOD_OPTIONS = [
  { id: 'chicken', label: 'Chicken', group: 'protein', diets: ['balanced', 'halal', 'keto'] },
  { id: 'salmon', label: 'Salmon', group: 'protein', diets: ['balanced', 'halal', 'keto'] },
  { id: 'eggs', label: 'Eggs', group: 'protein', diets: ['balanced', 'halal', 'vegetarian', 'keto'] },
  { id: 'greek_yogurt', label: 'Greek yogurt', group: 'protein', diets: ['balanced', 'halal', 'vegetarian', 'keto'] },
  { id: 'tofu', label: 'Tofu', group: 'protein', diets: ['balanced', 'halal', 'vegetarian', 'vegan', 'keto'] },
  { id: 'lentils', label: 'Lentils', group: 'protein', diets: ['balanced', 'halal', 'vegetarian', 'vegan'] },
  { id: 'chickpeas', label: 'Chickpeas', group: 'protein', diets: ['balanced', 'halal', 'vegetarian', 'vegan'] },
  { id: 'turkey', label: 'Turkey', group: 'protein', diets: ['balanced', 'halal', 'keto'] },
  { id: 'lean_beef', label: 'Lean beef', group: 'protein', diets: ['balanced', 'halal', 'keto'] },
  { id: 'black_beans', label: 'Black beans', group: 'protein', diets: ['balanced', 'halal', 'vegetarian', 'vegan'] },
  { id: 'brown_rice', label: 'Brown rice', group: 'carbs', diets: ['balanced', 'halal', 'vegetarian', 'vegan'] },
  { id: 'white_rice', label: 'White rice', group: 'carbs', diets: ['balanced', 'halal', 'vegetarian', 'vegan'] },
  { id: 'oats', label: 'Oats', group: 'carbs', diets: ['balanced', 'halal', 'vegetarian', 'vegan'] },
  { id: 'quinoa', label: 'Quinoa', group: 'carbs', diets: ['balanced', 'halal', 'vegetarian', 'vegan'] },
  { id: 'sweet_potato', label: 'Sweet potato', group: 'carbs', diets: ['balanced', 'halal', 'vegetarian', 'vegan'] },
  { id: 'potato', label: 'Potato', group: 'carbs', diets: ['balanced', 'halal', 'vegetarian', 'vegan'] },
  { id: 'whole_wheat_pasta', label: 'Whole-wheat pasta', group: 'carbs', diets: ['balanced', 'halal', 'vegetarian', 'vegan'] },
  { id: 'whole_wheat_bread', label: 'Whole-wheat bread', group: 'carbs', diets: ['balanced', 'halal', 'vegetarian', 'vegan'] },
  { id: 'cauliflower_rice', label: 'Cauliflower rice', group: 'carbs', diets: ['balanced', 'halal', 'vegetarian', 'vegan', 'keto'] },
  { id: 'zucchini_noodles', label: 'Zucchini noodles', group: 'carbs', diets: ['balanced', 'halal', 'vegetarian', 'vegan', 'keto'] },
  { id: 'broccoli', label: 'Broccoli', group: 'vegetables', diets: ['balanced', 'halal', 'vegetarian', 'vegan', 'keto'] },
  { id: 'spinach', label: 'Spinach', group: 'vegetables', diets: ['balanced', 'halal', 'vegetarian', 'vegan', 'keto'] },
  { id: 'bell_peppers', label: 'Bell peppers', group: 'vegetables', diets: ['balanced', 'halal', 'vegetarian', 'vegan', 'keto'] },
  { id: 'carrots', label: 'Carrots', group: 'vegetables', diets: ['balanced', 'halal', 'vegetarian', 'vegan'] },
  { id: 'mixed_vegetables', label: 'Mixed vegetables', group: 'vegetables', diets: ['balanced', 'halal', 'vegetarian', 'vegan', 'keto'] },
  { id: 'tomatoes', label: 'Tomatoes', group: 'vegetables', diets: ['balanced', 'halal', 'vegetarian', 'vegan', 'keto'] },
  { id: 'cucumber', label: 'Cucumber', group: 'vegetables', diets: ['balanced', 'halal', 'vegetarian', 'vegan', 'keto'] },
  { id: 'banana', label: 'Banana', group: 'fruit', diets: ['balanced', 'halal', 'vegetarian', 'vegan'] },
  { id: 'berries', label: 'Berries', group: 'fruit', diets: ['balanced', 'halal', 'vegetarian', 'vegan', 'keto'] },
  { id: 'apple', label: 'Apple', group: 'fruit', diets: ['balanced', 'halal', 'vegetarian', 'vegan'] },
  { id: 'orange', label: 'Orange', group: 'fruit', diets: ['balanced', 'halal', 'vegetarian', 'vegan'] },
  { id: 'avocado', label: 'Avocado', group: 'fats', diets: ['balanced', 'halal', 'vegetarian', 'vegan', 'keto'] },
  { id: 'olive_oil', label: 'Olive oil', group: 'fats', diets: ['balanced', 'halal', 'vegetarian', 'vegan', 'keto'] },
  { id: 'seeds', label: 'Seeds', group: 'fats', diets: ['balanced', 'halal', 'vegetarian', 'vegan', 'keto'] }
];

const DEFAULT_FOODS = {
  balanced: ['chicken', 'brown_rice', 'broccoli', 'banana', 'olive_oil'],
  halal: ['chicken', 'brown_rice', 'spinach', 'banana', 'olive_oil'],
  vegetarian: ['eggs', 'greek_yogurt', 'brown_rice', 'broccoli', 'berries', 'olive_oil'],
  vegan: ['tofu', 'lentils', 'quinoa', 'spinach', 'berries', 'seeds'],
  keto: ['eggs', 'cauliflower_rice', 'spinach', 'berries', 'avocado']
};

function updateFoodOptions() {
  const dietType = $('dietType').value;
  document.querySelectorAll('.nutrition-food').forEach((input) => {
    const food = FOOD_OPTIONS.find((option) => option.id === input.value);
    const label = input.closest('label');
    const allowed = food.diets.includes(dietType) && !isExcluded(food, getExcludedFoods());
    label.hidden = !allowed;
    input.disabled = !allowed;
    if (!allowed) input.checked = false;
  });
}

function getExcludedFoods() {
  return String($('allergies')?.value || '')
    .toLowerCase()
    .split(/[,;\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function isExcluded(food, exclusions) {
  const allergenFoods = {
    dairy: ['greek_yogurt'],
    milk: ['greek_yogurt'],
    fish: ['salmon'],
    seafood: ['salmon'],
    egg: ['eggs'],
    eggs: ['eggs'],
    soy: ['tofu'],
    soya: ['tofu'],
    gluten: ['whole_wheat_pasta', 'whole_wheat_bread'],
    wheat: ['whole_wheat_pasta', 'whole_wheat_bread'],
    sesame: ['seeds']
  };
  const foodWords = `${food.id.replaceAll('_', ' ')} ${food.label.toLowerCase()}`;
  return exclusions.some((term) =>
    foodWords.includes(term) ||
    term.includes(food.id.replaceAll('_', ' ')) ||
    (allergenFoods[term] || []).includes(food.id)
  );
}

function getPlanKey() {
  if (!store.state.token) return `${NUTRITION_KEY}_guest`;
  const accountId = store.state.user.id || store.state.user.email || 'account';
  return `${NUTRITION_KEY}_user_${String(accountId).replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

function getAdherenceKey() {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return `${getPlanKey()}_adherence_${today}`;
}

function personalizeMeals(meals, inputs) {
  const exclusions = (inputs.allergies || '')
    .toLowerCase()
    .split(/[,;\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  const selectedIds = new Set(inputs.selectedFoods || []);
  const chosenFoods = FOOD_OPTIONS.filter((food) =>
    selectedIds.has(food.id) &&
    food.diets.includes(inputs.dietType) &&
    !isExcluded(food, exclusions)
  );
  const defaultIds = DEFAULT_FOODS[inputs.dietType] || DEFAULT_FOODS.balanced;
  return meals.map((meal, mealIndex) => {
    const items = ['protein', 'carbs', 'vegetables', 'fruit', 'fats'].flatMap((group) => {
      const options = chosenFoods.filter((food) => food.group === group);
      const fallback = options.length
        ? options
        : FOOD_OPTIONS.filter((food) =>
          defaultIds.includes(food.id) &&
          food.group === group &&
          food.diets.includes(inputs.dietType) &&
          !isExcluded(food, exclusions)
        );
      if (!fallback.length) return [];

      return [fallback[mealIndex % fallback.length].label];
    });

    return {
      ...meal,
      title: items.length ? items.slice(0, 3).join(' · ') : 'Choose foods that work for you',
      items
    };
  });
}

function readJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) || '') || fallback;
  } catch {
    return fallback;
  }
}

function computeTargets(inputs) {
  const bmr = inputs.sex === 'male'
    ? 10 * inputs.weight + 6.25 * inputs.height - 5 * inputs.age + 5
    : 10 * inputs.weight + 6.25 * inputs.height - 5 * inputs.age - 161;
  const activityFactor = Math.min(1.9, Math.max(1.2, Number(inputs.activity)));
  const tdee = Math.round(bmr * activityFactor);
  const isMinor = inputs.age < 18;
  const delta = isMinor
    ? 0
    : {
      muscle_gain: Math.min(300, Math.round(tdee * 0.05)),
      performance: 0,
      fat_loss: -Math.min(500, Math.round(tdee * 0.1)),
      recomp: 0
    }[inputs.goal] || 0;
  const calories = Math.max(0, tdee + delta);
  const referenceWeight = Math.min(inputs.weight, 25 * (inputs.height / 100) ** 2);
  const proteinG = Math.round(referenceWeight * (inputs.goal === 'fat_loss' && !isMinor ? 1.8 : 1.6));
  const carbsG = inputs.dietType === 'keto'
    ? Math.round(calories * 0.15 / 4)
    : 0;
  const fatG = inputs.dietType === 'keto'
    ? Math.max(0, Math.round((calories - proteinG * 4 - carbsG * 4) / 9))
    : Math.round(Math.min(calories * 0.35 / 9, Math.max(calories * 0.2 / 9, referenceWeight * 0.6)));
  const finalCarbsG = inputs.dietType === 'keto'
    ? carbsG
    : Math.max(0, Math.round((calories - proteinG * 4 - fatG * 9) / 4));

  return {
    bmr: Math.round(bmr),
    tdee,
    calories,
    goalAdjustment: delta,
    proteinG,
    carbsG: finalCarbsG,
    fatG,
    waterLiters: Number((inputs.weight * 0.03).toFixed(1)),
    proteinPct: Math.round(proteinG * 4 * 100 / calories),
    carbsPct: Math.round(finalCarbsG * 4 * 100 / calories),
    fatPct: Math.round(fatG * 9 * 100 / calories),
    method: 'Mifflin–St Jeor estimate'
  };
}

function validatePlanningInputs(inputs) {
  if (
    !inputs ||
    !Number.isFinite(Number(inputs.age)) ||
    !Number.isFinite(Number(inputs.weight)) ||
    !Number.isFinite(Number(inputs.height)) ||
    !Number.isFinite(Number(inputs.activity))
  ) {
    throw new Error('Enter valid age, weight, height, and activity details before building a plan.');
  }
  inputs = {
    ...inputs,
    age: Number(inputs.age),
    weight: Number(inputs.weight),
    height: Number(inputs.height)
  };
  if (inputs.age < 18) {
    throw new Error('This planner uses adult estimates. For anyone under 18, please work with a qualified dietitian or clinician.');
  }
  const bmi = inputs.weight / ((inputs.height / 100) ** 2);
  if (inputs.goal === 'fat_loss' && bmi < 18.5) {
    throw new Error('A weight-loss target is not generated for a low BMI. Please discuss your needs with a qualified professional.');
  }
  const targets = computeTargets(inputs);
  if (targets.calories < 1200) {
    throw new Error('This profile produces a very low energy estimate. No numeric plan was generated; please consult a qualified dietitian.');
  }
  return targets;
}

function splitTarget(total, shares) {
  let remaining = total;
  return shares.map((share, index) => {
    const amount = index === shares.length - 1 ? remaining : Math.round(total * share);
    remaining -= amount;
    return amount;
  });
}

function createMeals(inputs, targets) {
  const schedule = inputs.mealsPerDay === 3
    ? [['breakfast', 0.3], ['lunch', 0.35], ['dinner', 0.35]]
    : inputs.mealsPerDay === 4
      ? [['breakfast', 0.25], ['lunch', 0.3], ['snack', 0.15], ['dinner', 0.3]]
      : [['breakfast', 0.2], ['snack', 0.1], ['lunch', 0.25], ['snack', 0.15], ['dinner', 0.3]];
  const labels = ['Meal 1', 'Meal 2', 'Meal 3', 'Meal 4', 'Meal 5'];
  const shares = schedule.map(([, share]) => share);
  const calories = splitTarget(targets.calories, shares);
  const protein = splitTarget(targets.proteinG, shares);
  const carbs = splitTarget(targets.carbsG, shares);
  const fat = splitTarget(targets.fatG, shares);

  return schedule.map(([slot], index) => {
    return {
      uid: `m${index + 1}`,
      slot,
      label: labels[index],
      title: 'Meal outline',
      timingNote: 'Adjust timing to your routine and training schedule',
      calories: calories[index],
      proteinG: protein[index],
      carbsG: carbs[index],
      fatG: fat[index],
      items: []
    };
  });
}

function setText(id, value) {
  if ($(id)) $(id).textContent = value;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function renderTargets(targets) {
  setText('target-calories', `${targets.calories.toLocaleString()} kcal`);
  setText('target-tdee', `Estimated maintenance: ${targets.tdee.toLocaleString()} kcal`);
  setText('target-protein', `${targets.proteinG}g`);
  setText('target-protein-pct', `${targets.proteinPct}% of calories`);
  setText('target-carbs', `${targets.carbsG}g`);
  setText('target-carbs-pct', `${targets.carbsPct}% of calories`);
  setText('target-fats', `${targets.fatG}g`);
  setText('target-fats-pct', `${targets.fatPct}% of calories`);
  setText('target-water', `${targets.waterLiters} L`);
  const hydrationNote = document.querySelector('#target-water + p');
  if (hydrationNote) hydrationNote.textContent = 'Starting estimate';
}

function renderAthleteDetails(inputs = {}) {
  const age = Number(inputs.age ?? $('age').value);
  const height = Number(inputs.height ?? $('height').value);
  const weight = Number(inputs.weight ?? $('weight').value);
  const bmi = height > 0 && weight > 0 ? (weight / ((height / 100) ** 2)).toFixed(1) : '—';
  const goalLabels = {
    muscle_gain: 'Build muscle',
    performance: 'Athletic performance',
    fat_loss: 'Gradual fat loss',
    recomp: 'Body recomposition'
  };

  setText('details-name', inputs.athleteName || $('athleteName').value.trim() || store.state.user.displayName || 'Athlete');
  setText('details-age', Number.isFinite(age) && age > 0 ? `${age} years` : '—');
  setText('details-height', Number.isFinite(height) && height > 0 ? `${height} cm` : '—');
  setText('details-weight', Number.isFinite(weight) && weight > 0 ? `${weight} kg` : '—');
  setText('details-bmi', bmi);
  setText('details-goal', goalLabels[inputs.goal || $('goal').value] || '—');
}

function mealCard(meal, index) {
  const items = (meal.items || []).map((item) => `<li class="text-sm text-slate-300">${escapeHtml(item)}</li>`).join('');
  return `
    <article class="diet-panel bg-slate-900 border border-slate-800 rounded-2xl p-5">
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="text-xs font-bold uppercase tracking-wider text-emerald-400">${escapeHtml(meal.slot || meal.label)}</p>
          <h3 class="text-lg font-semibold text-white mt-1">${escapeHtml(meal.title)}</h3>
          <p class="text-xs text-slate-400 mt-1">${escapeHtml(meal.timingNote || '')}</p>
        </div>
        <label class="flex items-center gap-2 text-xs text-slate-300 shrink-0">
          <input type="checkbox" class="nutrition-complete accent-emerald-500" data-index="${index}">
          Complete
        </label>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4 text-xs">
        <span class="meal-target rounded-lg px-3 py-2">${escapeHtml(meal.calories)} kcal</span>
        <span class="meal-target rounded-lg px-3 py-2">${escapeHtml(meal.proteinG)}g protein</span>
        <span class="meal-target rounded-lg px-3 py-2">${escapeHtml(meal.carbsG)}g carbs</span>
        <span class="meal-target rounded-lg px-3 py-2">${escapeHtml(meal.fatG)}g fat</span>
      </div>
      <p class="mt-4 text-[11px] leading-relaxed text-slate-500">Targets are a proportional split of your daily estimate. Portions and actual nutrition depend on ingredients and preparation.</p>
      ${items ? `<ul class="list-disc pl-5 mt-4 space-y-1">${items}</ul>` : ''}
    </article>`;
}

function updateAdherence() {
  const boxes = [...document.querySelectorAll('.nutrition-complete')];
  const complete = boxes.filter((box) => box.checked).length;
  const percent = boxes.length ? Math.round(complete / boxes.length * 100) : 0;
  if ($('adherence-bar')) $('adherence-bar').style.width = `${percent}%`;
  setText('adherence-subtitle', `${complete} of ${boxes.length} meals completed (${percent}%)`);
  localStorage.setItem(getAdherenceKey(), JSON.stringify(boxes.map((box) => box.checked)));
}

function renderPlan(plan) {
  try {
    validatePlanningInputs(plan.inputs);
  } catch (error) {
    setText('nutrition-feedback', error.message || 'This saved plan needs to be reviewed before it can be displayed.');
    return;
  }
  if (!plan.targets || !Array.isArray(plan.meals)) {
    setText('nutrition-feedback', 'This saved plan is incomplete. Build a new plan to continue.');
    return;
  }
  renderAthleteDetails(plan.inputs);
  renderTargets(plan.targets);
  $('meals-container').innerHTML = plan.meals.map(mealCard).join('');
  const checked = readJson(getAdherenceKey(), []);
  document.querySelectorAll('.nutrition-complete').forEach((box, index) => {
    box.checked = Boolean(checked[index]);
  });
  document.querySelectorAll('.nutrition-complete').forEach((box) => box.addEventListener('change', updateAdherence));
  updateAdherence();
  localStorage.setItem(getPlanKey(), JSON.stringify(plan));
  const adjustment = Number(plan.targets.goalAdjustment || 0);
  const goalNote = plan.inputs.age < 18
    ? 'For users under 18, calorie targets stay at estimated maintenance; consult a qualified professional.'
    : `${adjustment > 0 ? '+' : ''}${adjustment} kcal goal adjustment from estimated maintenance.`;
  setText('nutrition-feedback', [plan.warning, goalNote].filter(Boolean).join(' '));
}

function restorePlanInputs(plan) {
  Object.entries(plan.inputs || {}).forEach(([key, value]) => {
    if ($(key)) $(key).value = value;
  });
  updateFoodOptions();
  if (Array.isArray(plan.inputs?.selectedFoods)) {
    document.querySelectorAll('.nutrition-food').forEach((input) => {
      input.checked = !input.disabled && plan.inputs.selectedFoods.includes(input.value);
    });
  }
}

function loadProfile() {
  $('age').value = store.state.user.age || 23;
  $('sex').value = store.state.profile.gender === 'female' ? 'female' : 'male';
  $('weight').value = store.state.profile.weightKg || 72;
  $('height').value = store.state.profile.heightCm || 175;
  $('activity').value = store.state.profile.daysPerWeek >= 6 ? '1.725' : '1.55';
  renderAthleteDetails();
}

async function generatePlan(inputs) {
  const localTargets = validatePlanningInputs(inputs);
  if (store.state.token) {
    const result = await store.api('/nutrition/generate', {
      method: 'POST',
      body: JSON.stringify(inputs)
    });
    if (result?.targets && result?.meals) return result;
  }
  return {
    inputs,
    targets: localTargets,
    meals: createMeals(inputs, localTargets),
    source: 'local_formula_estimate',
    warning: store.state.token
      ? 'Account sync is unavailable; this estimate is saved on this device only.'
      : 'Demo plan saved on this device.'
  };
}

document.addEventListener('DOMContentLoaded', async () => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  loadProfile();
  $('nutrition-form')?.addEventListener('input', () => renderAthleteDetails());
  $('nutrition-form')?.addEventListener('change', () => renderAthleteDetails());
  const accountMode = Boolean(store.state.token);
  setText('sync-badge', accountMode ? 'Athlete · account sync' : 'Guest / demo · this device');
  setText('plan-mode-pill', accountMode ? 'Athlete account · sync on' : 'Guest / demo · saved on this device');

  const planKey = getPlanKey();
  const saved = readJson(planKey, null);
  if (saved) {
    restorePlanInputs(saved);
    renderPlan(saved);
  } else {
    updateFoodOptions();
  }

  if (store.state.token) {
    const current = await store.api('/nutrition/current');
    if (current?.targets && current?.meals) {
      restorePlanInputs(current);
      renderPlan(current);
    }
  }

  $('btn-load-profile')?.addEventListener('click', loadProfile);

  $('btn-save-plan')?.addEventListener('click', async () => {
    const plan = readJson(getPlanKey(), null);
    if (!plan) {
      setText('nutrition-feedback', 'Build a plan before saving.');
      return;
    }
    if (!store.state.token) {
      setText('nutrition-feedback', 'Saved on this device. Sign in to sync your plan to your athlete account.');
      return;
    }
    const result = await store.api('/nutrition/save', {
      method: 'POST',
      body: JSON.stringify({ inputs: plan.inputs, targets: plan.targets, meals: plan.meals })
    });
    setText('nutrition-feedback', result?.status === 'saved'
      ? 'Plan saved to your athlete account.'
      : 'Could not sync right now. Your plan remains saved on this device.');
  });

  const exportPlan = () => {
    const plan = readJson(getPlanKey(), null);
    if (!plan) {
      setText('nutrition-feedback', 'Build a plan before exporting.');
      return;
    }
    const blob = new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'smart-gym-nutrition-plan.json';
    link.click();
    URL.revokeObjectURL(url);
  };
  $('btn-export-diet')?.addEventListener('click', exportPlan);
  $('btn-export-diet-bottom')?.addEventListener('click', exportPlan);

  const printPlan = () => {
    const plan = readJson(getPlanKey(), null);
    if (!plan) {
      setText('nutrition-feedback', 'Build a plan before printing.');
      return;
    }

    const previousTitle = document.title;
    document.title = 'Smart-Gym-Diet-Planner';
    window.addEventListener('afterprint', () => {
      document.title = previousTitle;
    }, { once: true });
    window.print();
  };
  $('btn-print-diet')?.addEventListener('click', printPlan);
  $('btn-print-diet-bottom')?.addEventListener('click', printPlan);

  $('nutrition-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitButton = $('btn-generate');
    submitButton.disabled = true;
    submitButton.textContent = 'Building your plan…';
    setText('nutrition-feedback', 'Calculating an estimated target and meal outline…');
    const data = new FormData(event.currentTarget);
    const inputs = {
      athleteName: String(data.get('athleteName') || '').trim() || undefined,
      age: Number(data.get('age')),
      sex: data.get('sex'),
      weight: Number(data.get('weight')),
      height: Number(data.get('height')),
      goal: data.get('goal'),
      activity: data.get('activity'),
      dietType: data.get('dietType'),
      mealsPerDay: Number(data.get('mealsPerDay')),
      allergies: String(data.get('allergies') || '').trim()
    };
    inputs.selectedFoods = Array.from(data.getAll('selectedFoods'));
    try {
      const plan = await generatePlan(inputs);
      plan.inputs = inputs;
      plan.meals = personalizeMeals(plan.meals, inputs);
      renderPlan(plan);
      $('meals-container').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
      setText('nutrition-feedback', error.message || 'We could not build the plan. Check your entries and try again.');
      if (!(error instanceof Error && error.message)) {
        console.error('Nutrition plan generation failed:', error);
      }
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = 'Build my day';
    }
  });

  $('dietType')?.addEventListener('change', updateFoodOptions);
  $('allergies')?.addEventListener('input', updateFoodOptions);
});
