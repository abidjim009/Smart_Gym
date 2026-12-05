import { generateLocalFallbackReply } from './chat-fallback.mjs';
import { store } from './store.js';

const isLoopbackHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
const API_BASE = window.location.protocol === 'file:' || (isLoopbackHost && window.location.port !== '4000')
  ? 'http://localhost:4000/api'
  : `${window.location.origin}/api`;
const CHAT_STORAGE_KEY = 'smart_gym_ai_chat_history_v1';

const FOOD_DB_PER_100G = [
  { keys: ['chicken breast', 'grilled chicken', 'chicken'], name: 'Chicken Breast (Cooked)', kcal: 165, protein: 31, carbs: 0, fat: 3.6 },
  { keys: ['lean beef', 'beef', 'steak'], name: 'Lean Beef (Cooked)', kcal: 250, protein: 26, carbs: 0, fat: 15 },
  { keys: ['fish', 'salmon', 'tilapia', 'rohu', 'hilsa', 'hilsha'], name: 'Fish Fillet (Cooked)', kcal: 185, protein: 22, carbs: 0, fat: 10.5 },
  { keys: ['egg white', 'egg whites'], name: 'Egg Whites', kcal: 52, protein: 10.9, carbs: 0.7, fat: 0.2 },
  { keys: ['egg', 'eggs', 'omelet', 'omelette', 'boiled egg'], name: 'Whole Eggs', kcal: 143, protein: 12.6, carbs: 0.7, fat: 9.5 },
  { keys: ['rice', 'jasmine rice', 'basmati', 'white rice'], name: 'Cooked White Rice', kcal: 130, protein: 2.7, carbs: 28.2, fat: 0.3 },
  { keys: ['brown rice'], name: 'Cooked Brown Rice', kcal: 112, protein: 2.6, carbs: 23.5, fat: 0.9 },
  { keys: ['biryani', 'khichuri'], name: 'Chicken Biryani / Khichuri', kcal: 165, protein: 9.5, carbs: 21, fat: 4.8 },
  { keys: ['dal', 'lentil', 'lentils'], name: 'Cooked Lentils (Dal)', kcal: 116, protein: 9, carbs: 20.1, fat: 0.4 },
  { keys: ['chickpea', 'chickpeas', 'chana'], name: 'Cooked Chickpeas', kcal: 164, protein: 8.9, carbs: 27.4, fat: 2.6 },
  { keys: ['black beans', 'beans'], name: 'Cooked Black Beans', kcal: 132, protein: 8.9, carbs: 23.7, fat: 0.5 },
  { keys: ['paneer', 'cottage cheese'], name: 'Paneer / Cottage Cheese', kcal: 265, protein: 18.3, carbs: 1.2, fat: 20.8 },
  { keys: ['tofu'], name: 'Firm Tofu', kcal: 144, protein: 17.3, carbs: 2.8, fat: 8.7 },
  { keys: ['soya', 'soy chunks', 'soybean'], name: 'Soya Chunks (Dry)', kcal: 345, protein: 52, carbs: 33, fat: 0.5 },
  { keys: ['oats', 'oatmeal'], name: 'Rolled Oats (Dry)', kcal: 389, protein: 16.9, carbs: 66.3, fat: 6.9 },
  { keys: ['quinoa'], name: 'Cooked Quinoa', kcal: 120, protein: 4.4, carbs: 21.3, fat: 1.9 },
  { keys: ['banana'], name: 'Banana', kcal: 89, protein: 1.1, carbs: 22.8, fat: 0.3 },
  { keys: ['apple'], name: 'Apple', kcal: 52, protein: 0.3, carbs: 13.8, fat: 0.2 },
  { keys: ['orange'], name: 'Orange', kcal: 47, protein: 0.9, carbs: 11.8, fat: 0.1 },
  { keys: ['berries', 'strawberry', 'blueberry'], name: 'Mixed Berries', kcal: 57, protein: 0.7, carbs: 14, fat: 0.3 },
  { keys: ['yogurt', 'curd', 'greek yogurt'], name: 'Greek Yogurt / Curd', kcal: 97, protein: 9, carbs: 3.6, fat: 5 },
  { keys: ['milk'], name: 'Whole Milk', kcal: 61, protein: 3.2, carbs: 4.8, fat: 3.3 },
  { keys: ['whey', 'protein shake', 'isolate'], name: 'Whey Protein Powder', kcal: 380, protein: 78, carbs: 8, fat: 4.5 },
  { keys: ['peanut butter'], name: 'Peanut Butter', kcal: 588, protein: 25, carbs: 20, fat: 50 },
  { keys: ['peanuts', 'nuts', 'almonds'], name: 'Peanuts / Almonds', kcal: 575, protein: 23, carbs: 20, fat: 49 },
  { keys: ['roti', 'chapati', 'whole wheat bread', 'bread', 'toast'], name: 'Whole Wheat Roti / Bread', kcal: 264, protein: 9, carbs: 49, fat: 3.2 },
  { keys: ['pasta'], name: 'Cooked Whole Wheat Pasta', kcal: 149, protein: 5.9, carbs: 30.6, fat: 1.4 },
  { keys: ['potato', 'sweet potato'], name: 'Potato / Sweet Potato', kcal: 86, protein: 1.6, carbs: 20.1, fat: 0.1 },
  { keys: ['avocado'], name: 'Avocado', kcal: 160, protein: 2, carbs: 8.5, fat: 14.7 },
  { keys: ['olive oil'], name: 'Olive Oil', kcal: 884, protein: 0, carbs: 0, fat: 100 },
  { keys: ['broccoli'], name: 'Broccoli', kcal: 35, protein: 2.4, carbs: 7.2, fat: 0.4 },
  { keys: ['spinach'], name: 'Spinach', kcal: 23, protein: 2.9, carbs: 3.6, fat: 0.4 },
  { keys: ['mixed vegetables', 'vegetables'], name: 'Mixed Vegetables', kcal: 65, protein: 3, carbs: 12, fat: 0.5 },
  { keys: ['carrots'], name: 'Carrots', kcal: 41, protein: 0.9, carbs: 9.6, fat: 0.2 },
  { keys: ['bell pepper', 'peppers'], name: 'Bell Peppers', kcal: 31, protein: 1, carbs: 6, fat: 0.3 },
  { keys: ['cucumber'], name: 'Cucumber', kcal: 15, protein: 0.7, carbs: 3.6, fat: 0.1 },
  { keys: ['tomato', 'tomatoes'], name: 'Tomatoes', kcal: 18, protein: 0.9, carbs: 3.9, fat: 0.2 }
];

