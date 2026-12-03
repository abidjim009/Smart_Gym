import express from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

const nutritionInputSchema = z.object({
  athleteName: z.string().trim().min(1).max(100).optional(),
  age: z.number().int().min(14).max(90),
  sex: z.enum(['male', 'female']),
  weight: z.number().min(35).max(250),
  height: z.number().min(120).max(230),
  goal: z.enum(['muscle_gain', 'performance', 'fat_loss', 'recomp']),
  activity: z.enum(['1.375', '1.55', '1.725', '1.9']),
  dietType: z.enum(['balanced', 'halal', 'vegetarian', 'vegan', 'keto']),
  mealsPerDay: z.number().int().min(3).max(5),
  allergies: z.string().max(250).optional().default(''),
  selectedFoods: z.array(z.enum([
    'chicken', 'salmon', 'eggs', 'greek_yogurt', 'tofu', 'lentils', 'chickpeas', 'turkey', 'lean_beef', 'black_beans',
    'brown_rice', 'white_rice', 'oats', 'quinoa', 'sweet_potato', 'potato', 'whole_wheat_pasta', 'whole_wheat_bread',
    'cauliflower_rice', 'zucchini_noodles', 'broccoli', 'spinach', 'bell_peppers', 'carrots', 'mixed_vegetables',
    'tomatoes', 'cucumber', 'banana', 'berries', 'apple', 'orange', 'avocado', 'olive_oil', 'seeds'
  ])).max(34).optional().default([])
});

function computeTargets(inputs) {
  const bmr = inputs.sex === 'male'
    ? 10 * inputs.weight + 6.25 * inputs.height - 5 * inputs.age + 5
    : 10 * inputs.weight + 6.25 * inputs.height - 5 * inputs.age - 161;

  const activityFactor = Math.min(1.9, Math.max(1.2, Number(inputs.activity || 1.55)));
  const tdee = Math.round(bmr * activityFactor);
  const isMinor = inputs.age < 18;
  const delta = isMinor
    ? 0
    : {
      muscle_gain: Math.min(300, Math.round(tdee * 0.05)),
      performance: 0,
      fat_loss: -Math.min(500, Math.round(tdee * 0.1)),
      recomp: 0
    }[inputs.goal] ?? 0;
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
    proteinPct: Math.round((proteinG * 4 * 100) / calories),
    carbsPct: Math.round((finalCarbsG * 4 * 100) / calories),
    fatPct: Math.round((fatG * 9 * 100) / calories),
    method: 'Mifflin–St Jeor estimate'
  };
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

  return schedule.map(([slot], index) => ({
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
  }));
}

// GET /api/nutrition/current
router.get('/current', requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, inputs_json, targets_json, meals_json, updated_at FROM nutrition_plans WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1',
      [req.user.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'No saved nutrition plan found' });

    const row = rows[0];
    res.json({
      id: row.id,
      inputs: typeof row.inputs_json === 'string' ? JSON.parse(row.inputs_json) : row.inputs_json,
      targets: typeof row.targets_json === 'string' ? JSON.parse(row.targets_json) : row.targets_json,
      meals: typeof row.meals_json === 'string' ? JSON.parse(row.meals_json) : row.meals_json,
      updatedAt: row.updated_at
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load nutrition plan' });
  }
});

// POST /api/nutrition/save
router.post('/save', requireAuth, async (req, res) => {
  try {
    const parsed = nutritionInputSchema.parse(req.body.inputs);
    if (parsed.age < 18) {
      return res.status(422).json({ error: 'Plans based on adult estimates cannot be saved for users under 18.' });
    }
    const bmi = parsed.weight / ((parsed.height / 100) ** 2);
    if (parsed.goal === 'fat_loss' && bmi < 18.5) {
      return res.status(422).json({ error: 'A weight-loss plan is not saved for a low BMI.' });
    }
    if (computeTargets(parsed).calories < 1200) {
      return res.status(422).json({ error: 'A very low energy estimate cannot be saved as an automated plan.' });
    }
    const { targets, meals } = req.body;

    await pool.query(
      'INSERT INTO nutrition_plans (user_id, inputs_json, targets_json, meals_json) VALUES (?, ?, ?, ?)',
      [req.user.id, JSON.stringify(parsed), JSON.stringify(targets), JSON.stringify(meals)]
    );
    res.status(201).json({ ok: true, status: 'saved' });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Invalid nutrition plan payload' });
  }
});

// POST /api/nutrition/generate
router.post('/generate', requireAuth, async (req, res) => {
  try {
    const inputs = nutritionInputSchema.parse(req.body);
    if (inputs.age < 18) {
      return res.status(422).json({ error: 'This planner uses adult estimates. Consult a qualified dietitian or clinician for users under 18.' });
    }
    const bmi = inputs.weight / ((inputs.height / 100) ** 2);
    if (inputs.goal === 'fat_loss' && bmi < 18.5) {
      return res.status(422).json({ error: 'A weight-loss target is not generated for a low BMI. Consult a qualified professional.' });
    }
    const targets = computeTargets(inputs);
    if (targets.calories < 1200) {
      return res.status(422).json({ error: 'This profile produces a very low energy estimate. Consult a qualified dietitian.' });
    }
    res.json({
      inputs,
      targets,
      meals: createMeals(inputs, targets),
      source: 'formula_estimate',
      warning: 'Targets are estimates based on a general formula and are not medical advice.'
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to generate nutrition plan' });
  }
});

export default router;