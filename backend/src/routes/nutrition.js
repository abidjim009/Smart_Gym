import express from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

const nutritionInputSchema = z.object({
  age: z.number().int().min(14).max(90),
  sex: z.enum(['male', 'female']),
  weight: z.number().min(35).max(250),
  height: z.number().min(120).max(230),
  goal: z.enum(['muscle_gain', 'performance', 'fat_loss', 'recomp']),
  activity: z.string(),
  dietType: z.enum(['balanced', 'halal', 'vegetarian', 'vegan', 'keto']),
  mealsPerDay: z.number().int().min(3).max(5),
  allergies: z.string().max(250).optional().default('')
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
    const targets = computeTargets(inputs);

    if (!process.env.ANTHROPIC_API_KEY) {
      return res.status(501).json({ error: 'ANTHROPIC_API_KEY not configured; use client generator', targets });
    }

    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const prompt = `Create a ${inputs.mealsPerDay}-meal daily athlete diet plan in strict JSON matching:
{"meals":[{"uid":"m1","slot":"breakfast","label":"Meal 1","title":"...","timingNote":"...","calories":500,"proteinG":40,"carbsG":50,"fatG":15,"items":["..."]}]}
Athlete targets: ${targets.calories} kcal, ${targets.proteinG}g protein, ${targets.carbsG}g carbs, ${targets.fatG}g fats.
Diet: ${inputs.dietType}. Allergies/exclusions: ${inputs.allergies || 'none'}. Goal: ${inputs.goal}. Return ONLY valid JSON.`;

    const msg = await client.messages.create({
      model: 'claude-3-5-sonnet-latest',
      max_tokens: 1200,
      messages: [{ role: 'user', content: prompt }]
    });

    const parsedJson = JSON.parse(msg.content[0].text);
    res.json({ inputs, targets, meals: parsedJson.meals });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to generate nutrition plan' });
  }
});

export default router;