let chatHistory = getAuthToken() ? [] : JSON.parse(localStorage.getItem(CHAT_STORAGE_KEY) || '[]');
let pendingImage = null;
let chatHistoryReady = Promise.resolve();
let chatOwnerToken = getAuthToken() || null;
let chatRequestPending = false;

function getAuthToken() {
  return store.state.token || localStorage.getItem('token') || localStorage.getItem('sg_token');
}

function gatherContext() {
  const isNutrition = window.location.pathname.includes('nutrition.html');
  const landing = document.getElementById('landing-page');
  const activeTabBtn = document.querySelector('#app-taskbar [data-tab].active, #app-taskbar [data-tab][aria-selected="true"], #app-taskbar [data-tab].bg-\\[\\#4A9DAE\\]');
  let profile = {};
  let nutritionPlan = {};
  try {
    profile = JSON.parse(localStorage.getItem('smart_gym_profile') || '{}');
    nutritionPlan = JSON.parse(localStorage.getItem('smart_gym_nutrition_plan_v1') || '{}');
  } catch {}

  const repCount = document.getElementById('coach-rep-count')?.textContent?.trim();
  const lastScore = document.getElementById('coach-last-score')?.textContent?.trim();
  const riskProb = document.getElementById('fatigue-risk-prob')?.textContent?.trim();
  const riskLevel = document.getElementById('fatigue-risk-title')?.textContent?.trim();

  return {
    page: isNutrition ? 'nutrition.html' : (landing && !landing.classList.contains('hidden') ? 'landing' : 'workspace'),
    activeTab: isNutrition ? 'nutrition' : (activeTabBtn?.dataset?.tab || 'today'),
    profile,
    limitations: Array.from(document.querySelectorAll('.prof-lim-check:checked')).map((element) => element.value),
    nutritionTargets: nutritionPlan.targets || {},
    coachReport: repCount ? { reps: repCount, lastScore } : {},
    fatigueForecast: riskProb && riskProb !== '—' ? { riskLevel, deloadRiskProbability: riskProb } : {},
    workoutSummary: document.getElementById('today-content')?.innerText?.slice(0, 450) || ''
  };
}

