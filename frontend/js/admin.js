const configuredApi = String(window.SMART_GYM_API || '').trim().replace(/\/+$/, '');
const API_BASE = configuredApi
  ? (configuredApi.endsWith('/api') ? configuredApi : `${configuredApi}/api`)
  : (window.location.port === '4000' ? `${window.location.origin}/api` : 'http://localhost:4000/api');
const token = localStorage.getItem('smart_gym_state_v1') ? (() => { try { return JSON.parse(localStorage.getItem('smart_gym_state_v1')).token; } catch { return null; } })() : null;
const state = { plans: [], trainers: [], user: null };
const $ = (id) => document.getElementById(id);

function ensureSrsPanels() {
  const nav = document.querySelector('.sidebar .tabs');
  if (nav && !nav.querySelector('[data-panel="issues"]')) {
    const facilityButton = nav.querySelector('[data-panel="facility"]');
    facilityButton?.insertAdjacentHTML('beforebegin', '<button data-panel="issues">Issue Reports</button><button data-panel="fees">Fees &amp; Dues</button>');
  }
  const facility = $('panel-facility');
  if (facility && !$('panel-issues')) {
    facility.insertAdjacentHTML('beforebegin', `<section id="panel-issues" class="panel"><div class="grid two"><article class="card"><div class="section-head"><div><div class="eyebrow">Maintenance queue</div><h2>Issue reports</h2></div><select id="issue-status-filter" style="max-width:150px"><option value="">All statuses</option><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="rejected">Rejected</option></select></div><div id="issues-table" class="table-wrap"></div></article><article class="card"><div class="eyebrow">New report</div><h2>Report a gym issue</h2><form id="issue-form"><div class="form-grid"><label>Category<input name="category" placeholder="Equipment malfunction" required></label><label>Location<input name="location" placeholder="Weight room" required></label></div><div class="form-grid"><label>Priority<select name="priority"><option>normal</option><option>low</option><option>high</option><option>urgent</option></select></label><label>Title<input name="title" required></label></div><label>Description<textarea name="description" rows="4" minlength="10" required></textarea></label><button class="primary">Submit issue report</button></form></article></div></section><section id="panel-fees" class="panel"><div class="grid stats"><article class="card stat"><span class="muted">Total dues</span><strong id="fee-total">—</strong></article><article class="card stat"><span class="muted">Collected</span><strong id="fee-paid">—</strong></article><article class="card stat"><span class="muted">Outstanding</span><strong id="fee-outstanding">—</strong></article><article class="card stat"><span class="muted">Extension requests</span><strong id="fee-extensions-count">—</strong></article></div><div class="grid two" style="margin-top:1rem"><article class="card"><div class="section-head"><div><div class="eyebrow">Monthly ledger</div><h2>Fees and dues</h2></div><button id="generate-fees" class="secondary">Generate current month</button></div><div id="fees-table" class="table-wrap"></div></article><article class="card"><div class="eyebrow">Admin review</div><h2>Extension requests</h2><div id="fee-extensions-table" class="table-wrap"></div></article></div></section>`);
  }
}

ensureSrsPanels();

