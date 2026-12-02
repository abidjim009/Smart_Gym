import express from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
const ML_URL = () => process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000';

const nutritionInputSchema = z.object({
  age: z.number().int().min(14).max(90),
  sex: z.enum(['male', 'female']),
  weight: z.number().min(35).max(250),
  height: z.number().min(120).max(230),
  goal: z.enum(['muscle_gain', 'performance', 'fat_loss', 'recomp']),
  activity: z.string(),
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

  const tdee = Math.round(bmr * Number(inputs.activity || 1.55));
  const delta = { muscle_gain: 350, performance: 0, fat_loss: -450, recomp: -150 }[inputs.goal] ?? 0;
  const calories = Math.max(1300, tdee + delta);
  const proteinG = Math.round(inputs.weight * (inputs.goal === 'fat_loss' || inputs.goal === 'recomp' ? 2.2 : 1.9));
  const fatG = inputs.dietType === 'keto'
    ? Math.round((calories - proteinG * 4 - 140) / 9)
    : Math.round((calories * 0.26) / 9);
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
    waterLiters: Number(((inputs.weight * 0.035) + 0.6).toFixed(1)),
    proteinPct: Math.round((proteinG * 4 * 100) / calories),
    carbsPct: Math.round((carbsG * 4 * 100) / calories),
    fatPct: Math.round((fatG * 9 * 100) / calories)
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

  return slots.map((slot, index) => ({
    uid: `m${index + 1}`,
    slot,
    label: labels[index],
    title: proteins[inputs.dietType] || proteins.balanced,
    timingNote: slot.includes('workout') ? 'Position around your training session' : 'Eat consistently at a comfortable time',
    calories: Math.round(targets.calories / slots.length),
    proteinG: Math.round(targets.proteinG / slots.length),
    carbsG: Math.round(targets.carbsG / slots.length),
    fatG: Math.round(targets.fatG / slots.length),
    items: [
      proteins[inputs.dietType] || proteins.balanced,
      'Fruit or vegetables',
      'Water and electrolytes as needed'
    ]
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
    const fallbackTargets = computeTargets(inputs);

    try {
      const mlResponse = await fetch(`${ML_URL()}/predict/nutrition`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(inputs)
      });
      const prediction = await mlResponse.json();
      if (!mlResponse.ok) throw new Error(prediction.detail || 'Diet ML service request failed');

      const targets = {
        bmr: prediction.bmr,
        tdee: prediction.tdee,
        calories: prediction.calories,
        proteinG: prediction.proteinG,
        carbsG: prediction.carbsG,
        fatG: prediction.fatG,
        waterLiters: prediction.waterLiters,
        proteinPct: prediction.proteinPct,
        carbsPct: prediction.carbsPct,
        fatPct: prediction.fatPct,
        bmi: prediction.bmi,
        bmiCategory: prediction.bmiCategory,
        recommendedDietStrategy: prediction.recommendedDietStrategy,
        strategyProbabilities: prediction.strategyProbabilities,
        source: prediction.source,
        modelVersion: prediction.modelVersion
      };

      res.json({ inputs, targets, meals: createMeals(inputs, targets) });
    } catch (mlError) {
      res.json({
        inputs,
        targets: fallbackTargets,
        meals: createMeals(inputs, fallbackTargets),
        source: 'local_fallback',
        warning: 'Diet ML service offline; deterministic local targets generated.'
      });
    }
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to generate nutrition plan' });
  }
});

export default router;