function escapeHtml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function formatMarkdown(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong class="font-bold text-[#091315]">$1</strong>')
    .replace(/\n/g, '<br>');
}

function persistChat() {
  if (!getAuthToken()) {
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(chatHistory.slice(-16)));
  }
}

function setDrawerLayout(drawer, inline) {
  const floatingClasses = ['fixed', 'bottom-20', 'right-4', 'sm:right-5', 'z-50', 'w-[calc(100vw-2rem)]', 'sm:w-[400px]', 'max-h-[78vh]'];
  drawer.classList.remove(...floatingClasses);
  if (inline) {
    drawer.style.position = 'relative';
    drawer.style.width = '100%';
    drawer.style.maxWidth = '36rem';
    drawer.style.maxHeight = '70vh';
    drawer.style.marginTop = '1rem';
  } else {
    drawer.removeAttribute('style');
    drawer.classList.add(...floatingClasses);
  }
}

async function loadSavedChatHistory() {
  const token = getAuthToken();
  if (!token) return;
  try {
    const response = await fetch(`${API_BASE}/chat/history`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) {
      if (response.status !== 401) throw new Error(`Chat history request failed (${response.status}).`);
      return;
    }
    const data = await response.json();
    chatHistory = data.messages || [];
    persistChat();
    syncChatViews();
  } catch (error) {
    console.error('Unable to load saved chat history.', error);
  }
}

async function clearChatHistory() {
  syncChatViews();
  await chatHistoryReady;
  const token = getAuthToken();
  if (token) {
    const response = await fetch(`${API_BASE}/chat/history`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) throw new Error(`Chat history could not be cleared (${response.status}).`);
  }
  chatHistory = [];
  persistChat();
  syncChatViews();
}