async function api(path, options = {}) {
  if (!token) throw new Error('Please sign in through the athlete app first.');
  const response = await fetch(`${API_BASE}${path}`, { ...options, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(options.headers || {}) } });
  const body = await response.json().catch(() => ({}));
  if (response.status === 401) {
    localStorage.removeItem('smart_gym_state_v1');
    window.location.href = './gym-auth.html';
    throw new Error('Your staff session expired. Please sign in again.');
  }
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status})`);
  return body;
}

function formBody(form) { return Object.fromEntries(new FormData(form).entries()); }
function escapeHtml(value) { return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;'); }
function table(headers, rows) { return rows.length ? `<table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>` : '<p class="muted">No records found.</p>'; }
function notify(message, error = false) { const status = $('status'); status.textContent = message; status.style.background = error ? '#f6e4df' : '#e5eee9'; status.style.color = error ? '#823f37' : '#294d3f'; }

async function loadOverview() {
  const data = await api('/gym/overview');
  $('stat-members').textContent = data.counts.members; $('stat-trainers').textContent = data.counts.trainers; $('stat-checkins').textContent = data.counts.checkInsToday; $('stat-expiring').textContent = data.counts.expiringMemberships;
  $('expiring-members').innerHTML = table(['Member', 'Plan', 'Ends'], data.expiringMembers.map((m) => `<tr><td>${escapeHtml(m.displayName)}<br><small class="muted">${escapeHtml(m.email)}</small></td><td>${escapeHtml(m.planName)}</td><td>${escapeHtml(m.endsOn)}</td></tr>`));
}

async function loadMembers(search = '') {
  const data = await api(`/gym/members?search=${encodeURIComponent(search)}`);
  const isAdmin = state.user?.role === 'admin';
  $('members-table').innerHTML = table(['ID', 'Member', 'Role', 'Access', 'Membership', 'Action'], data.members.map((m) => `<tr><td>${m.id}</td><td>${escapeHtml(m.displayName)}<br><small class="muted">${escapeHtml(m.email)}</small></td><td><select data-role-id="${m.id}" ${isAdmin ? '' : 'disabled'}><option ${m.role === 'member' ? 'selected' : ''}>member</option><option ${m.role === 'trainer' ? 'selected' : ''}>trainer</option><option ${m.role === 'maintenance' ? 'selected' : ''}>maintenance</option><option ${m.role === 'frontdesk' ? 'selected' : ''}>frontdesk</option><option ${m.role === 'admin' ? 'selected' : ''}>admin</option></select></td><td><select data-access-id="${m.id}" ${isAdmin ? '' : 'disabled'}><option ${m.gymAccessStatus === 'pending' ? 'selected' : ''}>pending</option><option ${m.gymAccessStatus === 'approved' ? 'selected' : ''}>approved</option><option ${m.gymAccessStatus === 'revoked' ? 'selected' : ''}>revoked</option></select></td><td>${escapeHtml(m.membershipPlan || 'None')}<br><small class="muted">${escapeHtml(m.membershipStatus || 'inactive')}</small></td><td><button class="secondary" data-checkin-id="${m.id}">Check in</button></td></tr>`));
  document.querySelectorAll('[data-role-id]').forEach((select) => select.addEventListener('change', async () => { try { await api(`/gym/members/${select.dataset.roleId}/role`, { method: 'PATCH', body: JSON.stringify({ role: select.value }) }); notify('Role updated.'); } catch (error) { notify(error.message, true); } }));
  document.querySelectorAll('[data-access-id]').forEach((select) => select.addEventListener('change', async () => { try { await api(`/gym/members/${select.dataset.accessId}/access`, { method: 'PATCH', body: JSON.stringify({ status: select.value }) }); notify('Access authorization updated.'); } catch (error) { notify(error.message, true); } }));
  document.querySelectorAll('[data-checkin-id]').forEach((button) => button.addEventListener('click', async () => { try { await api('/gym/attendance/check-in', { method: 'POST', body: JSON.stringify({ userId: button.dataset.checkinId }) }); notify('Member checked in.'); await loadAttendance(); await loadOverview(); } catch (error) { notify(error.message, true); } }));
}

async function loadPlans() { const data = await api('/gym/membership-plans'); state.plans = data.plans; $('plan-select').innerHTML = state.plans.map((p) => `<option value="${p.id}">${escapeHtml(p.name)} — ${p.durationDays} days</option>`).join(''); }
async function loadTrainers() { const data = await api('/gym/trainers'); state.trainers = data.trainers; $('trainer-select').innerHTML = state.trainers.map((t) => `<option value="${t.id}">${escapeHtml(t.displayName)}</option>`).join(''); $('assignments-table').innerHTML = table(['Trainer', 'Member', 'Starts'], data.assignments.map((a) => `<tr><td>${escapeHtml(a.trainerName)}</td><td>${escapeHtml(a.memberName)} (#${a.memberId})</td><td>${escapeHtml(a.startsOn)}</td></tr>`)); }
async function loadAttendance() { const data = await api('/gym/attendance'); $('attendance-table').innerHTML = table(['Member', 'Checked in', 'Checked out'], data.attendance.map((a) => `<tr><td>${escapeHtml(a.displayName)}</td><td>${escapeHtml(a.checkedInAt)}</td><td>${a.checkedOutAt ? escapeHtml(a.checkedOutAt) : `<button class="secondary" data-checkout-id="${a.id}">Check out</button>`}</td></tr>`)); document.querySelectorAll('[data-checkout-id]').forEach((b) => b.addEventListener('click', async () => { try { await api(`/gym/attendance/${b.dataset.checkoutId}/check-out`, { method: 'POST' }); await loadAttendance(); notify('Member checked out.'); } catch (error) { notify(error.message, true); } })); }
async function loadEquipment() { const data = await api('/gym/equipment'); $('equipment-table').innerHTML = table(['Equipment', 'Category', 'Status', 'Location'], data.equipment.map((e) => `<tr><td>${escapeHtml(e.name)}</td><td>${escapeHtml(e.category || '—')}</td><td>${escapeHtml(e.status)}</td><td>${escapeHtml(e.location || '—')}</td></tr>`)); }
async function loadClasses() { const data = await api('/gym/classes'); $('classes-table').innerHTML = table(['Class', 'Trainer', 'Starts', 'Capacity'], data.classes.map((c) => `<tr><td>${escapeHtml(c.name)}</td><td>${escapeHtml(c.trainerName || 'Unassigned')}</td><td>${escapeHtml(c.startsAt)}</td><td>${c.capacity}</td></tr>`)); }

async function loadIssues() {
  const filter = $('issue-status-filter')?.value || '';
  const data = await api(`/gym/issues?status=${encodeURIComponent(filter)}`);
  $('issues-table').innerHTML = table(['ID', 'Issue', 'Location', 'Priority', 'Status', 'Reporter'], data.issues.map((i) => `<tr><td>#${i.id}</td><td><strong>${escapeHtml(i.title)}</strong><br><small class="muted">${escapeHtml(i.category)} · ${escapeHtml(i.description)}</small></td><td>${escapeHtml(i.location)}</td><td>${escapeHtml(i.priority)}</td><td><select data-issue-status="${i.id}"><option value="open" ${i.status === 'open' ? 'selected' : ''}>Open</option><option value="in_progress" ${i.status === 'in_progress' ? 'selected' : ''}>In progress</option><option value="resolved" ${i.status === 'resolved' ? 'selected' : ''}>Resolved</option><option value="rejected" ${i.status === 'rejected' ? 'selected' : ''}>Rejected</option></select></td><td>${escapeHtml(i.reporterName)}<br><small class="muted">${escapeHtml(i.assigneeName || 'Unassigned')}</small></td></tr>`));
  document.querySelectorAll('[data-issue-status]').forEach((select) => select.addEventListener('change', async () => { const note = select.value === 'resolved' ? window.prompt('Resolution note') : ''; const reason = select.value === 'rejected' ? window.prompt('Rejection reason') : ''; try { await api(`/gym/issues/${select.dataset.issueStatus}`, { method: 'PATCH', body: JSON.stringify({ status: select.value, resolutionNote: note, rejectionReason: reason }) }); notify('Issue status updated.'); await loadIssues(); } catch (error) { notify(error.message, true); await loadIssues(); } }));
}

async function loadFees() {
  const data = await api('/gym/fees');
  const money = (value) => Number(value || 0).toFixed(2);
  $('fee-total').textContent = money(data.summary.totalDue);
  $('fee-paid').textContent = money(data.summary.totalPaid);
  $('fee-outstanding').textContent = money(data.summary.outstanding);
  $('fees-table').innerHTML = table(['Member', 'Month', 'Due', 'Paid', 'Status', 'Action'], data.dues.map((d) => `<tr><td>${escapeHtml(d.displayName)}<br><small class="muted">${escapeHtml(d.email)}</small></td><td>${escapeHtml(d.dueMonth)}</td><td>${money(d.amount)}</td><td>${money(d.paidAmount)}</td><td>${escapeHtml(d.status)}</td><td>${state.user?.role === 'admin' && d.status !== 'waived' ? `<button class="secondary" data-waive-fee="${d.id}">Waive</button>` : ''}</td></tr>`));
  document.querySelectorAll('[data-waive-fee]').forEach((button) => button.addEventListener('click', async () => { const reason = window.prompt('Reason for waiving this due'); if (!reason) return; try { await api(`/gym/fees/${button.dataset.waiveFee}`, { method: 'PATCH', body: JSON.stringify({ status: 'waived', reason }) }); notify('Fee marked as waived.'); await loadFees(); } catch (error) { notify(error.message, true); } }));
  const extensions = await api('/gym/fee-extensions');
  $('fee-extensions-count').textContent = extensions.requests.length;
  $('fee-extensions-table').innerHTML = table(['Member', 'Month', 'Reason', 'Action'], extensions.requests.map((x) => `<tr><td>${escapeHtml(x.memberName)}</td><td>${escapeHtml(x.dueMonth)}</td><td>${escapeHtml(x.reason)}</td><td>${state.user?.role === 'admin' ? `<button class="secondary" data-extension="${x.id}" data-decision="approved">Approve</button> <button class="secondary" data-extension="${x.id}" data-decision="rejected">Reject</button>` : ''}</td></tr>`));
  document.querySelectorAll('[data-extension]').forEach((button) => button.addEventListener('click', async () => { const comment = button.dataset.decision === 'rejected' ? window.prompt('Rejection comment') : ''; try { await api(`/gym/fee-extensions/${button.dataset.extension}`, { method: 'PATCH', body: JSON.stringify({ status: button.dataset.decision, comment }) }); notify('Extension request updated.'); await loadFees(); } catch (error) { notify(error.message, true); } }));
}

async function refresh() { await Promise.all([loadOverview(), loadMembers(), loadPlans(), loadTrainers(), loadAttendance(), loadEquipment(), loadClasses(), loadIssues(), loadFees()]); notify('Gym Portal data refreshed.'); }

document.querySelectorAll('[data-panel]').forEach((button) => button.addEventListener('click', () => { document.querySelectorAll('[data-panel]').forEach((b) => b.classList.toggle('active', b === button)); document.querySelectorAll('.panel').forEach((panel) => panel.classList.toggle('active', panel.id === `panel-${button.dataset.panel}`)); }));
document.querySelectorAll('[data-quick-panel]').forEach((button) => button.addEventListener('click', () => document.querySelector(`[data-panel="${button.dataset.quickPanel}"]`)?.click()));
$('member-search').addEventListener('input', (event) => { clearTimeout(window.memberSearchTimer); window.memberSearchTimer = setTimeout(() => loadMembers(event.target.value).catch((error) => notify(error.message, true)), 250); });
$('sign-out').addEventListener('click', () => { localStorage.removeItem('smart_gym_state_v1'); window.location.href = './index.html'; });
$('reload-equipment').addEventListener('click', () => loadEquipment().catch((error) => notify(error.message, true)));
$('issue-status-filter')?.addEventListener('change', () => loadIssues().catch((error) => notify(error.message, true)));
$('generate-fees')?.addEventListener('click', async () => { try { const month = new Date().toISOString().slice(0, 7); const result = await api('/gym/fees/generate', { method: 'POST', body: JSON.stringify({ month }) }); notify(`${result.created} fee dues generated for ${month}.`); await loadFees(); } catch (error) { notify(error.message, true); } });
$('issue-form')?.addEventListener('submit', async (event) => { event.preventDefault(); try { const result = await api('/gym/issues', { method: 'POST', body: JSON.stringify(formBody(event.target)) }); event.target.reset(); notify(`Issue report #${result.issueId} submitted.`); await loadIssues(); } catch (error) { notify(error.message, true); } });

$('member-form').addEventListener('submit', async (event) => { event.preventDefault(); try { await api('/gym/members', { method: 'POST', body: JSON.stringify(formBody(event.target)) }); event.target.reset(); await loadMembers(); await loadOverview(); notify('Member account created.'); } catch (error) { notify(error.message, true); } });
$('membership-form').addEventListener('submit', async (event) => { event.preventDefault(); try { await api('/gym/memberships', { method: 'POST', body: JSON.stringify(formBody(event.target)) }); event.target.reset(); await loadMembers(); await loadOverview(); notify('Membership activated.'); } catch (error) { notify(error.message, true); } });
$('assignment-form').addEventListener('submit', async (event) => { event.preventDefault(); const body = formBody(event.target); try { await api(`/gym/trainers/${body.trainerId}/assignments`, { method: 'POST', body: JSON.stringify({ memberId: body.memberId }) }); event.target.reset(); await loadTrainers(); notify('Trainer assignment saved.'); } catch (error) { notify(error.message, true); } });
$('attendance-form').addEventListener('submit', async (event) => { event.preventDefault(); try { await api('/gym/attendance/check-in', { method: 'POST', body: JSON.stringify(formBody(event.target)) }); event.target.reset(); await loadAttendance(); await loadOverview(); notify('Member checked in.'); } catch (error) { notify(error.message, true); } });
$('payment-form').addEventListener('submit', async (event) => { event.preventDefault(); try { await api('/gym/payments', { method: 'POST', body: JSON.stringify(formBody(event.target)) }); event.target.reset(); notify('Payment recorded.'); } catch (error) { notify(error.message, true); } });
$('equipment-form').addEventListener('submit', async (event) => { event.preventDefault(); try { await api('/gym/equipment', { method: 'POST', body: JSON.stringify(formBody(event.target)) }); event.target.reset(); await loadEquipment(); notify('Equipment added.'); } catch (error) { notify(error.message, true); } });
$('class-form').addEventListener('submit', async (event) => { event.preventDefault(); try { await api('/gym/classes', { method: 'POST', body: JSON.stringify(formBody(event.target)) }); event.target.reset(); await loadClasses(); notify('Class scheduled.'); } catch (error) { notify(error.message, true); } });

try { if (!token) throw new Error('Please sign in through the staff login first.'); const saved = JSON.parse(localStorage.getItem('smart_gym_state_v1') || '{}'); const role = saved.user?.role; state.user = saved.user || null; if (!['admin', 'trainer', 'maintenance', 'frontdesk'].includes(role)) throw new Error('This portal is available to authorized gym staff only.'); $('role-label').textContent = role.toUpperCase(); refresh().catch((error) => notify(error.message, true)); } catch (error) { notify(error.message, true); }
