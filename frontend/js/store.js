// Offline localStorage data and backend API synchronization.

const configuredApi = String(window.SMART_GYM_API || '').trim().replace(/\/+$/, '');
const API_BASE = configuredApi
  ? (configuredApi.endsWith('/api') ? configuredApi : `${configuredApi}/api`)
  : (window.location.port === '4000'
    ? `${window.location.origin}/api`
    : 'http://localhost:4000/api');
const isGitHubPagesDemo = window.location.hostname.endsWith('.github.io') && !configuredApi;
const STORAGE_KEY = 'smart_gym_state_v1';
const FITAI_KEY = 'smart_gym_fitwithai_v1';
const LOCAL_ACCOUNT_KEY = 'smart_gym_local_account_v1';
const detectedTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

const defaultState = {
  isAuthenticated: false,
  token: null,
  authProvider: 'guest',
  user: {
    id: null,
    email: 'athlete@smartgym.local',
    username: null,
    role: 'member',
    displayName: 'Athlete',
    units: 'kg',
    language: 'en',
    timeZone: detectedTimeZone,
    birthYear: 2003,
    age: 23
  },
  profile: {
    onboarded: false,
    skippedSetup: false,
    gender: 'male',
    heightCm: 178,
    weightKg: 70,
    goal: 'build_strength',
    experience: 'new',
    equipment: 'none',
    avatarPhoto: null,
    daysPerWeek: 4,
    minutesPerSession: 30
  },
  screening: {
    completed: false,
    riskFlagged: false,
    answers: {},
    completedAt: null
  },
  limitations: [],
  consents: {
    healthData: false,
    cameraOnDevice: false
  },
  dismissedQuickCoachCard: false,
  monthlyPlan: null,
  workoutLogs: [],
  liveSessions: [],
  prescriptionHistory: [],
  bodyMetrics: [],
  reminders: {
    enabled: true,
    time: '18:00',
    quietStart: '22:00',
    quietEnd: '07:00'
  }
};

