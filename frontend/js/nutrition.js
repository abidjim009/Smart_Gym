import { store } from './store.js';

const NUTRITION_KEY = 'smart_gym_nutrition_v1';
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
    const allowed = food.diets.includes(dietType);
    label.hidden = !allowed;
    input.disabled = !allowed;
    if (!allowed) input.checked = false;
  });
}

function personalizeMeals(meals, inputs) {
  const selectedIds = new Set(inputs.selectedFoods || []);
  const chosenFoods = FOOD_OPTIONS.filter((food) => selectedIds.has(food.id) && food.diets.includes(inputs.dietType));
  const defaultIds = DEFAULT_FOODS[inputs.dietType] || DEFAULT_FOODS.balanced;
  const mealCount = meals.length;

  return meals.map((meal, mealIndex) => {
    const items = ['protein', 'carbs', 'vegetables', 'fruit', 'fats'].flatMap((group) => {
      const options = chosenFoods.filter((food) => food.group === group);
      const fallback = options.length
        ? options
        : FOOD_OPTIONS.filter((food) => defaultIds.includes(food.id) && food.group === group);
      if (!fallback.length) return [];

      const assigned = fallback.filter((_, index) => index % mealCount === mealIndex);
      const mealFoods = assigned.length ? assigned : [fallback[mealIndex % fallback.length]];
      return mealFoods.map((food) => food.label);
    });

    return {
      ...meal,
      title: items.join(', '),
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
  const tdee = Math.round(bmr * Number(inputs.activity));
  const delta = { muscle_gain: 350, performance: 0, fat_loss: -450, recomp: -150 }[inputs.goal] || 0;
  const calories = Math.max(1300, tdee + delta);
  const proteinG = Math.round(inputs.weight * (inputs.goal === 'fat_loss' || inputs.goal === 'recomp' ? 2.2 : 1.9));
  const fatG = inputs.dietType === 'keto'
    ? Math.max(35, Math.round((calories - proteinG * 4 - 140) / 9))
    : Math.round(calories * 0.26 / 9);
  const carbsG = inputs.dietType === 'keto'
    ? 35
    : Math.max(50, Math.round((calories - proteinG * 4 - fatG * 9) / 4));

  return {
    bmr: Math.round(bmr),
    tdee,
    calories,
    proteinG,
    carbsG,
    fatG,
    waterLiters: Number((inputs.weight * 0.035 + 0.6).toFixed(1)),
    proteinPct: Math.round(proteinG * 4 * 100 / calories),
    carbsPct: Math.round(carbsG * 4 * 100 / calories),
    fatPct: Math.round(fatG * 9 * 100 / calories)
  };
}

function createMeals(inputs, targets) {
  const slots = inputs.mealsPerDay === 3
    ? ['breakfast', 'lunch', 'dinner']
    : inputs.mealsPerDay === 4
      ? ['breakfast', 'pre-workout', 'post-workout', 'dinner']
      : ['breakfast', 'snack', 'lunch', 'post-workout', 'dinner'];
  const labels = ['Meal 1', 'Meal 2', 'Meal 3', 'Meal 4', 'Meal 5'];
  const proteins = {
    vegan: 'Tofu or lentil protein bowl',
    vegetarian: 'Egg and Greek yogurt protein bowl',
    halal: 'Halal chicken and chickpea plate',
    keto: 'Eggs, chicken, avocado, and olive oil',
    balanced: 'Chicken, rice, vegetables, and olive oil'
  };
  const calorieShare = targets.calories / slots.length;

  return slots.map((slot, index) => {
    const calories = Math.round(calorieShare);
    const proteinG = Math.round(targets.proteinG / slots.length);
    const carbsG = Math.round(targets.carbsG / slots.length);
    const fatG = Math.round(targets.fatG / slots.length);
    return {
      uid: `m${index + 1}`,
      slot,
      label: labels[index],
      title: proteins[inputs.dietType] || proteins.balanced,
      timingNote: slot.includes('workout') ? 'Position around your training session' : 'Eat consistently at a comfortable time',
      calories,
      proteinG,
      carbsG,
      fatG,
      items: [
        proteins[inputs.dietType] || proteins.balanced,
        'Fruit or vegetables',
        'Water and electrolytes as needed'
      ],
      allergies: inputs.allergies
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
  setText('target-tdee', `TDEE: ${targets.tdee.toLocaleString()} kcal`);
  setText('target-protein', `${targets.proteinG}g`);
  setText('target-protein-pct', `${targets.proteinPct}% of calories`);
  setText('target-carbs', `${targets.carbsG}g`);
  setText('target-carbs-pct', `${targets.carbsPct}% of calories`);
  setText('target-fats', `${targets.fatG}g`);
  setText('target-fats-pct', `${targets.fatPct}% of calories`);
  setText('target-water', `${targets.waterLiters} L`);
}

function mealCard(meal, index) {
  const items = (meal.items || []).map((item) => `<li class="text-sm text-slate-300">${escapeHtml(item)}</li>`).join('');
  return `
    <article class="bg-slate-900 border border-slate-800 rounded-2xl p-5">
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
        <span class="rounded-lg bg-slate-950 px-3 py-2 text-white">${meal.calories} kcal</span>
        <span class="rounded-lg bg-slate-950 px-3 py-2 text-emerald-300">${meal.proteinG}g protein</span>
        <span class="rounded-lg bg-slate-950 px-3 py-2 text-sky-300">${meal.carbsG}g carbs</span>
        <span class="rounded-lg bg-slate-950 px-3 py-2 text-amber-300">${meal.fatG}g fat</span>
      </div>
      ${items ? `<ul class="list-disc pl-5 mt-4 space-y-1">${items}</ul>` : ''}
    </article>`;
}

function updateAdherence() {
  const boxes = [...document.querySelectorAll('.nutrition-complete')];
  const complete = boxes.filter((box) => box.checked).length;
  const percent = boxes.length ? Math.round(complete / boxes.length * 100) : 0;
  $('adherence-bar').style.width = `${percent}%`;
  setText('adherence-subtitle', `${complete} of ${boxes.length} meals completed (${percent}%)`);
  localStorage.setItem(`${NUTRITION_KEY}_adherence`, JSON.stringify(boxes.map((box) => box.checked)));
}

function renderPlan(plan) {
  renderTargets(plan.targets);
  $('meals-container').innerHTML = plan.meals.map(mealCard).join('');
  const checked = readJson(`${NUTRITION_KEY}_adherence`, []);
  document.querySelectorAll('.nutrition-complete').forEach((box, index) => {
    box.checked = Boolean(checked[index]);
  });
  document.querySelectorAll('.nutrition-complete').forEach((box) => box.addEventListener('change', updateAdherence));
  updateAdherence();
  localStorage.setItem(NUTRITION_KEY, JSON.stringify(plan));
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
}

async function generatePlan(inputs) {
  if (store.state.token) {
    const result = await store.api('/nutrition/generate', {
      method: 'POST',
      body: JSON.stringify(inputs)
    });
    if (result?.targets && result?.meals) return result;
  }
  const targets = computeTargets(inputs);
  return { inputs, targets, meals: createMeals(inputs, targets) };
}

document.addEventListener('DOMContentLoaded', async () => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  loadProfile();
  setText('sync-badge', store.state.token ? 'Account Sync Enabled' : 'Offline / Local Mode');

  const saved = readJson(NUTRITION_KEY, null);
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
    const plan = readJson(NUTRITION_KEY, null);
    if (!plan) return;
    if (store.state.token) await store.api('/nutrition/save', {
      method: 'POST',
      body: JSON.stringify({ inputs: plan.inputs, targets: plan.targets, meals: plan.meals })
    });
  });

  $('btn-export-diet')?.addEventListener('click', () => {
    const plan = readJson(NUTRITION_KEY, null);
    if (!plan) return;
    const blob = new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'smart-gym-nutrition-plan.json';
    link.click();
    URL.revokeObjectURL(url);
  });

  $('btn-print-diet')?.addEventListener('click', () => {
    const plan = readJson(NUTRITION_KEY, null);
    if (!plan) return;

    const previousTitle = document.title;
    document.title = 'Smart-Gym-Diet-Plan';
    window.addEventListener('afterprint', () => {
      document.title = previousTitle;
    }, { once: true });
    window.print();
  });

  $('nutrition-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const inputs = {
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
    const plan = await generatePlan(inputs);
    plan.inputs = inputs;
    plan.meals = personalizeMeals(plan.meals, inputs);
    renderPlan(plan);
  });

  $('dietType')?.addEventListener('change', updateFoodOptions);
});
