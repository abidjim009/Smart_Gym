import express from 'express';
import jwt from 'jsonwebtoken';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { query, parseJson } = vi.hoisted(() => ({ query: vi.fn(), parseJson: vi.fn() }));

vi.mock('../src/db.js', () => ({ pool: { query }, parseJson }));

import adminRoutes from '../src/routes/admin.js';
import chatRoutes from '../src/routes/chat.js';

describe('chat history', () => {
  let server;
  let origin;
  let token;
  let originalJwtSecret;
  let originalAnthropicApiKey;
  let originalGeminiApiKey;
  let originalGeminiModel;
  let originalFetch;

  beforeEach(async () => {
    originalJwtSecret = process.env.JWT_SECRET;
    originalAnthropicApiKey = process.env.ANTHROPIC_API_KEY;
    originalGeminiApiKey = process.env.GEMINI_API_KEY;
    originalGeminiModel = process.env.GEMINI_MODEL;
    originalFetch = globalThis.fetch;
    process.env.JWT_SECRET = 'chat-test-secret';
    process.env.ANTHROPIC_API_KEY = '';
    process.env.GEMINI_API_KEY = '';
    process.env.GEMINI_MODEL = '';
    token = jwt.sign({ id: 42 }, process.env.JWT_SECRET);
    query.mockReset().mockResolvedValue([[]]);

    const app = express();
    app.use(express.json());
    app.use('/api', chatRoutes);
    app.use('/api', adminRoutes);
    server = await new Promise((resolve, reject) => {
      const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
      listener.once('error', reject);
    });
    origin = `http://127.0.0.1:${server.address().port}`;
  });

  afterEach(async () => {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
      server = undefined;
    }
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
    if (originalAnthropicApiKey === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = originalAnthropicApiKey;
    if (originalGeminiApiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalGeminiApiKey;
    if (originalGeminiModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = originalGeminiModel;
    if (originalFetch) globalThis.fetch = originalFetch;
    vi.unstubAllGlobals();
  });

  it('stores a signed-in user and assistant exchange', async () => {
    const response = await fetch(`${origin}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ message: 'Suggest a workout swap.' })
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.source).toBe('smart_local_assistant');
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO chat_history'),
      [42, 'Suggest a workout swap.', body.reply, 'smart_local_assistant']
    );
  });

  it('does not store guest exchanges', async () => {
    const response = await fetch(`${origin}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Suggest a workout swap.' })
    });

    expect(response.status).toBe(200);
    expect(query).not.toHaveBeenCalled();
  });

  it('responds conversationally to greetings and personalizes fitness guidance', async () => {
    const greeting = await fetch(`${origin}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Hi!' })
    });
    const greetingBody = await greeting.json();
    expect(greetingBody.reply).toContain('fitness assistant');

    const workout = await fetch(`${origin}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Can you help me plan a workout?',
        context: { profile: { goal: 'build strength', equipment: 'dumbbells', minutesPerSession: 25 } }
      })
    });
    const workoutBody = await workout.json();
    expect(workoutBody.reply).toContain('25-minute session');
    expect(workoutBody.reply).toContain('build strength');
    expect(workoutBody.reply).toContain('dumbbells');
  });

  it('suggests practical weight-loss foods instead of a generic nutrition prompt', async () => {
    const response = await fetch(`${origin}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Suggest me some food for weight loss.' })
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.reply).toContain('protein source');
    expect(body.reply).toContain('fish');
    expect(body.reply).toContain('sustainable calorie deficit');
  });

  it('uses Gemini for contextual chat and food-photo requests when configured', async () => {
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    const fetchMock = vi.fn((url, options) => {
      if (String(url).startsWith('https://generativelanguage.googleapis.com/')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            candidates: [{ content: { parts: [{ text: 'Here is a balanced meal idea.' }] } }]
          })
        });
      }
      return originalFetch(url, options);
    });
    vi.stubGlobal('fetch', fetchMock);

    const response = await fetch(`${origin}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Suggest food for weight loss.',
        history: [{ role: 'user', content: 'I prefer vegetarian meals.' }],
        context: { profile: { goal: 'lose weight' } },
        image: { base64: 'Zm9vZA==', mediaType: 'image/jpeg', fileName: 'meal.jpg' }
      })
    });
    const body = await response.json();
    const [url, options] = fetchMock.mock.calls.find(([requestUrl]) =>
      String(requestUrl).startsWith('https://generativelanguage.googleapis.com/')
    );
    const requestBody = JSON.parse(options.body);

    expect(response.status).toBe(200);
    expect(body).toEqual({ reply: 'Here is a balanced meal idea.', source: 'google_gemini' });
    expect(url).toContain('/models/gemini-3.5-flash-lite:generateContent');
    expect(options.headers['x-goog-api-key']).toBe('test-gemini-key');
    expect(requestBody.generationConfig).toEqual({ maxOutputTokens: 900 });
    expect(requestBody.systemInstruction.parts[0].text).toContain('lose weight');
    expect(requestBody.contents[0]).toEqual({
      role: 'user',
      parts: [{ text: 'I prefer vegetarian meals.' }]
    });
    expect(requestBody.contents[1].parts[0].inlineData).toEqual({
      mimeType: 'image/jpeg',
      data: 'Zm9vZA=='
    });
  });

  it('gives urgent guidance for red-flag symptoms', async () => {
    const response = await fetch(`${origin}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'I have chest pain during exercise.' })
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.reply).toContain('urgent medical help');
  });

  it('requires authentication to retrieve chat history', async () => {
    const response = await fetch(`${origin}/api/chat/history`);

    expect(response.status).toBe(401);
    expect(query).not.toHaveBeenCalled();
  });

  it('returns only the authenticated user chat history', async () => {
    query.mockResolvedValueOnce([[
      { user_message: 'Hello', assistant_message: 'Hi there.' }
    ]]);
    const response = await fetch(`${origin}/api/chat/history`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.messages).toEqual([
      { role: 'user', content: 'Hello' },
      { role: 'assistant', content: 'Hi there.' }
    ]);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('WHERE user_id = ?'), [42]);
  });
});
