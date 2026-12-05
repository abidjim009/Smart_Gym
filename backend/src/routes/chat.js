import express from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { generateLocalFallbackReply } from '../../../frontend/js/chat-fallback.mjs';

const router = express.Router();

const chatRequestSchema = z.object({
  message: z.string().max(2000).optional().default(''),
  context: z.object({
    page: z.string().optional().default('landing'),
    activeTab: z.string().optional().default('today'),
    profile: z.record(z.any()).optional().default({}),
    limitations: z.array(z.string()).max(30).optional().default([]),
    nutritionTargets: z.record(z.any()).optional().default({}),
    coachReport: z.record(z.any()).optional().default({}),
    fatigueForecast: z.record(z.any()).optional().default({}),
    workoutSummary: z.string().max(1000).optional().default('')
  }).optional().default({}),
  image: z.object({
    base64: z.string().max(7_000_000),
    mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
    fileName: z.string().max(255).optional().default('food.jpg')
  }).nullable().optional(),
  history: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().max(2000)
  })).max(8).optional().default([])
});

function getOptionalUser(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  try {
    return jwt.verify(authHeader.slice(7), process.env.JWT_SECRET);
  } catch {
    return null;
  }
}

async function fetchAthleteDbContext(userId) {
  if (!userId) return null;
  try {
    const [[profile]] = await pool.query(
      `SELECT height_cm, weight_kg, goal, experience, equipment, days_per_week,
              training_days, minutes_per_session
       FROM profiles WHERE user_id = ? LIMIT 1`,
      [userId]
    );
    const [limitationRows] = await pool.query(
      'SELECT body_part FROM user_limitations WHERE user_id = ?',
      [userId]
    ).catch(() => [[]]);
    const [exerciseRows] = await pool.query(
      'SELECT name, muscle_group, equipment, difficulty FROM exercises LIMIT 35'
    ).catch(() => [[]]);

    return {
      profile: profile || {},
      limitations: limitationRows.map((row) => row.body_part),
      librarySample: exerciseRows
    };
  } catch {
    return null;
  }
}

function buildSystemPrompt(context, dbContext) {
  const mergedProfile = { ...(dbContext?.profile || {}), ...(context.profile || {}) };
  const joints = Array.from(new Set([...(dbContext?.limitations || []), ...(context.limitations || [])]));
  const exerciseSample = (dbContext?.librarySample || []).slice(0, 20);

  return `You are Smart Gym AI Coach, an intelligent, concise, practical athletic assistant built into the Smart Gym web application.

CONVERSATION:
- Speak naturally and warmly, like a helpful personal fitness assistant. Answer the user's actual question first.
- Personalize advice using the profile and live app context below, but never invent missing details or claim to observe the user.
- If an important detail is missing, give a safe general answer and ask one focused follow-up question.
- Be clear when estimates are approximate. Keep replies practical and easy to scan.

SAFETY & SCOPE:
- Provide general fitness, exercise technique, and nutrition guidance. Never diagnose or prescribe clinical treatment.
- For acute chest pain, severe injury, faintness, or PAR-Q+ red flags, advise a qualified healthcare professional.
- Respect protected joints: ${joints.length ? joints.join(', ') : 'none flagged'}.
- Respect available equipment: ${mergedProfile.equipment || 'not specified'}.

CURRENT CONTEXT:
- Page/Tab: ${context.page} / ${context.activeTab}
- Athlete Profile: ${JSON.stringify(mergedProfile)}
- Protected Joints: ${joints.join(', ') || 'None'}
- Nutrition Targets: ${JSON.stringify(context.nutritionTargets || {})}
- Form Coach Metrics: ${JSON.stringify(context.coachReport || {})}
- Fatigue/Deload Forecast: ${JSON.stringify(context.fatigueForecast || {})}
- Active Workout: ${context.workoutSummary || 'None'}
- Exercise Library Sample: ${JSON.stringify(exerciseSample)}

FOOD PHOTO RULES:
1. Identify only foods that are reasonably visible; say when an identification is uncertain.
2. Give approximate portion weights or ranges and label nutrition values as estimates, never exact measurements.
3. Do not guess hidden ingredients, cooking oil, or recipe details; state assumptions that affect the estimate.
4. Compare useful totals with the athlete's targets when available.`;
}

