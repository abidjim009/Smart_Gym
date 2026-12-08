import { store } from './store.js';

const configuredApi = String(window.SMART_GYM_API || '').trim().replace(/\/+$/, '');
const API_BASE = configuredApi
  ? (configuredApi.endsWith('/api') ? configuredApi : `${configuredApi}/api`)
  : (window.location.port === '4000' ? `${window.location.origin}/api` : 'http://localhost:4000/api');
const $ = (id) => document.getElementById(id);
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#039;' }[char]));
const dateText = (value) => value ? new Date(value).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
const money = (value) => `${Number(value || 0).toFixed(2)} ${store.state.user?.units === 'lb' ? 'USD' : 'USD'}`;
let loaded = false;
let dues = [];

async function api(path, options = {}) {
  if (!store.state.token || store.state.user?.role !== 'member') return null;
  try {
    const response = await fetch(`${API_BASE}${path}`, { ...options, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${store.state.token}`, ...(options.headers || {}) } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Unable to load gym membership data.');
    return data;
  } catch (error) {
    if (options.method) throw error;
    return null;
  }
}

function statusPill(status) {
  const value = String(status || 'unknown').replace('_', ' ');
  const kind = ['paid', 'active', 'resolved'].includes(status) ? 'good' : ['overdue', 'urgent', 'rejected'].includes(status) ? 'warn' : '';
  return `<span class="member-pill ${kind}">${escapeHtml(value)}</span>`;
}

function renderFees(data) {
  dues = data?.dues || [];
  const next = dues.find((due) => Number(due.amount) > Number(due.paidAmount || 0));
  $('member-next-due').textContent = next ? dateText(next.dueMonth) : 'Clear';
  $('member-next-due-status').textContent = next ? `${money(Number(next.amount) - Number(next.paidAmount || 0))} remaining` : 'No outstanding dues';
  $('member-outstanding').textContent = money(dues.reduce((sum, due) => sum + Math.max(0, Number(due.amount) - Number(due.paidAmount || 0)), 0));
  $('member-extension-due').innerHTML = `<option value="">Select an unpaid due</option>${dues.filter((due) => ['unpaid', 'overdue'].includes(due.status)).map((due) => `<option value="${due.id}">${dateText(due.dueMonth)} · ${money(Number(due.amount) - Number(due.paidAmount || 0))}</option>`).join('')}`;
  $('member-fees-table').innerHTML = dues.length ? `<table class="member-table"><thead><tr><th>Month</th><th>Amount</th><th>Deadline</th><th>Status</th></tr></thead><tbody>${dues.map((due) => `<tr><td><strong>${dateText(due.dueMonth)}</strong></td><td>${money(due.amount)}<br><small class="text-[#4F5C5E]">Paid ${money(due.paidAmount)}</small></td><td>${dateText(due.dueDate)}</td><td>${statusPill(due.status)}</td></tr>`).join('')}</tbody></table>` : '<div class="member-empty">Your monthly ledger will appear after the Gym Admin activates a membership plan.</div>';
}

function renderIssues(data) {
  const issues = data?.issues || [];
  $('member-issues-list').innerHTML = issues.length ? issues.map((issue) => `<div class="member-list-item"><div><strong>#${issue.id} · ${escapeHtml(issue.title)}</strong><small>${escapeHtml(issue.category)} · ${escapeHtml(issue.location)} · Submitted ${dateText(issue.createdAt)}${issue.assigneeName ? ` · Assigned to ${escapeHtml(issue.assigneeName)}` : ''}</small></div>${statusPill(issue.status)}</div>`).join('') : '<div class="member-empty">No issue reports yet. Use the form above when something on the gym floor needs attention.</div>';
}

function renderAttendance(data) {
  const rows = data?.attendance || [];
  $('member-checkins').textContent = rows.filter((row) => new Date(row.checkedInAt).getMonth() === new Date().getMonth()).length;
  $('member-attendance-list').innerHTML = rows.length ? rows.slice(0, 6).map((row) => `<div class="member-list-item"><div><strong>${dateText(row.checkedInAt)}</strong><small>Checked in ${new Date(row.checkedInAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</small></div><span class="member-pill good">${row.checkedOutAt ? 'Complete visit' : 'On floor'}</span></div>`).join('') : '<div class="member-empty">No attendance records have been recorded yet.</div>';
}

function renderNotifications(data) {
  const rows = data?.notifications || [];
  $('member-notifications-list').innerHTML = rows.length ? rows.slice(0, 5).map((row) => `<div class="member-list-item"><div><strong>${escapeHtml(row.title)}</strong><small>${escapeHtml(row.body)} · ${dateText(row.created_at)}</small></div>${row.is_read ? '' : '<span class="member-pill">New</span>'}</div>`).join('') : '<div class="member-empty">You are all caught up. New gym updates will appear here.</div>';
}

export async function loadMemberPortal(force = false) {
  if (!force && loaded) return;
  if (!store.state.token || store.state.user?.role !== 'member') return;
  loaded = true;
  const [summary, fees, issues, attendance, notifications] = await Promise.all([
    api('/gym/member/summary'), api('/gym/member/fees'), api('/gym/member/issues'), api('/gym/member/attendance'), api('/me/notifications')
  ]);
  if (summary) {
    $('member-plan-name').textContent = summary.membership?.planName || 'No active plan';
    $('member-plan-status').textContent = summary.membership ? `${summary.membership.status} · ends ${dateText(summary.membership.endsOn)}` : 'Ask the front desk to enroll you';
    $('member-checkins').textContent = summary.checkInsToday || 0;
    $('member-trainer-name').textContent = summary.trainer?.trainerName || 'Trainer not assigned';
    $('member-trainer-copy').textContent = summary.trainer ? `${summary.trainer.trainerEmail} · your coaching contact` : 'An admin can assign a trainer from the Gym Portal.';
  }
  if (fees) renderFees(fees); else { $('member-fees-table').innerHTML = '<div class="member-empty">Sign in with a synced member account to view fees and payments.</div>'; }
  if (issues) renderIssues(issues); else $('member-issues-list').innerHTML = '<div class="member-empty">Issue tracking is available for synced member accounts.</div>';
  if (attendance) renderAttendance(attendance); else $('member-attendance-list').innerHTML = '<div class="member-empty">Attendance will appear after your first recorded check-in.</div>';
  renderNotifications(notifications);
}

$('member-issue-form')?.addEventListener('submit', async (event) => {
  event.preventDefault();
  try { const body = Object.fromEntries(new FormData(event.target).entries()); const result = await api('/gym/issues', { method: 'POST', body: JSON.stringify(body) }); event.target.reset(); await loadMemberPortal(true); window.alert(`Issue report #${result.issueId} submitted.`); } catch (error) { window.alert(error.message); }
});

$('member-extension-form')?.addEventListener('submit', async (event) => {
  event.preventDefault();
  try { const body = Object.fromEntries(new FormData(event.target).entries()); await api('/gym/member/fee-extensions', { method: 'POST', body: JSON.stringify(body) }); event.target.reset(); window.alert('Extension request sent to the Gym Admin.'); } catch (error) { window.alert(error.message); }
});

document.querySelectorAll('#app-taskbar [data-tab="membership"]').forEach((button) => button.addEventListener('click', () => loadMemberPortal()));
loadMemberPortal();