class Store {
  constructor() {
    this.state = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultState);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(defaultState),
        ...parsed,
        authProvider: parsed.authProvider || (parsed.token ? 'server' : 'guest'),
        user: { ...structuredClone(defaultState.user), ...(parsed.user || {}) },
        profile: { ...structuredClone(defaultState.profile), ...(parsed.profile || {}) },
        screening: { ...structuredClone(defaultState.screening), ...(parsed.screening || {}) }
      };
    } catch {
      return structuredClone(defaultState);
    }
  }

  save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
  }

  syncToFitWithAI() {
    try {
      const existing = JSON.parse(localStorage.getItem(FITAI_KEY) || '{}');
      const goalMap = {
        build_strength: 'Build muscle',
        lose_weight: 'Lose weight',
        move_more: 'Get stronger',
        stay_mobile: 'Stay mobile',
        recover: 'Stay mobile'
      };
      const equipmentMap = { none: 'no_equipment', home_basics: 'dumbbells', full_gym: 'full_gym' };
      localStorage.setItem(
        FITAI_KEY,
        JSON.stringify({
          ...existing,
          gender: this.state.profile.gender || 'male',
          heightCm: Number(this.state.profile.heightCm || 178),
          weightKg: Number(this.state.profile.weightKg || 70),
          age: Number(this.state.user.age || 23),
          daysPerWeek: Number(this.state.profile.daysPerWeek || 4),
          equipment: equipmentMap[this.state.profile.equipment] || 'no_equipment',
          goal: goalMap[this.state.profile.goal] || 'Build muscle'
        })
      );
    } catch {}
  }

  async api(path, options = {}) {
    if (!this.state.token) return null;
    try {
      const res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.state.token}`,
          ...(options.headers || {})
        }
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  async loginOrRegister(mode, payload) {
    if (isGitHubPagesDemo) {
      if (mode === 'register') {
        await this.createLocalAccount(payload);
      } else {
        await this.loginLocalAccount(payload);
      }
      this.enterOfflineDemo({
        ...payload,
        ...(mode === 'login' ? this.localAccountProfile : {}),
        authProvider: 'local'
      });
      return { offline: true, user: this.state.user, profile: this.state.profile };
    }

    let res;
    try {
      res = await fetch(`${API_BASE}/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (cause) {
      const error = new Error(isGitHubPagesDemo
        ? 'Account sync is not configured for this GitHub Pages demo. Use Create Account to continue locally or deploy the backend and set SMART_GYM_API.'
        : 'The account service is unavailable. Start the backend and try again.');
      error.cause = cause;
      throw error;
    }

    const data = await res.json();
    if (!res.ok) {
      const error = new Error(data.error || 'Authentication failed');
      error.status = res.status;
      error.retryAfter = Number(data.retryAfter || res.headers.get('Retry-After') || (res.status === 423 ? 30 : 0));
      throw error;
    }
    this.state.isAuthenticated = true;
    this.state.token = data.token;
    this.state.authProvider = 'server';
    this.state.user = { ...this.state.user, ...data.user };
    if (data.profile) this.state.profile = { ...this.state.profile, ...data.profile, onboarded: true };
    this.save();
    this.syncToFitWithAI();
    await this.syncFromServer();
    return data;
  }

  enterOfflineDemo(payload = {}) {
    this.state.isAuthenticated = true;
    this.state.token = null;
    this.state.authProvider = payload.authProvider || 'guest';
    this.state.user = {
      ...this.state.user,
      displayName: payload.displayName || 'Athlete',
      email: payload.email || 'guest@smartgym.local',
      username: payload.username || null,
      age: Number(payload.age || 23),
      birthYear: new Date().getFullYear() - Number(payload.age || 23),
      units: payload.units || this.state.user.units,
      timeZone: payload.timeZone || this.state.user.timeZone
    };
    this.state.profile = {
      ...this.state.profile,
      onboarded: true,
      gender: payload.gender || 'male',
      heightCm: Number(payload.heightCm || 178),
      weightKg: Number(payload.weightKg || 70),
      goal: payload.goal || 'build_strength',
      equipment: payload.equipment || 'none'
    };
    this.save();
    this.syncToFitWithAI();
  }

  async hashLocalPassword(password) {
    if (!window.crypto?.subtle) throw new Error('Secure local sign in is unavailable in this browser.');
    const bytes = new TextEncoder().encode(password);
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  async createLocalAccount(payload) {
    const username = String(payload.username || '').trim().toLowerCase();
    const email = String(payload.email || '').trim().toLowerCase();
    const existing = JSON.parse(localStorage.getItem(LOCAL_ACCOUNT_KEY) || 'null');
    if (existing && (existing.username === username || existing.email === email)) {
      throw new Error('A local account with that username or email already exists. Sign in instead.');
    }
    const passwordHash = await this.hashLocalPassword(payload.password);
    localStorage.setItem(LOCAL_ACCOUNT_KEY, JSON.stringify({
      username,
      email,
      passwordHash,
      profile: { ...payload, password: undefined }
    }));
    this.localAccountProfile = payload;
  }

  async loginLocalAccount(payload) {
    const account = JSON.parse(localStorage.getItem(LOCAL_ACCOUNT_KEY) || 'null');
    const identifier = String(payload.identifier || '').trim().toLowerCase();
    if (!account || ![account.username, account.email].includes(identifier)) {
      throw new Error('No local account was found for that username or email. Register on this device first.');
    }
    const passwordHash = await this.hashLocalPassword(payload.password);
    if (passwordHash !== account.passwordHash) throw new Error('Invalid username/email or password.');
    this.localAccountProfile = account.profile || {};
  }

  logout() {
    this.state.isAuthenticated = false;
    this.state.token = null;
    this.state.authProvider = 'guest';
    this.save();
  }

  async syncFromServer() {
    const me = await this.api('/me');
    if (me?.user) {
      this.state.user = { ...this.state.user, ...me.user };
      if (me.profile) {
        this.state.profile = { ...this.state.profile, ...me.profile, onboarded: true, skippedSetup: false };
      }
      if (me.limitations) this.state.limitations = me.limitations;
      if (me.screening) this.state.screening = me.screening;
    }
    const plan = await this.api('/plans/current');
    if (plan?.plan) this.state.monthlyPlan = plan.plan;
    await this.syncProgress();
    this.save();
    this.syncToFitWithAI();
  }

  async syncProgress() {
    const progress = await this.api('/workouts/me/progress');
    if (!Array.isArray(progress?.bodyMetrics)) return false;
    this.state.bodyMetrics = progress.bodyMetrics;
    this.save();
    return true;
  }

  exportAllData() {
    return JSON.stringify(this.state, null, 2);
  }

  async deleteAccount() {
    if (this.state.token && this.state.authProvider === 'server') {
      const response = await fetch(`${API_BASE}/me`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${this.state.token}` }
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || 'The server could not delete this account. Please try again.');
      }
    }

    // Local accounts and all account-scoped app data live in this browser.
    // Clear by app prefix so newly added Smart Gym data is included as well.
    for (let index = localStorage.length - 1; index >= 0; index -= 1) {
      const key = localStorage.key(index);
      if (key?.startsWith('smart_gym_')) localStorage.removeItem(key);
    }
    localStorage.removeItem('token');
    localStorage.removeItem('sg_token');
    try {
      sessionStorage.removeItem('smart_gym_active_tab_v1');
    } catch {
      // Session storage may be unavailable in restricted browser contexts.
    }
    this.state = structuredClone(defaultState);
  }
}

export const store = new Store();