async function generateGeminiReply(apiKey, model, parsed, systemPrompt) {
  const contents = parsed.history.map((item) => ({
    role: item.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: item.content }]
  }));
  const currentParts = [];

  if (parsed.image?.base64) {
    currentParts.push({
      inlineData: {
        mimeType: parsed.image.mediaType,
        data: parsed.image.base64
      }
    });
  }

  currentParts.push({
    text: parsed.message.trim()
      || (parsed.image
        ? 'Analyze this food photo and estimate gram weight, calories, protein, carbs, fats, and protein per 100 g.'
        : 'Hello')
  });
  contents.push({ role: 'user', parts: currentParts });

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { maxOutputTokens: 900 }
      }),
      signal: AbortSignal.timeout(30_000)
    }
  );

  if (!response.ok) {
    throw new Error(`Gemini chat request failed (${response.status}). Check the API key, model, quota, and network connection.`);
  }

  const data = await response.json();
  const reply = data.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || '')
    .join('')
    .trim();

  if (!reply) throw new Error('Gemini returned no text. Please try rephrasing your message.');
  return reply;
}

async function sendChatReply(res, user, parsed, reply, source) {
  if (user?.id) {
    const userMessage = parsed.message.trim()
      || (parsed.image ? `Analyze food photo (${parsed.image.fileName})` : 'Hello');
    await pool.query(
      'INSERT INTO chat_history (user_id, user_message, assistant_message, source) VALUES (?, ?, ?, ?)',
      [user.id, userMessage, reply, source]
    );
  }
  return res.json({ reply, source });
}

router.get('/chat/history', requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT user_message, assistant_message
       FROM chat_history
       WHERE user_id = ?
       ORDER BY id DESC
       LIMIT 8`,
      [req.user.id]
    );
    const messages = rows.reverse().flatMap((row) => [
      { role: 'user', content: row.user_message },
      { role: 'assistant', content: row.assistant_message }
    ]);
    return res.json({ messages });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Unable to load chat history.' });
  }
});

router.delete('/chat/history', requireAuth, async (req, res) => {
  try {
    await pool.query('DELETE FROM chat_history WHERE user_id = ?', [req.user.id]);
    return res.json({ ok: true });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Unable to clear chat history.' });
  }
});

router.post('/chat', async (req, res) => {
  try {
    const parsed = chatRequestSchema.parse(req.body);
    const user = getOptionalUser(req);
    const dbContext = await fetchAthleteDbContext(user?.id);
    const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
    const anthropicApiKey = process.env.ANTHROPIC_API_KEY?.trim();
    const systemPrompt = buildSystemPrompt(parsed.context, dbContext);

    if (geminiApiKey) {
      const reply = await generateGeminiReply(
        geminiApiKey,
        process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
        parsed,
        systemPrompt
      );
      return await sendChatReply(res, user, parsed, reply, 'google_gemini');
    }

    if (!anthropicApiKey) {
      const reply = generateLocalFallbackReply(parsed.message, parsed.context, parsed.image);
      return await sendChatReply(res, user, parsed, reply, 'smart_local_assistant');
    }

    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    const client = new Anthropic({ apiKey: anthropicApiKey });
    const userContent = [];

    if (parsed.image?.base64) {
      userContent.push({
        type: 'image',
        source: {
          type: 'base64',
          media_type: parsed.image.mediaType,
          data: parsed.image.base64
        }
      });
    }

    const promptText = parsed.message.trim()
      || (parsed.image
        ? 'Analyze this food photo and estimate gram weight, calories, protein, carbs, fats, and protein per 100 g.'
        : 'Hello');
    userContent.push({ type: 'text', text: promptText });

    const response = await client.messages.create({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6',
      max_tokens: 900,
      system: systemPrompt,
      messages: [
        ...parsed.history.map((item) => ({ role: item.role, content: item.content })),
        { role: 'user', content: userContent }
      ]
    });

    const replyText = response.content
      .filter((block) => block.type === 'text')
      .map((block) => block.text)
      .join('\n');

    const reply = replyText || 'I could not generate a response. Please try again.';
    return await sendChatReply(res, user, parsed, reply, 'anthropic_claude_vision');
  } catch (error) {
    return res.status(error instanceof z.ZodError ? 400 : 500).json({
      error: error instanceof z.ZodError ? error.message : (error.message || 'The chat service could not generate a response.'),
      reply: generateLocalFallbackReply(req.body?.message || '', req.body?.context || {}, req.body?.image || null),
      source: 'fallback_on_error'
    });
  }
});

export default router;