function estimateLocalFoodNutrition(text) {
  const combined = text.toLowerCase();
  const matches = [];

  for (const food of FOOD_DB_PER_100G) {
    if (food.name === 'Whole Eggs' && /\begg whites?\b/i.test(combined)) continue;
    if (food.name === 'Cooked White Rice' && /\bbrown rice\b/i.test(combined) && !/\bwhite rice\b/i.test(combined)) continue;
    if (food.name === 'Potato / Sweet Potato' && /\bsweet potato\b/i.test(combined) && !/\bpotato\b/i.test(combined)) continue;
    if (!food.keys.some((key) => new RegExp(`\\b${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(combined))) continue;
    let grams = null;
    for (const key of food.keys) {
      const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const before = combined.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(kg|kilograms?|g|gm|grams?)\\s+(?:(?:cooked|raw|grilled|boiled|baked|steamed|roasted|dry)\\s+)*(?:of\\s+)?\\b${escaped}\\b`, 'i'));
      const after = combined.match(new RegExp(`\\b${escaped}\\b\\s*(?:[:\\-])?\\s*(\\d+(?:\\.\\d+)?)\\s*(kg|kilograms?|g|gm|grams?)\\b`, 'i'));
      const match = before || after;
      if (match) {
        grams = Number(match[1]) * (match[2].toLowerCase().startsWith('k') ? 1000 : 1);
        break;
      }
    }
    if (!grams || grams > 2000) return null;
    const factor = grams / 100;
    matches.push({
      name: food.name,
      grams,
      per100Protein: food.protein,
      kcal: Math.round(food.kcal * factor),
      protein: Number((food.protein * factor).toFixed(1)),
      carbs: Number((food.carbs * factor).toFixed(1)),
      fat: Number((food.fat * factor).toFixed(1))
    });
  }

  if (!matches.length) return null;
  const totals = matches.reduce((sum, item) => ({
    grams: sum.grams + item.grams,
    kcal: sum.kcal + item.kcal,
    protein: Number((sum.protein + item.protein).toFixed(1)),
    carbs: Number((sum.carbs + item.carbs).toFixed(1)),
    fat: Number((sum.fat + item.fat).toFixed(1))
  }), { grams: 0, kcal: 0, protein: 0, carbs: 0, fat: 0 });

  return [
    `**Estimated Food Nutrition (${totals.grams} g total):**`,
    ...matches.map((item) =>
      `- **${item.name} (${item.grams} g):** ${item.kcal} kcal | ${item.protein} g protein (${item.per100Protein} g/100 g) | ${item.carbs} g carbs | ${item.fat} g fat`
    ),
    '',
    `**Meal Total:** ${totals.kcal} kcal | ${totals.protein} g protein | ${totals.carbs} g carbs | ${totals.fat} g fat`,
    '',
    'These are approximate database estimates; cooking method and ingredients can change the totals.'
  ].join('\n');
}

async function compressImage(file) {
  const reader = new FileReader();
  const dataUrl = await new Promise((resolve, reject) => {
    reader.onerror = reject;
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
  const image = new Image();
  await new Promise((resolve, reject) => {
    image.onerror = reject;
    image.onload = resolve;
    image.src = dataUrl;
  });
  const maxDimension = 900;
  const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  const previewUrl = canvas.toDataURL('image/jpeg', 0.82);
  return {
    base64: previewUrl.split(',')[1],
    mediaType: 'image/jpeg',
    fileName: file.name || 'food-photo.jpg',
    previewUrl
  };
}

function renderMessages(container) {
  if (!container) return;
  if (!chatHistory.length) {
    container.innerHTML = '<div class="p-3.5 rounded-2xl bg-[#EAE4D4] border border-[#D5CDB6] text-xs text-[#2B3A3D] leading-relaxed"><strong class="text-[#091315] block mb-1">Hi! I’m your Smart Gym fitness assistant.</strong>Tell me what you’re working on—workouts, exercise alternatives, recovery, form, or nutrition—and I’ll tailor suggestions to the information you share.</div>';
    return;
  }
  container.innerHTML = chatHistory.map((message) => message.role === 'user'
    ? `<div class="flex flex-col items-end"><div class="max-w-[86%] rounded-2xl rounded-br-sm bg-[#4A9DAE] text-[#F6F2E8] px-3.5 py-2.5 text-xs leading-relaxed">${message.imageUrl ? `<img src="${message.imageUrl}" alt="Uploaded food" class="max-h-32 rounded-xl mb-2 border border-[#F6F2E8]/40 object-cover">` : ''}<span>${escapeHtml(message.content)}</span></div></div>`
    : `<div class="flex flex-col items-start"><div class="max-w-[90%] rounded-2xl rounded-bl-sm bg-[#EAE4D4] border border-[#D5CDB6] text-[#2B3A3D] px-3.5 py-2.5 text-xs leading-relaxed">${formatMarkdown(message.content)}</div></div>`
  ).join('');
  container.scrollTop = container.scrollHeight;
}

function syncChatViews() {
  const token = getAuthToken() || null;
  if (token !== chatOwnerToken) {
    chatOwnerToken = token;
    chatHistory = token ? [] : JSON.parse(localStorage.getItem(CHAT_STORAGE_KEY) || '[]');
    if (token) chatHistoryReady = loadSavedChatHistory();
  }
  renderMessages(document.getElementById('sg-drawer-messages'));
}

function updateImagePreviews() {
  for (const id of ['sg-drawer-img-preview']) {
    const element = document.getElementById(id);
    if (!element) continue;
    if (!pendingImage) {
      element.classList.add('hidden');
      element.innerHTML = '';
      continue;
    }
    element.classList.remove('hidden');
    element.innerHTML = `<div class="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#EAE4D4] border border-[#4A9DAE] text-xs"><div class="flex items-center gap-2 min-w-0"><img src="${pendingImage.previewUrl}" alt="Food preview" class="w-10 h-10 rounded-lg object-cover border border-[#D5CDB6]"><span class="truncate text-[#091315] font-medium">${escapeHtml(pendingImage.fileName)}</span></div><button type="button" data-clear-food-img class="px-2 py-1 text-rose-800 rounded-lg font-bold">X</button></div>`;
  }
}

function setChatBusy(busy) {
  chatRequestPending = busy;
  for (const element of [
    document.getElementById('sg-drawer-input'),
    document.querySelector('#sg-drawer-form button[type="submit"]'),
    document.getElementById('sg-chat-clear')
  ]) {
    if (element) element.disabled = busy;
  }
  const status = document.getElementById('sg-chat-status');
  if (status) status.textContent = busy ? 'Thinking…' : '';
}

async function sendChatMessage(rawText) {
  if (chatRequestPending) return;
  setChatBusy(true);
  syncChatViews();
  await chatHistoryReady;
  const text = String(rawText || '').trim();
  if (!text && !pendingImage) {
    setChatBusy(false);
    return;
  }
  const imageSnapshot = pendingImage ? { ...pendingImage } : null;
  chatHistory.push({
    role: 'user',
    content: text || `Analyze food photo (${imageSnapshot.fileName})`,
    imageUrl: imageSnapshot?.previewUrl || null
  });
  pendingImage = null;
  updateImagePreviews();
  persistChat();
  syncChatViews();

  const localEstimate = estimateLocalFoodNutrition(text);
  let requestError = null;
  let authenticationRequired = false;
  try {
    const response = await fetch(`${API_BASE}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {})
      },
      body: JSON.stringify({
        message: text,
        context: gatherContext(),
        image: imageSnapshot ? {
          base64: imageSnapshot.base64,
          mediaType: imageSnapshot.mediaType,
          fileName: imageSnapshot.fileName
        } : null,
        history: chatHistory.slice(0, -1).slice(-6).map(({ role, content }) => ({ role, content }))
      })
    });
    if (response.ok) {
      const data = await response.json();
      const isLocalReply = data.source === 'smart_local_assistant';
      const reply = data.source !== 'anthropic_claude_vision' &&
        data.source !== 'google_gemini' &&
        localEstimate
        ? localEstimate
        : data.reply;
      chatHistory.push({
        role: 'assistant',
        content: `${reply}${isLocalReply ? '\n\nAI chat is not configured on this server yet. Add GEMINI_API_KEY to backend/.env and restart the backend to enable Gemini replies.' : ''}`
      });
      persistChat();
      syncChatViews();
      setChatBusy(false);
      return;
    }
    const data = await response.json().catch(() => ({}));
    authenticationRequired = response.status === 401;
    throw new Error(data.error || `Chat request failed (${response.status}).`);
  } catch (error) {
    requestError = error;
    console.error('Unable to complete or save chat request.', error);
  }

  let fallback = localEstimate || generateLocalFallbackReply(text, gatherContext(), imageSnapshot);
  if (requestError) {
    if (authenticationRequired) {
      fallback += getAuthToken()
        ? '\n\nYour login session may have expired. Sign in again to sync this conversation.'
        : '\n\nI answered with the offline coach while the chat service was unavailable.';
    } else {
      fallback += `\n\nI couldn't reach the chat service: ${requestError.message}`;
      if (getAuthToken()) fallback += ' It could not be saved to your account.';
    }
  }
  chatHistory.push({ role: 'assistant', content: fallback });
  persistChat();
  syncChatViews();
  setChatBusy(false);
}

export function openChatbotWithPrompt(prompt = '') {
  const drawer = document.getElementById('sg-chatbot-drawer');
  const inlineHost = document.getElementById('sg-chatbot-inline-host');
  const landingPage = document.getElementById('landing-page');
  const showInline = inlineHost && landingPage && !landingPage.classList.contains('hidden');
  if (showInline) {
    inlineHost.appendChild(drawer);
    inlineHost.classList.remove('hidden');
    setDrawerLayout(drawer, true);
    document.getElementById('sg-chatbot-fab')?.classList.add('hidden');
  } else if (drawer.parentElement?.id === 'sg-chatbot-inline-host') {
    const root = document.getElementById('sg-chatbot-root');
    root?.appendChild(drawer);
    inlineHost.classList.add('hidden');
    setDrawerLayout(drawer, false);
    document.getElementById('sg-chatbot-fab')?.classList.remove('hidden');
  }
  drawer?.classList.remove('hidden');
  document.getElementById('sg-chatbot-fab')?.setAttribute('aria-expanded', 'true');
  document.querySelectorAll('[data-open-chatbot]').forEach((button) => button.setAttribute('aria-expanded', 'true'));
  document.getElementById('sg-drawer-input')?.focus();
  syncChatViews();
  if (prompt) sendChatMessage(prompt);
}

function mountFloatingDrawer() {
  if (document.getElementById('sg-chatbot-root')) return;
  const root = document.createElement('div');
  root.id = 'sg-chatbot-root';
  root.innerHTML = `
    <button id="sg-chatbot-fab" type="button" aria-label="Open Smart Gym AI Coach" aria-controls="sg-chatbot-drawer" aria-expanded="false" class="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#091315] hover:bg-[#14262A] text-[#F6F2E8] border border-[#4A9DAE] shadow-xl transition">
      <span class="w-2.5 h-2.5 rounded-full bg-[#4A9DAE] animate-pulse"></span><span class="font-display text-xs sm:text-sm font-bold uppercase tracking-wider">Smart AI Coach</span>
    </button>
    <aside id="sg-chatbot-drawer" class="hidden fixed bottom-20 right-4 sm:right-5 z-50 w-[calc(100vw-2rem)] sm:w-[400px] max-h-[78vh] flex flex-col bg-[#F6F2E8] text-[#091315] border border-[#D5CDB6] rounded-3xl shadow-2xl overflow-hidden">
      <div class="px-4 py-3.5 bg-[#091315] text-[#F6F2E8] flex items-center justify-between">
        <div><span class="font-display text-[11px] uppercase tracking-widest text-[#4A9DAE] font-bold block">Smart Gym Assistant</span><h3 class="font-display text-base font-bold uppercase tracking-wide">AI Coach &amp; Food Scanner</h3></div>
        <div class="flex items-center gap-1.5"><button id="sg-chat-clear" type="button" class="text-[11px] px-2.5 py-1 rounded-lg bg-[#1A292C] text-[#C4BBA2]">Clear</button><button id="sg-chat-close" type="button" class="px-2.5 py-1 rounded-lg text-[#F6F2E8]">X</button></div>
      </div>
      <div class="px-3.5 py-2 bg-[#EAE4D4] border-b border-[#D5CDB6] flex gap-1.5 overflow-x-auto text-[11px] font-semibold">
        <button type="button" data-chat-prompt="Swap today's exercises for knee-safe alternatives" class="px-2.5 py-1 rounded-lg bg-[#F6F2E8] border border-[#D5CDB6] whitespace-nowrap">Knee-Safe Swap</button>
        <button type="button" data-chat-prompt="Shorten today's workout to 15 min" class="px-2.5 py-1 rounded-lg bg-[#F6F2E8] border border-[#D5CDB6] whitespace-nowrap">15-Min Express</button>
        <button type="button" data-chat-prompt="Suggest high-protein meal swaps for my targets" class="px-2.5 py-1 rounded-lg bg-[#F6F2E8] border border-[#D5CDB6] whitespace-nowrap">Meal Swaps</button>
        <button type="button" data-chat-prompt="200g chicken breast and 150g cooked rice nutrition" class="px-2.5 py-1 rounded-lg bg-[#F6F2E8] border border-[#D5CDB6] whitespace-nowrap">Gram Check</button>
      </div>
      <div id="sg-drawer-messages" class="p-4 space-y-3 overflow-y-auto flex-1 min-h-[230px] max-h-[380px]"></div>
      <div id="sg-chat-status" class="px-4 pb-2 text-xs text-[#4F5C5E]" role="status" aria-live="polite"></div>
      <div id="sg-drawer-img-preview" class="hidden px-3.5 pb-2"></div>
      <form id="sg-drawer-form" class="p-3 bg-[#EAE4D4] border-t border-[#D5CDB6] flex items-center gap-2">
        <label for="sg-drawer-photo-input" aria-label="Upload food photo" class="cursor-pointer w-10 h-10 flex items-center justify-center text-[#2A6B7A] hover:text-[#091315] shrink-0">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="w-6 h-6">
            <path d="M4 7h3l1.5-2h7L17 7h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z"></path>
            <circle cx="12" cy="13" r="3.5"></circle>
          </svg>
        </label>
        <input id="sg-drawer-photo-input" type="file" accept="image/*" capture="environment" class="hidden">
        <input id="sg-drawer-input" type="text" autocomplete="off" placeholder="Ask or type food + grams..." class="flex-1 min-h-[40px] bg-[#F6F2E8] border border-[#D5CDB6] rounded-xl px-3 text-xs text-[#091315]">
        <button type="submit" class="min-h-[40px] px-3.5 rounded-xl bg-[#4A9DAE] text-[#F6F2E8] text-xs font-bold">Send</button>
      </form>
    </aside>`;
  document.body.appendChild(root);
  document.getElementById('sg-chatbot-fab').addEventListener('click', () => {
    const drawer = document.getElementById('sg-chatbot-drawer');
    const isOpen = drawer.classList.toggle('hidden') === false;
    document.getElementById('sg-chatbot-fab').setAttribute('aria-expanded', String(isOpen));
    const inlineHost = document.getElementById('sg-chatbot-inline-host');
    if (inlineHost?.contains(drawer)) {
      inlineHost.classList.toggle('hidden', !isOpen);
      document.getElementById('sg-chatbot-fab').classList.toggle('hidden', isOpen);
    }
    syncChatViews();
  });
  document.getElementById('sg-chat-close').addEventListener('click', () => {
    const drawer = document.getElementById('sg-chatbot-drawer');
    const fab = document.getElementById('sg-chatbot-fab');
    drawer.classList.add('hidden');
    fab.setAttribute('aria-expanded', 'false');
    fab.classList.remove('hidden');
    document.getElementById('sg-chatbot-inline-host')?.classList.add('hidden');
    document.querySelectorAll('[data-open-chatbot]').forEach((button) => button.setAttribute('aria-expanded', 'false'));
  });
  document.getElementById('sg-chat-clear').addEventListener('click', async () => {
    try {
      await clearChatHistory();
    } catch (error) {
      console.error('Unable to clear chat history.', error);
      window.alert('Saved chat history could not be cleared. Please try again.');
    }
  });
  document.getElementById('sg-drawer-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = document.getElementById('sg-drawer-input');
    const value = input.value;
    input.value = '';
    sendChatMessage(value);
  });
  document.getElementById('sg-drawer-photo-input').addEventListener('change', async (event) => {
    if (!event.target.files?.[0]) return;
    pendingImage = await compressImage(event.target.files[0]);
    updateImagePreviews();
    event.target.value = '';
  });
  syncChatViews();

  const landingPage = document.getElementById('landing-page');
  const inlineHost = document.getElementById('sg-chatbot-inline-host');
  if (landingPage && inlineHost) {
    new MutationObserver(() => {
      const drawer = document.getElementById('sg-chatbot-drawer');
      if (landingPage.classList.contains('hidden') && inlineHost.contains(drawer)) {
        root.appendChild(drawer);
        inlineHost.classList.add('hidden');
        setDrawerLayout(drawer, false);
        document.getElementById('sg-chatbot-fab').classList.remove('hidden');
      }
    }).observe(landingPage, { attributes: true, attributeFilter: ['class'] });
  }
}

function attachContextualTriggers() {
  document.querySelectorAll('[data-open-chatbot]').forEach((button) => {
    button.addEventListener('click', () => openChatbotWithPrompt('', button));
  });

  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-clear-food-img]')) {
      pendingImage = null;
      updateImagePreviews();
      return;
    }
    const button = event.target.closest('[data-chat-prompt]');
    if (!button || button.matches('[data-open-chatbot]')) return;
    const prompt = button.getAttribute('data-chat-prompt');
    openChatbotWithPrompt(prompt);
  });

  const inject = () => {
    for (const id of ['today-content', 'plan-content']) {
      const host = document.getElementById(id);
      if (host?.children.length && !host.querySelector('.sg-ai-quickbar')) {
        const bar = document.createElement('div');
        bar.className = 'sg-ai-quickbar mb-4 p-3 rounded-2xl bg-[#E4EFF1] border border-[#B7D8DF] flex flex-wrap items-center gap-2 text-xs';
        bar.innerHTML = '<span class="font-bold text-[#2A6B7A]">Smart AI Coach:</span><button type="button" data-chat-prompt="Swap my current exercises for knee-safe alternatives" class="px-3 py-1 rounded-xl bg-[#F6F2E8] border border-[#D5CDB6]">Joint-Safe Swap</button><button type="button" data-chat-prompt="Shorten today workout to 15 min" class="px-3 py-1 rounded-xl bg-[#F6F2E8] border border-[#D5CDB6]">15-Min Workout</button>';
        host.prepend(bar);
      }
    }
    const report = document.getElementById('coach-report-box');
    if (report && !report.classList.contains('hidden') && !report.querySelector('.sg-coach-ai-btn')) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'sg-coach-ai-btn mt-3 px-4 py-2 rounded-xl bg-[#4A9DAE] text-[#F6F2E8] text-xs font-bold';
      button.textContent = 'Explain My Form & Symmetry Scores';
      button.setAttribute('data-chat-prompt', 'Explain my Form Coach rep count and symmetry scores and give me posture cues for my next set.');
      report.appendChild(button);
    }
    const progress = document.getElementById('tab-progress');
    if (progress && !progress.querySelector('.sg-fatigue-ai-btn')) {
      const host = document.getElementById('fatigue-result-banner') || progress.firstElementChild;
      if (host) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'sg-fatigue-ai-btn mt-3 px-4 py-2 rounded-xl bg-[#091315] text-[#F6F2E8] text-xs font-bold';
        button.textContent = 'Explain My Deload Forecast';
        button.setAttribute('data-chat-prompt', 'Explain my deload forecast and suggest rest, sleep, and training volume adjustments.');
        host.appendChild(button);
      }
    }
  };
  new MutationObserver(inject).observe(document.body, { childList: true, subtree: true });
  inject();
}

mountFloatingDrawer();
attachContextualTriggers();
chatHistoryReady = loadSavedChatHistory();
window.openChatbotWithPrompt = openChatbotWithPrompt;
