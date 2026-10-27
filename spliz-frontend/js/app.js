import { getApiBase, testApiConnection } from './api.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const todayISO = () => new Date().toISOString().slice(0, 10);
const uid = (prefix = 'id') => `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
const paise = amount => Math.round(Number(amount || 0) * 100);
const rupees = amount => (Number(amount || 0) / 100);
const money = amount => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(rupees(amount));
const moneyShort = amount => {
  const n = rupees(amount);
  if (Math.abs(n) >= 100000) return `${n < 0 ? '−' : ''}₹${(Math.abs(n) / 100000).toFixed(1)}L`;
  if (Math.abs(n) >= 1000) return `${n < 0 ? '−' : ''}₹${(Math.abs(n) / 1000).toFixed(1)}k`;
  return money(amount);
};
const formatDate = value => new Date(`${value}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const formatRelative = value => {
  const date = new Date(value);
  const diff = Math.floor((new Date(todayISO()) - new Date(date.toISOString().slice(0, 10))) / 86400000);
  if (diff <= 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return `${diff} days ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

const peopleSeed = {
  sab: { id: 'sab', name: 'Sabareesh', initials: 'S', avatarClass: 'avatar-sab', role: 'You' },
  tulsi: { id: 'tulsi', name: 'Tulsi', initials: 'T', avatarClass: 'avatar-tulsi' },
  arjun: { id: 'arjun', name: 'Arjun', initials: 'A', avatarClass: 'avatar-arjun' },
  meera: { id: 'meera', name: 'Meera', initials: 'M', avatarClass: 'avatar-meera' },
  karthik: { id: 'karthik', name: 'Karthik', initials: 'K', avatarClass: 'avatar-karthik' },
  dev: { id: 'dev', name: 'Dev', initials: 'D', avatarClass: 'avatar-dev' }
};

const directorySeed = {
  sab: { id: 'sab', name: 'Sabareesh', initials: 'S', avatarClass: 'avatar-sab', email: 'demo@spliz.app', mobile: '+91 98765 43210', upi: 'sabareesh.demo@upi', discoverableByName: false, discoverableByMobile: false, discoverableByUpi: false, profileToken: 'spx_demo_sab_7F2A' },
  tulsi: { id: 'tulsi', name: 'Tulsi', initials: 'T', avatarClass: 'avatar-tulsi', email: 'tulsi.demo@spliz.app', mobile: '+91 98765 43120', upi: 'tulsi.demo@upi', discoverableByName: true, discoverableByMobile: true, discoverableByUpi: true, profileToken: 'spx_demo_tulsi_4C1B' },
  arjun: { id: 'arjun', name: 'Arjun', initials: 'A', avatarClass: 'avatar-arjun', email: 'arjun.demo@spliz.app', mobile: '+91 98765 43221', upi: 'arjun.demo@upi', discoverableByName: true, discoverableByMobile: true, discoverableByUpi: false, profileToken: 'spx_demo_arjun_9A21' },
  meera: { id: 'meera', name: 'Meera', initials: 'M', avatarClass: 'avatar-meera', email: 'meera.demo@spliz.app', mobile: '+91 98765 43330', upi: 'meera.demo@upi', discoverableByName: true, discoverableByMobile: true, discoverableByUpi: true, profileToken: 'spx_demo_meera_3D8E' },
  karthik: { id: 'karthik', name: 'Karthik', initials: 'K', avatarClass: 'avatar-karthik', email: 'karthik.demo@spliz.app', mobile: '+91 98765 43440', upi: 'karthik.demo@upi', discoverableByName: true, discoverableByMobile: false, discoverableByUpi: false, profileToken: 'spx_demo_karthik_5B6D' },
  dev: { id: 'dev', name: 'Dev', initials: 'D', avatarClass: 'avatar-dev', email: 'dev.demo@spliz.app', mobile: '+91 98765 43550', upi: 'dev.demo@upi', discoverableByName: true, discoverableByMobile: true, discoverableByUpi: true, profileToken: 'spx_demo_dev_6E0A' },
  nisha: { id: 'nisha', name: 'Nisha Rao', initials: 'NR', avatarClass: 'avatar-tulsi', email: 'nisha.demo@spliz.app', mobile: '+91 98765 43660', upi: 'nisharao.demo@upi', discoverableByName: true, discoverableByMobile: true, discoverableByUpi: false, profileToken: 'spx_demo_nisha_2F4C' },
  rahul: { id: 'rahul', name: 'Rahul Verma', initials: 'RV', avatarClass: 'avatar-arjun', email: 'rahul.demo@spliz.app', mobile: '+91 98765 43770', upi: 'rahulv.demo@upi', discoverableByName: true, discoverableByMobile: false, discoverableByUpi: true, profileToken: 'spx_demo_rahul_8C19' },
  priya: { id: 'priya', name: 'Priya Shah', initials: 'PS', avatarClass: 'avatar-meera', email: 'priya.demo@spliz.app', mobile: '+91 98765 43880', upi: 'priyashah.demo@upi', discoverableByName: true, discoverableByMobile: true, discoverableByUpi: true, profileToken: 'spx_demo_priya_1E73' }
};
const defaultPreferences = () => ({ theme: 'light', currency: 'INR', dateFormat: 'DD MMM YYYY', defaultSplit: 'EQUAL', defaultCategory: 'Food', defaultGroup: 'g_goa', notifications: { expenseUpdates: true, settlementUpdates: true, friendRequests: true, groupInvites: true, budgetAlerts: true, emailDigest: false }, discoverability: { byName: false, byMobile: false, byUpi: false, showEmailToFriends: false } });
function currentUserName() { return state?.profile?.name || person('sab').name || 'Spliz user'; }
function profileFor(id) { return state.directory?.[id] || { ...person(id), id, name: person(id).name, discoverableByName: true, discoverableByMobile: false, discoverableByUpi: false, profileToken: `spx_demo_${id}` }; }
function relationship(id) {
  const social = state.social || {};
  if ((social.friends || []).includes(id)) return 'friend';
  if ((social.friendRequestsIn || []).some(r => r.userId === id)) return 'incoming';
  if ((social.friendRequestsOut || []).some(r => r.userId === id)) return 'outgoing';
  return 'none';
}

function evenShares(totalPaise, memberIds) {
  const ids = [...new Set(memberIds)];
  if (!ids.length) return {};
  const base = Math.floor(totalPaise / ids.length);
  const remainder = totalPaise % ids.length;
  return Object.fromEntries(ids.map((id, index) => [id, base + (index < remainder ? 1 : 0)]));
}
function expenseSeed(id, groupId, description, amount, paidBy, members, date, category, splitMethod = 'EQUAL') {
  const amountPaise = paise(amount);
  return { id, groupId, description, amount: amountPaise, paidBy, participants: [...members], shares: evenShares(amountPaise, members), date, category, splitMethod };
}

function seedState() {
  const groups = [
    { id: 'g_goa', name: 'Goa weekend', description: 'Sun, sea and shared cab rides.', emoji: '🏖️', tone: 'peach', members: ['sab', 'tulsi', 'arjun', 'meera', 'karthik'], budget: paise(30000), createdAt: '2026-10-12' },
    { id: 'g_hostel', name: 'Hostel essentials', description: 'The little things we all run out of.', emoji: '🪴', tone: 'mint', members: ['sab', 'tulsi', 'dev', 'arjun'], budget: paise(12500), createdAt: '2026-09-28' },
    { id: 'g_hack', name: 'Hackathon crew', description: 'Snacks, printouts and getting it shipped.', emoji: '🛠️', tone: 'lavender', members: ['sab', 'meera', 'dev'], budget: paise(8000), createdAt: '2026-10-04' }
  ];
  const expenses = [
    expenseSeed('e_1', 'g_goa', 'Villa booking deposit', 8500, 'sab', ['sab', 'tulsi', 'arjun', 'meera', 'karthik'], '2026-10-21', 'Stay'),
    expenseSeed('e_2', 'g_goa', 'Dinner at Fishka', 2350, 'tulsi', ['sab', 'tulsi', 'arjun', 'meera', 'karthik'], '2026-10-20', 'Food'),
    expenseSeed('e_3', 'g_goa', 'Scooter rentals', 3600, 'arjun', ['sab', 'tulsi', 'arjun', 'meera'], '2026-10-20', 'Transport'),
    expenseSeed('e_4', 'g_goa', 'Beach snacks & water', 740, 'meera', ['sab', 'tulsi', 'arjun', 'meera', 'karthik'], '2026-10-19', 'Food'),
    expenseSeed('e_5', 'g_goa', 'Ferry tickets', 2250, 'karthik', ['sab', 'tulsi', 'karthik'], '2026-10-18', 'Tickets'),
    expenseSeed('e_6', 'g_goa', 'Cab to the station', 1250, 'sab', ['sab', 'tulsi', 'arjun', 'karthik'], '2026-10-18', 'Transport'),
    expenseSeed('e_7', 'g_hostel', 'Monthly groceries', 1480, 'sab', ['sab', 'tulsi', 'dev', 'arjun'], '2026-10-21', 'Groceries'),
    expenseSeed('e_8', 'g_hostel', 'Laundry tokens', 560, 'tulsi', ['sab', 'tulsi', 'dev'], '2026-10-20', 'Essentials'),
    expenseSeed('e_9', 'g_hostel', 'Late-night chai', 320, 'dev', ['sab', 'tulsi', 'dev', 'arjun'], '2026-10-17', 'Food'),
    expenseSeed('e_10', 'g_hack', 'Prints & supplies', 860, 'meera', ['sab', 'meera', 'dev'], '2026-10-21', 'Supplies'),
    expenseSeed('e_11', 'g_hack', 'Demo-day snacks', 1240, 'sab', ['sab', 'meera', 'dev'], '2026-10-19', 'Food'),
    expenseSeed('e_12', 'g_hack', 'Ride to campus', 490, 'dev', ['sab', 'meera', 'dev'], '2026-10-18', 'Transport')
  ];
  const settlements = [
    { id: 's_1', groupId: 'g_goa', from: 'arjun', to: 'sab', amount: paise(400), date: '2026-10-21', note: 'Part of the booking', status: 'recorded' },
    { id: 's_2', groupId: 'g_hostel', from: 'tulsi', to: 'sab', amount: paise(120), date: '2026-10-18', note: 'Grocery split', status: 'recorded' }
  ];
  const activities = [
    { id: 'a_1', groupId: 'g_goa', type: 'expense', actor: 'sab', expenseId: 'e_1', message: 'added the villa booking deposit', date: '2026-10-21T18:25:00', amount: paise(8500) },
    { id: 'a_2', groupId: 'g_hack', type: 'expense', actor: 'meera', expenseId: 'e_10', message: 'added prints & supplies', date: '2026-10-21T14:10:00', amount: paise(860) },
    { id: 'a_3', groupId: 'g_hostel', type: 'settlement', actor: 'tulsi', message: 'recorded a payment to Sabareesh', date: '2026-10-18T19:12:00', amount: paise(120) },
    { id: 'a_4', groupId: 'g_goa', type: 'expense', actor: 'tulsi', expenseId: 'e_2', message: 'added dinner at Fishka', date: '2026-10-20T21:15:00', amount: paise(2350) },
    { id: 'a_5', groupId: 'g_goa', type: 'settlement', actor: 'arjun', message: 'recorded a payment to Sabareesh', date: '2026-10-21T10:50:00', amount: paise(400) },
    { id: 'a_6', groupId: 'g_hostel', type: 'expense', actor: 'sab', expenseId: 'e_7', message: 'added monthly groceries', date: '2026-10-21T09:45:00', amount: paise(1480) },
    { id: 'a_7', groupId: 'g_hack', type: 'expense', actor: 'sab', expenseId: 'e_11', message: 'added demo-day snacks', date: '2026-10-19T18:40:00', amount: paise(1240) }
  ];
  return {
    groups: groups.map(g => ({ ...g, ownerId: 'sab' })), expenses, settlements, activities,
    people: { ...peopleSeed, ...Object.fromEntries(Object.entries(directorySeed).map(([id, p]) => [id, { ...p }])) },
    directory: Object.fromEntries(Object.entries(directorySeed).map(([id, p]) => [id, { ...p }])),
    profile: { id: 'sab', name: 'Sabareesh', email: 'demo@spliz.app', mobile: '+91 98765 43210', upi: 'sabareesh.demo@upi', profileToken: 'spx_demo_sab_7F2A' },
    preferences: defaultPreferences(), settingsSection: 'profile', groupSettingsId: 'g_goa',
    social: {
      friends: ['tulsi', 'arjun'],
      friendRequestsIn: [{ id: 'fr_in_meera', userId: 'meera', createdAt: '2026-10-21' }],
      friendRequestsOut: [{ id: 'fr_out_dev', userId: 'dev', createdAt: '2026-10-20' }],
      groupInvitesIn: [{ id: 'gi_in_photo', from: 'karthik', groupName: 'Photography walk', description: 'Campus corners and weekend photo walks.', emoji: '📸', tone: 'lavender', createdAt: '2026-10-21' }],
      groupInvitesOut: [], activeTab: 'friends', searchType: 'name', searchQuery: '', scannedUserId: null, selectedQrUser: 'sab'
    },
    selectedGroupId: 'g_goa', activePage: 'overview', simExpenseId: 'e_2', simMethod: 'EQUAL', simParticipants: null, simValues: {}, activityFilter: 'all', searchQuery: ''
  };
}

function loadState() {
  const defaults = seedState();
  try {
    const raw = localStorage.getItem('spliz_demo_state') || localStorage.getItem('fairshare_demo_state');
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const merged = { ...defaults, ...parsed,
      people: { ...defaults.people, ...(parsed.people || {}) },
      directory: { ...defaults.directory, ...(parsed.directory || {}) },
      profile: { ...defaults.profile, ...(parsed.profile || {}) },
      preferences: { ...defaults.preferences, ...(parsed.preferences || {}), notifications: { ...defaults.preferences.notifications, ...(parsed.preferences?.notifications || {}) }, discoverability: { ...defaults.preferences.discoverability, ...(parsed.preferences?.discoverability || {}) } },
      social: { ...defaults.social, ...(parsed.social || {}),
        friends: parsed.social?.friends ?? defaults.social.friends,
        friendRequestsIn: parsed.social?.friendRequestsIn ?? defaults.social.friendRequestsIn,
        friendRequestsOut: parsed.social?.friendRequestsOut ?? defaults.social.friendRequestsOut,
        groupInvitesIn: parsed.social?.groupInvitesIn ?? defaults.social.groupInvitesIn,
        groupInvitesOut: parsed.social?.groupInvitesOut ?? defaults.social.groupInvitesOut
      }
    };
    merged.people = { ...merged.people, ...Object.fromEntries(Object.entries(merged.directory).map(([id, p]) => [id, { ...merged.people[id], ...p }])) };
    // Older demo groups do not carry explicit ownership metadata.
    merged.groups = (merged.groups || []).map(g => ({ ...g, ownerId: g.ownerId || 'sab' }));
    return merged;
  } catch { return defaults; }
}
let state = loadState();
if (state.profile?.name) { state.people.sab = { ...state.people.sab, name: state.profile.name, initials: memberInitials(state.profile.name) }; state.directory.sab = { ...state.directory.sab, ...state.profile, id: 'sab' }; }
let currentModal = null;
let pendingConfirm = null;
let toastCounter = 0;

function persist() {
  try { localStorage.setItem('spliz_demo_state', JSON.stringify(state)); } catch { /* local storage can be disabled */ }
}
function person(id) { return state.people[id] || { id, name: 'Unknown member', initials: '?', avatarClass: 'avatar-dev' }; }
function groupById(id) { return state.groups.find(group => group.id === id); }
function expenseById(id) { return state.expenses.find(expense => expense.id === id); }
function groupExpenses(groupId) { return state.expenses.filter(expense => expense.groupId === groupId); }
function groupSettlements(groupId) { return state.settlements.filter(settlement => settlement.groupId === groupId && settlement.status !== 'voided'); }
function allGroupMembers(groupId) { const group = groupById(groupId); return group ? group.members.map(person) : []; }
function isMember(groupId, memberId) { const group = groupById(groupId); return Boolean(group && group.members.includes(memberId)); }
function amountPaidBy(memberId, groupId) { return state.expenses.filter(e => e.groupId === groupId && e.paidBy === memberId).reduce((sum, e) => sum + e.amount, 0); }
function amountSharedBy(memberId, groupId) { return state.expenses.filter(e => e.groupId === groupId).reduce((sum, e) => sum + (e.shares?.[memberId] || 0), 0); }
function netBalance(memberId, groupId) {
  let balance = amountPaidBy(memberId, groupId) - amountSharedBy(memberId, groupId);
  groupSettlements(groupId).forEach(s => {
    if (s.from === memberId) balance += s.amount;
    if (s.to === memberId) balance -= s.amount;
  });
  return balance;
}
function groupBalances(groupId) {
  const group = groupById(groupId);
  if (!group) return [];
  return group.members.map(id => ({ memberId: id, ...person(id), paid: amountPaidBy(id, groupId), share: amountSharedBy(id, groupId), balance: netBalance(id, groupId) }));
}
function totalGroupSpend(groupId) { return groupExpenses(groupId).reduce((sum, expense) => sum + expense.amount, 0); }
function totalSpend() { return state.expenses.reduce((sum, expense) => sum + expense.amount, 0); }
function overallPersonalBalance() { return state.groups.reduce((sum, group) => sum + netBalance('sab', group.id), 0); }
function allBalances() { return state.groups.flatMap(group => groupBalances(group.id)); }
function categoryMeta(category) {
  const map = {
    Food: { emoji: '🍜', bg: '#fff0e4', icon: 'utensils' }, Stay: { emoji: '🛏️', bg: '#f1eaff', icon: 'bed' }, Transport: { emoji: '🚕', bg: '#e9f1ff', icon: 'car' }, Tickets: { emoji: '🎟️', bg: '#fff1db', icon: 'ticket' }, Groceries: { emoji: '🛒', bg: '#e3f5eb', icon: 'basket' }, Essentials: { emoji: '🧺', bg: '#e5f3f4', icon: 'basket' }, Supplies: { emoji: '📎', bg: '#f2ebff', icon: 'paperclip' }, Other: { emoji: '🧾', bg: '#eef2ef', icon: 'receipt' }
  };
  return map[category] || map.Other;
}
function groupSpend(groupId) { return totalGroupSpend(groupId); }
function getRecentExpenses(limit = 5, groupId = null) {
  return [...state.expenses].filter(e => !groupId || e.groupId === groupId).sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
}
function settlementSuggestions(groupId) {
  const balances = groupBalances(groupId).map(b => ({ memberId: b.memberId, balance: b.balance }));
  const debtors = balances.filter(b => b.balance < 0).map(b => ({ memberId: b.memberId, remaining: -b.balance })).sort((a, b) => b.remaining - a.remaining);
  const creditors = balances.filter(b => b.balance > 0).map(b => ({ memberId: b.memberId, remaining: b.balance })).sort((a, b) => b.remaining - a.remaining);
  const transfers = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].remaining, creditors[j].remaining);
    if (amount > 0) transfers.push({ from: debtors[i].memberId, to: creditors[j].memberId, amount });
    debtors[i].remaining -= amount;
    creditors[j].remaining -= amount;
    if (debtors[i].remaining <= 0) i++;
    if (creditors[j].remaining <= 0) j++;
  }
  return transfers;
}
function calcPercentShares(total, ids, percentages) {
  const rows = ids.map(id => {
    const pct = Math.max(0, Number(percentages[id] || 0));
    const raw = total * pct / 100;
    return { id, amount: Math.floor(raw), remainder: raw - Math.floor(raw) };
  });
  let leftover = total - rows.reduce((sum, row) => sum + row.amount, 0);
  const order = [...rows].sort((a, b) => b.remainder - a.remainder || ids.indexOf(a.id) - ids.indexOf(b.id));
  for (let k = 0; k < leftover; k++) order[k % order.length].amount += 1;
  return Object.fromEntries(rows.map(row => [row.id, row.amount]));
}
function calcShares(total, ids, method, values = {}) {
  const unique = [...new Set(ids)];
  if (!unique.length) return { error: 'Choose at least one participant.' };
  if (method === 'EQUAL') return { shares: evenShares(total, unique) };
  if (method === 'EXACT') {
    const shares = Object.fromEntries(unique.map(id => [id, paise(values[id] || 0)]));
    const sum = Object.values(shares).reduce((a, b) => a + b, 0);
    if (sum !== total) return { error: `Your shares add up to ${money(sum)}. They must equal ${money(total)} exactly.` };
    return { shares };
  }
  if (method === 'PERCENTAGE') {
    const percentages = Object.fromEntries(unique.map(id => [id, Number(values[id] ?? (100 / unique.length))]));
    const sum = unique.reduce((acc, id) => acc + Math.round(percentages[id] * 100), 0);
    if (sum !== 10000) return { error: `Percentages add up to ${(sum / 100).toFixed(2)}%. They must equal 100%.` };
    return { shares: calcPercentShares(total, unique, percentages) };
  }
  return { error: 'Choose a supported split method.' };
}
function memberInitials(name) {
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  return words.length > 1 ? `${words[0][0]}${words[1][0]}`.toUpperCase() : (words[0]?.slice(0, 1) || '?').toUpperCase();
}
function avatar(id, size = '') {
  const p = person(id);
  return `<span class="avatar ${p.avatarClass || 'avatar-dev'} ${size}" title="${escapeHtml(p.name)}">${escapeHtml(p.initials || memberInitials(p.name))}</span>`;
}
function avatarStack(ids, limit = 5) {
  const shown = ids.slice(0, limit).map(id => avatar(id, 'avatar-sm')).join('');
  const rest = ids.length - limit;
  return `<span class="avatar-stack">${shown}${rest > 0 ? `<span class="avatar avatar-sm" style="background:#eff4ee;color:#72887b">+${rest}</span>` : ''}</span>`;
}
function pageName(page) {
  const names = { overview: 'Overview', groups: 'My groups', friends: 'Friends & discover', settings: 'Settings', 'group-settings': 'Group settings', 'group-detail': groupById(state.selectedGroupId)?.name || 'Group details', expenses: 'Expenses', simulator: 'Fairness simulator', settlements: 'Settle up', activity: 'Activity', budget: 'Budget & insights' };
  return names[page] || 'Overview';
}
function setPage(page) {
  state.activePage = page;
  persist();
  render();
  $('.sidebar')?.classList.remove('mobile-open');
  $('#page-content')?.focus({ preventScroll: true });
}
function selectGroup(groupId, page = 'group-detail') {
  if (!groupById(groupId)) return;
  state.selectedGroupId = groupId;
  state.simExpenseId = groupExpenses(groupId)[0]?.id || null;
  state.simParticipants = null;
  state.simValues = {};
  state.activePage = page;
  persist();
  render();
  $('.sidebar')?.classList.remove('mobile-open');
}

function iconSvg(name) {
  const shapes = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.3"/><rect x="14" y="3" width="7" height="7" rx="1.3"/><rect x="3" y="14" width="7" height="7" rx="1.3"/><rect x="14" y="14" width="7" height="7" rx="1.3"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    receipt: '<path d="M4 3h16v18l-3-2-3 2-3-2-3 2-4-2z"/><path d="M8 8h8M8 12h8M8 16h4"/>',
    scale: '<path d="m12 3 8 4-8 4-8-4 8-4Z"/><path d="M4 7v6m16-6v6M2 13h4l-2 4a2 2 0 0 1-2-2v-2Zm16 0h4l-2 4a2 2 0 0 1-2-2v-2ZM12 11v9m-4 1h8"/>',
    exchange: '<path d="M17 3l4 4-4 4"/><path d="M3 7h18M7 21l-4-4 4-4"/><path d="M21 17H3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    chart: '<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 6-7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'chevrons': '<path d="m9 18 6-6-6-6"/><path d="m15 18 6-6-6-6"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    spark: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    utensils: '<path d="M3 2v7a4 4 0 0 0 4 4h1V2M5 2v20M18 2v20M18 2c-3 2-4 5-4 8v2h4"/>',
    bed: '<path d="M3 20V5M3 16h18v4M21 20V9a2 2 0 0 0-2-2h-7v9"/><path d="M3 11h4a3 3 0 0 1 3 3v2M7 7h2a2 2 0 0 1 2 2v1"/>',
    car: '<path d="m5 11 2-5h10l2 5M3 11h18v7H3zM6 18v2M18 18v2"/><circle cx="7" cy="14.5" r="1"/><circle cx="17" cy="14.5" r="1"/>',
    ticket: '<path d="M3 7a2 2 0 0 0 0 4v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4a2 2 0 0 1 0-4V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2z"/><path d="M13 3v2M13 9v2M13 15v2M13 21v-2"/>',
    basket: '<path d="m5 10 2 11h10l2-11M3 10h18M8 10l4-7 4 7"/><path d="m9 13 1 5m5-5-1 5"/>',
    paperclip: '<path d="m8 12.5 7.8-7.8a3.5 3.5 0 0 1 5 5L10 20.5a5 5 0 0 1-7.1-7.1L14 2.3"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    wallet: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 14h2"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M15 8.5c-.8-.8-1.8-1.2-3-1.2-1.7 0-3 .8-3 2s1.3 1.8 3 2.2 3 1 3 2.3-1.3 2.1-3 2.1c-1.2 0-2.3-.4-3.2-1.3M12 5.5v13"/>',
    receiptText: '<path d="M4 3h16v18l-3-2-3 2-3-2-3 2-4-2z"/><path d="M8 8h8M8 12h5"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
    folder: '<path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
    filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4 1.4-1.1a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1 0 2Z"/>',
    walletCards: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h3"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/>',
    heart: '<path d="M20.8 8.8c0 5.3-8.8 11-8.8 11s-8.8-5.7-8.8-11A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 8.8 2.8Z"/>',
    'arrow-up-right': '<path d="M7 17 17 7M8 7h9v9"/>',
    'arrow-down-left': '<path d="M7 7 17 17M8 17h9V8"/>',
    'circle-plus': '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    'circle-check': '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/>',
    'message-circle': '<path d="M20.5 11.5a8.5 8.5 0 0 1-12.7 7.4L3 20l1.2-4.4A8.5 8.5 0 1 1 20.5 11.5Z"/>',
    'more-horizontal': '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[name] || shapes.info}</svg>`;
}
function hydrateIcons(root = document) {
  $$('.icon', root).forEach(el => {
    const className = [...el.classList].find(c => c.startsWith('icon-') && c !== 'icon');
    if (!className) return;
    const name = className.slice(5);
    const mapped = { 'chevron-down': 'chevron-down', chevrons: 'chevrons', 'chevron-right': 'chevron-right', 'arrow-left-right': 'exchange', 'arrow-up-right': 'arrow-up-right', 'arrow-down-left': 'arrow-down-left', 'circle-plus': 'circle-plus', 'circle-check': 'circle-check', 'more-horizontal': 'more-horizontal', 'message-circle': 'message-circle', 'receipt-text': 'receiptText', 'wallet-cards': 'walletCards', 'check-circle': 'checkCircle' }[name] || name;
    el.innerHTML = iconSvg(mapped);
  });
}

function renderSidebar() {
  $('#nav-group-count').textContent = state.groups.length;
  $('#nav-friend-count')?.replaceChildren(document.createTextNode(String(state.social.friends.length)));
  $$('.nav-item').forEach(item => item.classList.toggle('active', item.dataset.page === state.activePage || (['group-detail','group-settings'].includes(state.activePage) && item.dataset.page === 'groups')));
  const name = currentUserName(); const mini = $('.profile-mini'); const top = $('.top-profile');
  if (mini) { const strong = $('strong', mini); const small = $('small', mini); const av = $('.avatar', mini); if (strong) strong.textContent = name; if (small) small.textContent = 'Demo workspace'; if (av) av.textContent = memberInitials(name); }
  if (top) { const strong = $('strong', top); const av = $('.avatar', top); if (strong) strong.textContent = name; if (av) av.textContent = memberInitials(name); }
  const sideGroups = $('#sidebar-groups');
  sideGroups.innerHTML = state.groups.slice(0, 5).map(group => `<button class="space-item ${group.id === state.selectedGroupId && state.activePage === 'group-detail' ? 'active' : ''}" data-group-open="${group.id}"><span class="space-symbol" style="background:${group.tone === 'peach' ? '#664c42' : group.tone === 'mint' ? '#345b51' : '#514968'}">${group.emoji}</span><span class="space-name">${escapeHtml(group.name)}</span><span class="space-dot"></span></button>`).join('');
  $('#breadcrumb-current').textContent = pageName(state.activePage);
  document.title = `${pageName(state.activePage)} · Spliz`;
}

function pageHeader(eyebrow, title, subtitle, actions = '') {
  return `<div class="page-heading"><div><p class="page-eyebrow">${eyebrow}</p><h1 class="page-title">${title}</h1><p class="page-subtitle">${subtitle}</p></div><div class="heading-actions">${actions}</div></div>`;
}
function btn(label, action, variant = 'primary', icon = '', attrs = '') {
  return `<button class="button button-${variant}" data-action="${action}" ${attrs}>${icon ? `<span class="icon icon-${icon}"></span>` : ''}${label}</button>`;
}
function emptyState(title, text, actionLabel = '', action = '') {
  return `<div class="empty-state"><div class="empty-state-icon"><span class="icon icon-folder"></span></div><h3>${title}</h3><p>${text}</p>${actionLabel ? btn(actionLabel, action, 'primary', 'plus') : ''}</div>`;
}
function balanceClass(value) { return value > 0 ? 'money-positive' : value < 0 ? 'money-negative' : 'money-neutral'; }
function balanceLabel(value) { return value > 0 ? 'You are owed' : value < 0 ? 'You owe' : 'All settled'; }
function groupSelectOptions(selected = state.selectedGroupId) {
  return state.groups.map(g => `<option value="${g.id}" ${g.id === selected ? 'selected' : ''}>${escapeHtml(g.name)}</option>`).join('');
}
function memberSelectOptions(groupId, selected) {
  return (groupById(groupId)?.members || []).map(id => `<option value="${id}" ${id === selected ? 'selected' : ''}>${escapeHtml(person(id).name)}</option>`).join('');
}
function renderRecentExpenseRows(expenses) {
  if (!expenses.length) return `<tr><td colspan="6">${emptyState('No expenses yet', 'Add the first shared cost and Spliz will take care of the maths.', 'Add an expense', 'open-expense')}</td></tr>`;
  return expenses.map(expense => {
    const p = person(expense.paidBy), group = groupById(expense.groupId), meta = categoryMeta(expense.category);
    return `<tr>
      <td><div class="expense-name-cell"><span class="expense-category-icon" style="background:${meta.bg}">${meta.emoji}</span><span><strong>${escapeHtml(expense.description)}</strong><small>${escapeHtml(group?.name || 'Group')} · ${escapeHtml(expense.category || 'Other')}</small></span></div></td>
      <td><span class="payer-cell">${avatar(p.id, 'avatar-xs')} ${escapeHtml(p.name)}</span></td>
      <td>${formatDate(expense.date)}</td>
      <td>${expense.participants.length} people</td>
      <td><strong style="color:#30494d;font-size:11px">${money(expense.amount)}</strong></td>
      <td><div class="table-actions"><button class="icon-button" title="Edit expense" aria-label="Edit expense" data-action="edit-expense" data-id="${expense.id}"><span class="icon icon-edit"></span></button><button class="icon-button" title="Delete expense" aria-label="Delete expense" data-action="delete-expense" data-id="${expense.id}"><span class="icon icon-trash"></span></button></div></td>
    </tr>`;
  }).join('');
}
function renderExpenseTable(expenses, options = {}) {
  return `<div class="expense-table-wrap"><table class="table"><thead><tr><th>Expense</th><th>Paid by</th><th>Date</th><th>Split with</th><th>Amount</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${renderRecentExpenseRows(expenses)}</tbody></table></div>`;
}
function srOnlyStyle() { return '<style>.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}</style>'; }

function renderOverview() {
  const net = overallPersonalBalance();
  const owed = net > 0 ? net : 0;
  const owe = net < 0 ? -net : 0;
  const totalPaid = state.expenses.filter(e => e.paidBy === 'sab').reduce((sum, e) => sum + e.amount, 0);
  const currentGroup = groupById(state.selectedGroupId) || state.groups[0];
  const allRecent = [...state.expenses].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const suggestions = state.groups.flatMap(g => settlementSuggestions(g.id).map(t => ({ ...t, groupId: g.id }))).slice(0, 4);
  const topStats = [
    { label: 'Total group spend', value: moneyShort(totalSpend()), sub: `${state.expenses.length} recorded expenses`, icon: 'wallet', tone: 'green', foot: 'Across all spaces' },
    { label: 'You are owed', value: moneyShort(owed), sub: owed ? 'Waiting to come back to you' : 'Nothing outstanding', icon: 'arrow-down-left', tone: 'blue', foot: 'Your net position', moneyClass: 'money-positive' },
    { label: 'You owe', value: moneyShort(owe), sub: owe ? 'Ready when you are' : 'No pending amount', icon: 'arrow-up-right', tone: 'amber', foot: 'Your net position', moneyClass: 'money-negative' },
    { label: 'Active groups', value: state.groups.length, sub: `${state.groups.reduce((sum, group) => sum + group.members.length, 0)} memberships`, icon: 'users', tone: 'purple', foot: 'All your circles' }
  ];
  const seven = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i)); const iso = d.toISOString().slice(0, 10);
    return { iso, label: d.toLocaleDateString('en-IN', { weekday: 'short' }), total: state.expenses.filter(e => e.date === iso).reduce((s, e) => s + e.amount, 0) };
  });
  const max = Math.max(1, ...seven.map(d => d.total));
  const chartBars = seven.map((d, i) => {
    const x = 35 + i * 48; const h = Math.max(3, (d.total / max) * 126); const y = 151 - h;
    return `<rect x="${x}" y="${y}" width="22" height="${h}" rx="5" fill="${i === 6 ? '#1d9b72' : '#d7ece0'}"/><text x="${x + 11}" y="174" text-anchor="middle" fill="#9aa8a2" font-size="9">${d.label}</text>`;
  }).join('');
  const groupCards = state.groups.slice(0, 4).map(group => {
    const balance = netBalance('sab', group.id);
    return `<button class="group-mini-card" data-group-open="${group.id}"><div class="group-mini-head"><span class="group-emoji" style="background:${group.tone === 'peach' ? '#fff0e4' : group.tone === 'mint' ? '#e5f4eb' : '#f0eaff'}">${group.emoji}</span><div style="min-width:0"><div class="group-mini-name">${escapeHtml(group.name)}</div><div class="group-mini-members">${group.members.length} members · ${groupExpenses(group.id).length} expenses</div></div></div><div class="group-mini-bottom"><div><small>Group spend</small><strong>${moneyShort(groupSpend(group.id))}</strong></div><div style="text-align:right"><small>Your balance</small><strong class="${balanceClass(balance)}">${balance > 0 ? '+' : balance < 0 ? '−' : ''}${moneyShort(Math.abs(balance))}</strong></div></div></button>`;
  }).join('');
  const settlementRows = suggestions.length ? suggestions.map(t => `<div class="settlement-row"><div class="settlement-avatars">${avatar(t.from, 'avatar-sm')}${avatar(t.to, 'avatar-sm')}</div><div class="settlement-person-copy"><strong>${escapeHtml(person(t.from).name)} <span style="font-weight:400;color:#9ba7a4">to</span> ${escapeHtml(person(t.to).name)}</strong><small>${escapeHtml(groupById(t.groupId)?.name || '')}</small></div><div class="settlement-amount">${money(t.amount)}</div></div>`).join('') : `<div class="empty-state" style="padding:20px 10px"><h3>Nothing to settle</h3><p>Everyone's balance is currently clear.</p></div>`;
  return `${pageHeader('YOUR MONEY, AT A GLANCE', `Good evening, ${escapeHtml(currentUserName())} <span style="color:#1d9b72">✳</span>`, 'A tidy view of the shared costs, the little balances, and what still needs settling.', `${btn('Add expense', 'open-expense', 'primary', 'plus')} ${btn('Create group', 'open-create-group', 'outline', 'users')}`)}
    <section class="welcome-band"><div class="welcome-copy"><h2>Shared plans. <span>Clear numbers.</span></h2><p>Your groups are in one place, and every rupee has somewhere to go.<br>Pick up right where your people left off.</p></div><div class="welcome-meta"><span class="date-icon"><span class="icon icon-calendar"></span></span><span><strong>${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</strong><span>Here's your latest snapshot</span></span></div></section>
    <section class="stats-grid">${topStats.map(stat => `<article class="card stat-card"><div class="stat-top"><span class="stat-label">${stat.label}</span><span class="stat-icon ${stat.tone}"><span class="icon icon-${stat.icon}"></span></span></div><div class="stat-value ${stat.moneyClass || ''}">${stat.value}</div><div class="stat-foot"><span>${stat.sub}</span></div></article>`).join('')}</section>
    <div class="overview-main-grid section-gap">
      <section class="card"><div class="card-header"><div><h2 class="card-title">Spending pulse</h2><p class="card-description">Group expenses over the last seven days</p></div><div class="chart-legend"><span><i class="legend-swatch" style="background:#d7ece0"></i> Earlier</span><span><i class="legend-swatch" style="background:#1d9b72"></i> Today</span></div></div><div class="card-body"><svg class="spend-chart" viewBox="0 0 390 190" role="img" aria-label="Bar chart of expenses by day"><line x1="20" y1="25" x2="365" y2="25" stroke="#edf2ef" stroke-dasharray="3 4"/><line x1="20" y1="67" x2="365" y2="67" stroke="#edf2ef" stroke-dasharray="3 4"/><line x1="20" y1="109" x2="365" y2="109" stroke="#edf2ef" stroke-dasharray="3 4"/><line x1="20" y1="151" x2="365" y2="151" stroke="#edf2ef"/>${chartBars}</svg><div class="chart-caption-row"><span>Daily shared spend</span><span><strong style="color:#3d5b50">${moneyShort(seven.reduce((s, d) => s + d.total, 0))}</strong> this week</span></div><div class="chart-insight"><span class="icon icon-spark"></span><span><strong>A small habit that helps:</strong> log the expense while everyone still remembers what it was for. Future-you will appreciate it.</span></div></div></section>
      <section class="card"><div class="card-header"><div><h2 class="card-title">Settle-up snapshot</h2><p class="card-description">Suggested transfers, not completed payments</p></div><button class="icon-button" data-page="settlements" aria-label="View settlement suggestions"><span class="icon icon-arrow-up-right"></span></button></div><div class="card-body"><div class="settlement-summary"><div class="settle-total-row"><span class="settle-total-label">Suggested to settle</span><span class="settle-total-amount">${moneyShort(suggestions.reduce((sum, t) => sum + t.amount, 0))}</span></div><div class="settle-progress"><span style="width:${suggestions.length ? '64%' : '0%'}"></span><span style="width:${suggestions.length ? '36%' : '0%'}"></span></div><div class="settle-breakdown"><div><i style="background:#1d9b72"></i><span>Suggested transfers<strong>${suggestions.length}</strong></span></div><div><i style="background:#efbd7b"></i><span>Recorded payments<strong>${state.settlements.filter(s => s.status === 'recorded').length}</strong></span></div></div><div class="divider"></div><div class="settlement-list">${settlementRows}</div><button class="button button-outline" style="width:100%;margin-top:9px" data-page="settlements">Review all balances <span class="icon icon-arrow"></span></button></div></div></section>
    </div>
    <div class="dashboard-bottom-grid section-gap"><section class="card"><div class="card-header"><div><h2 class="card-title">Your spaces</h2><p class="card-description">The groups that keep the plans moving</p></div><button class="text-link" data-page="groups">See all groups <span>↗</span></button></div><div class="card-body"><div class="group-mini-grid">${groupCards}</div></div></section><section class="card"><div class="card-header"><div><h2 class="card-title">Recent expenses</h2><p class="card-description">The latest things your group has paid for</p></div><button class="text-link" data-page="expenses">All expenses <span>↗</span></button></div>${renderExpenseTable(allRecent)}</section></div>`;
}

function renderGroups() {
  const cards = state.groups.map(group => {
    const spend = totalGroupSpend(group.id), budgetPct = group.budget ? Math.round(spend / group.budget * 100) : 0, balance = netBalance('sab', group.id);
    return `<article class="card group-card" data-group-open="${group.id}" role="button" tabindex="0" aria-label="Open ${escapeHtml(group.name)}"><div class="group-card-top"><div class="group-card-title-wrap"><span class="group-emoji" style="background:${group.tone === 'peach' ? '#fff0e4' : group.tone === 'mint' ? '#e5f4eb' : '#f0eaff'}">${group.emoji}</span><div><h3>${escapeHtml(group.name)}</h3><div class="group-card-subtitle">Created ${formatDate(group.createdAt || todayISO())}</div></div></div><span class="icon icon-more-horizontal" style="color:#a0aca8"></span></div><p class="group-card-desc">${escapeHtml(group.description || 'A shared space for the expenses that belong together.')}</p><div class="group-card-metrics"><div><small>Total recorded spend</small><strong>${moneyShort(spend)}</strong></div><div><small>Budget used</small><strong>${group.budget ? `${budgetPct}%` : '—'}</strong></div></div>${group.budget ? `<div class="budget-meter ${budgetPct >= 100 ? 'over' : budgetPct >= 80 ? 'warning' : ''}" style="height:4px;margin-top:10px"><span style="width:${Math.min(100,budgetPct)}%"></span></div>` : ''}<div class="group-card-members"><div>${avatarStack(group.members, 4)}<span style="font-size:10px;color:#95a39d;margin-left:7px">${group.members.length} people</span></div><span class="group-open-label">Open group <span class="icon icon-arrow-up-right"></span></span></div><div style="margin-top:12px;display:flex;align-items:center;justify-content:space-between"><span style="font-size:10px;color:#9aa6a2">Your balance</span><strong class="${balanceClass(balance)}" style="font-size:11px">${balance > 0 ? '+' : balance < 0 ? '−' : ''}${moneyShort(Math.abs(balance))}</strong></div></article>`;
  }).join('');
  return `${pageHeader('ALL TOGETHER NOW', 'Your groups', 'A place for every trip, flat, project, and spontaneous plan.', `${btn('New group', 'open-create-group', 'primary', 'plus')}`)}<div class="group-grid">${cards}<button class="create-group-card" data-action="open-create-group"><span class="create-plus">+</span><strong>Create a new group</strong><p>Start a shared space for your next plan.</p></button></div>`;
}

function renderGroupDetail() {
  const group = groupById(state.selectedGroupId);
  if (!group) return renderGroups();
  const spend = totalGroupSpend(group.id), balance = netBalance('sab', group.id), members = groupBalances(group.id).sort((a, b) => b.balance - a.balance), expenses = getRecentExpenses(20, group.id);
  const canManageGroup = (group.ownerId || 'sab') === 'sab';
  const groupActions = `${btn('Group settings', 'open-group-settings', 'outline', 'settings')} ${canManageGroup ? btn('Add member', 'open-add-member', 'outline', 'users') : ''} ${btn('Add expense', 'open-expense', 'primary', 'plus')}`;
  return `${pageHeader('YOUR SPACE', escapeHtml(group.name), escapeHtml(group.description || 'Keep the expenses and balances for this group in one place.'), groupActions)}
    <section class="card group-detail-hero"><div class="group-detail-title"><span class="group-emoji" style="background:${group.tone === 'peach' ? '#fff0e4' : group.tone === 'mint' ? '#e5f4eb' : '#f0eaff'}">${group.emoji}</span><div><h2>${escapeHtml(group.name)}</h2><p>${group.members.length} members <span style="padding:0 4px;color:#c0cbc5">·</span> Started ${formatDate(group.createdAt || todayISO())}</p></div></div><div class="detail-stat-line"><div><small>Group spend</small><strong>${money(spend)}</strong></div><div><small>Budget</small><strong>${group.budget ? money(group.budget) : 'Not set'}</strong></div><div><small>Your position</small><strong class="${balanceClass(balance)}">${balance > 0 ? '+' : balance < 0 ? '−' : ''}${money(Math.abs(balance))}</strong></div></div></section>
    <div class="detail-content-grid section-gap"><section class="card"><div class="card-header"><div><h2 class="card-title">Expenses in this group</h2><p class="card-description">Most recent activity first</p></div><button class="text-link" data-page="expenses">View all <span>↗</span></button></div>${renderExpenseTable(expenses)}</section><section class="card"><div class="card-header"><div><h2 class="card-title">Member balances</h2><p class="card-description">Based on expenses and recorded settlements</p></div><button class="text-link" data-page="settlements">Settle up <span>↗</span></button></div><div class="card-body">${members.map(m => `<div class="member-row">${avatar(m.memberId)}<div class="member-copy"><strong>${escapeHtml(m.name)} ${m.memberId === 'sab' ? '<span style="color:#99a8a3;font-weight:500">(you)</span>' : ''}</strong><small>Paid ${money(m.paid)} · Share ${money(m.share)}</small></div><div class="member-balance"><strong class="${balanceClass(m.balance)}">${m.balance > 0 ? '+' : m.balance < 0 ? '−' : ''}${money(Math.abs(m.balance))}</strong><small>${m.balance > 0 ? 'to receive' : m.balance < 0 ? 'to pay' : 'settled'}</small></div></div>`).join('')}</div><div class="divider"></div><div class="card-body" style="padding-top:13px"><button class="button button-outline" style="width:100%" data-action="open-add-member"><span class="icon icon-plus"></span>Add someone to this group</button></div></section></div>`;
}

function renderExpenses() {
  let expenses = [...state.expenses].sort((a, b) => b.date.localeCompare(a.date));
  const query = state.searchQuery.trim().toLowerCase();
  if (query) expenses = expenses.filter(e => `${e.description} ${e.category} ${person(e.paidBy).name} ${groupById(e.groupId)?.name}`.toLowerCase().includes(query));
  return `${pageHeader('THE LEDGER', 'Expenses', 'Every shared cost, with the person who paid and the people included.', `${btn('Add expense', 'open-expense', 'primary', 'plus')}`)}
    <section class="stats-grid" style="margin-bottom:18px"><article class="card stat-card"><div class="stat-top"><span class="stat-label">Recorded expenses</span><span class="stat-icon green"><span class="icon icon-receipt"></span></span></div><div class="stat-value">${state.expenses.length}</div><div class="stat-foot">Across ${state.groups.length} groups</div></article><article class="card stat-card"><div class="stat-top"><span class="stat-label">Total amount</span><span class="stat-icon blue"><span class="icon icon-wallet"></span></span></div><div class="stat-value">${moneyShort(totalSpend())}</div><div class="stat-foot">Stored in whole paise units</div></article><article class="card stat-card"><div class="stat-top"><span class="stat-label">Your payments</span><span class="stat-icon amber"><span class="icon icon-arrow-up-right"></span></span></div><div class="stat-value">${moneyShort(state.expenses.filter(e => e.paidBy === 'sab').reduce((s,e)=>s+e.amount,0))}</div><div class="stat-foot">Expenses you paid for</div></article><article class="card stat-card"><div class="stat-top"><span class="stat-label">Categories</span><span class="stat-icon purple"><span class="icon icon-layers"></span></span></div><div class="stat-value">${new Set(state.expenses.map(e => e.category)).size}</div><div class="stat-foot">Types of shared costs</div></article></section>
    <section class="card"><div class="card-header"><div><h2 class="card-title">All expenses</h2><p class="card-description">${query ? `Search results for “${escapeHtml(state.searchQuery)}”` : 'Search, review, edit, or remove a recorded expense.'}</p></div><div class="heading-actions"><select class="inline-select" id="expense-group-filter" aria-label="Filter by group"><option value="all">All groups</option>${groupSelectOptions('')}</select><button class="button button-outline button-small" data-action="export-csv"><span class="icon icon-download"></span>Export CSV</button></div></div><div id="expense-table-holder">${renderExpenseTable(filterExpenseGroup(expenses, $('#expense-group-filter')?.value || 'all'))}</div></section>`;
}
function filterExpenseGroup(expenses, groupId) { return groupId === 'all' || !groupId ? expenses : expenses.filter(e => e.groupId === groupId); }

function ensureSimulatorSelection() {
  let e = expenseById(state.simExpenseId);
  if (!e || e.groupId !== state.selectedGroupId) {
    e = groupExpenses(state.selectedGroupId)[0] || null;
    state.simExpenseId = e?.id || null;
    state.simParticipants = null;
    state.simValues = {};
  }
  if (e && !state.simParticipants) state.simParticipants = [...e.participants];
  return e;
}
function currentSimMethod() { return state.simMethod || 'EQUAL'; }
function defaultSimValues(expense, method, ids) {
  if (!expense) return {};
  if (method === 'EXACT') return Object.fromEntries(ids.map(id => [id, (rupees(expense.amount) / ids.length).toFixed(2)]));
  if (method === 'PERCENTAGE') return Object.fromEntries(ids.map(id => [id, (100 / ids.length).toFixed(2)]));
  return {};
}
function getSimulatorConfig(expense) {
  const ids = [...new Set((state.simParticipants || expense?.participants || []).filter(id => isMember(expense?.groupId, id)))];
  const method = currentSimMethod();
  const values = { ...defaultSimValues(expense, method, ids), ...(state.simValues || {}) };
  const calc = expense ? calcShares(expense.amount, ids, method, values) : { error: 'Choose an expense to preview.' };
  return { ids, method, values, calc };
}
function simulatorCustomFields(expense, config) {
  if (!expense || config.method === 'EQUAL') return '';
  const hint = config.method === 'EXACT' ? 'Enter each person’s share in rupees. The sum must match the expense exactly.' : 'Percentages must add up to exactly 100%. Amounts are rounded in paise, with remainders allocated consistently.';
  return `<div class="sim-custom-rows">${config.ids.map(id => `<div class="sim-custom-row">${avatar(id, 'avatar-sm')}<span class="custom-name">${escapeHtml(person(id).name)}</span><span class="custom-field-wrap"><span class="custom-prefix">${config.method === 'EXACT' ? '₹' : '%'}</span><input class="sim-share-input" data-sim-value="${id}" type="number" min="0" step="0.01" value="${escapeHtml(config.values[id] ?? '')}" aria-label="${escapeHtml(person(id).name)} ${config.method === 'EXACT' ? 'share in rupees' : 'percentage'}" /></span></div>`).join('')}</div><p class="field-hint">${hint}</p>`;
}
function renderSimulatorResults(expense, config) {
  if (!expense) return `<div class="sim-result-banner"><p class="page-eyebrow">YOUR PREVIEW</p><h3>Nothing to compare yet</h3><p>Add an expense first, then the simulator can show what a different split would change.</p></div><div class="sim-result-body">${emptyState('No expense selected', 'Add an expense to this group to see a split comparison.', 'Add an expense', 'open-expense')}</div>`;
  const calc = config.calc;
  const current = expense.shares || {};
  const valid = Boolean(calc.shares);
  const rows = config.ids.map(id => {
    const proposed = valid ? (calc.shares[id] || 0) : 0;
    const before = current[id] || 0;
    const diff = proposed - before;
    return `<div class="sim-share-row"><div class="sim-share-person">${avatar(id, 'avatar-xs')}<strong>${escapeHtml(person(id).name)}</strong></div><div class="sim-current">${money(before)}</div><div class="sim-proposed">${valid ? money(proposed) : '—'}${valid && diff !== 0 ? `<span class="sim-diff ${diff < 0 ? 'negative' : ''}">${diff > 0 ? '+' : '−'}${money(Math.abs(diff))}</span>` : valid ? `<span class="sim-diff">No change</span>` : ''}</div></div>`;
  }).join('');
  const currentTotal = Object.values(current).reduce((sum, amount) => sum + amount, 0);
  const proposedTotal = valid ? Object.values(calc.shares).reduce((sum, amount) => sum + amount, 0) : 0;
  const bannerTitle = valid ? 'Here’s the other version.' : 'One quick fix first.';
  const intro = valid ? 'A preview only. Nothing changes until you confirm the new split.' : 'The numbers need to add up before this version can be applied.';
  return `<div class="sim-result-banner"><p class="page-eyebrow">YOUR PREVIEW</p><h3>${bannerTitle}</h3><p>${intro}</p></div><div class="sim-result-body"><div class="sim-compare-head"><span>Member</span><span style="text-align:right">Current</span><span style="text-align:right">Proposed</span></div>${rows || `<div class="empty-state"><p>Select at least one participant to compare shares.</p></div>`}<div class="sim-total-row"><span>Share total</span><strong>${valid ? money(proposedTotal) : money(currentTotal)}</strong></div><div class="sim-validation ${valid && proposedTotal === expense.amount ? 'valid' : 'invalid'}">${valid && proposedTotal === expense.amount ? `<span class="icon icon-check-circle"></span> This split adds up to ${money(expense.amount)} exactly. The saved expense is untouched.` : escapeHtml(calc.error || 'The proposed shares must equal the expense total.')}</div><div class="sim-footnote">“Fair” depends on what your group agrees to. Spliz shows the consequences of a rule; it doesn’t decide which rule is morally right.</div><div class="sim-actions"><button class="button button-outline" data-action="reset-simulator">Discard preview</button><button class="button button-primary" data-action="apply-simulator" ${valid && proposedTotal === expense.amount ? '' : 'disabled'}>Confirm new split <span class="icon icon-arrow"></span></button></div></div>`;
}
function renderSimulator() {
  const expense = ensureSimulatorSelection();
  const config = getSimulatorConfig(expense);
  const group = groupById(state.selectedGroupId);
  const expenseOptions = groupExpenses(state.selectedGroupId).sort((a,b) => b.date.localeCompare(a.date)).map(e => `<option value="${e.id}" ${e.id === expense?.id ? 'selected' : ''}>${escapeHtml(e.description)} · ${money(e.amount)}</option>`).join('');
  return `${pageHeader('TRY BEFORE YOU CHANGE IT', 'Fairness simulator', 'Compare a different participant list or split rule before you touch the saved expense.', `<label style="display:flex;align-items:center;gap:8px;color:#85948f;font-size:10px;font-weight:700">GROUP <select class="inline-select" id="sim-group-select">${groupSelectOptions(state.selectedGroupId)}</select></label>`)}
    <div class="simulator-layout"><section class="card"><div class="card-header"><div><div class="sim-step-label"><span class="step-number">01</span> Choose the expense</div><p class="card-description">Start with an existing expense from ${escapeHtml(group?.name || 'this group')}.</p></div></div><div class="card-body"><select class="field" id="sim-expense-select" aria-label="Choose an expense" ${expenseOptions ? '' : 'disabled'}>${expenseOptions || '<option value="">No expenses yet</option>'}</select>${expense ? `<div class="sim-expense-card"><div class="sim-expense-main"><span class="expense-category-icon" style="background:${categoryMeta(expense.category).bg}">${categoryMeta(expense.category).emoji}</span><div><strong>${escapeHtml(expense.description)}</strong><small>Paid by ${escapeHtml(person(expense.paidBy).name)} · ${formatDate(expense.date)}</small></div><div class="sim-expense-amount">${money(expense.amount)}</div></div></div>` : ''}<div class="sim-field-row"><div class="sim-step-label"><span class="step-number">02</span> Who should share it?</div><p class="card-description" style="margin:7px 0 11px">Uncheck anyone who did not take part. They will no longer receive a share in this proposal.</p><div class="participant-grid">${(group?.members || []).map(id => `<div class="participant-option"><input type="checkbox" id="sim-part-${id}" data-sim-participant="${id}" ${config.ids.includes(id) ? 'checked' : ''} /><label for="sim-part-${id}">${avatar(id, 'avatar-sm')}<span><strong>${escapeHtml(person(id).name)}</strong><small>${(expense?.participants || []).includes(id) ? 'Included today' : 'Not in current split'}</small></span><span class="participant-check">${config.ids.includes(id) ? '✓' : ''}</span></label></div>`).join('')}</div></div><div class="sim-field-row"><div class="sim-step-label"><span class="step-number">03</span> Choose a rule</div><p class="card-description" style="margin:7px 0 10px">Use an even split, assign exact shares, or divide by percentage.</p><div class="form-grid"><div class="form-field full"><label class="form-label" for="sim-method">Split method</label><select id="sim-method" class="field"><option value="EQUAL" ${config.method === 'EQUAL' ? 'selected' : ''}>Equal split</option><option value="EXACT" ${config.method === 'EXACT' ? 'selected' : ''}>Exact amounts</option><option value="PERCENTAGE" ${config.method === 'PERCENTAGE' ? 'selected' : ''}>Percentage split</option></select></div></div><div id="sim-custom-fields">${simulatorCustomFields(expense, config)}</div></div></div></section><section class="card sim-result-panel" id="sim-result-panel">${renderSimulatorResults(expense, config)}</section></div>`;
}

function renderSettlements() {
  const group = groupById(state.selectedGroupId) || state.groups[0];
  if (!group) return `${pageHeader('BALANCES, WITHOUT THE GUESSWORK', 'Settle up', 'Suggestions bring the remaining balances together.')}<div class="card">${emptyState('Create a group first', 'Add a group before tracking balances and settlements.', 'Create a group', 'open-create-group')}</div>`;
  const balances = groupBalances(group.id), suggestions = settlementSuggestions(group.id), totalToSettle = suggestions.reduce((s, t) => s + t.amount, 0);
  const netTotal = balances.reduce((s, b) => s + b.balance, 0);
  const recorded = groupSettlements(group.id);
  return `${pageHeader('BALANCES, WITHOUT THE GUESSWORK', 'Settle up', 'A practical payment plan for the selected group. Suggestions are not payments until someone records them.', `<label style="display:flex;align-items:center;gap:8px;color:#85948f;font-size:10px;font-weight:700">GROUP <select class="inline-select" id="settlement-group-select">${groupSelectOptions(group.id)}</select></label> ${btn('Record a payment', 'open-settlement', 'primary', 'plus')}`)}
    <section class="settle-hero"><div><p class="page-eyebrow">${escapeHtml(group.name)}</p><h2>Let’s clear the little tabs.</h2><p>${suggestions.length ? `${suggestions.length} suggested transfer${suggestions.length === 1 ? '' : 's'} can bring this group's balances back to zero.` : 'Everyone is settled based on the expenses and payments recorded so far.'}</p></div><div class="settle-hero-metrics"><div><small>Suggested transfers</small><strong>${moneyShort(totalToSettle)}</strong></div><div><small>Recorded payments</small><strong>${recorded.length}</strong></div><div><small>Balance check</small><strong style="color:${netTotal === 0 ? '#d9f277' : '#ffb4a9'}">${netTotal === 0 ? '✓ Zero' : 'Review'}</strong></div></div></section>
    <div class="settle-layout"><section class="card"><div class="card-header"><div><h2 class="card-title">Where everyone stands</h2><p class="card-description">Positive means they are owed. Negative means they owe.</p></div><span class="pill pill-gray">${balances.length} members</span></div><div class="card-body">${balances.sort((a,b)=>b.balance-a.balance).map(b => `<div class="balance-member-row"><div class="balance-member">${avatar(b.memberId)}<span><strong>${escapeHtml(b.name)} ${b.memberId === 'sab' ? '(you)' : ''}</strong><small>Paid ${money(b.paid)} · share ${money(b.share)}</small></span></div><div class="balance-detail">${b.balance > 0 ? 'To receive' : b.balance < 0 ? 'To pay' : 'No balance'}</div><div class="balance-amount"><strong class="${balanceClass(b.balance)}">${b.balance > 0 ? '+' : b.balance < 0 ? '−' : ''}${money(Math.abs(b.balance))}</strong></div></div>`).join('')}</div></section>
      <section class="card"><div class="card-header"><div><h2 class="card-title">Suggested transfers</h2><p class="card-description">A smaller set of payments to clear the same balances.</p></div><span class="pill pill-green">${suggestions.length} transfer${suggestions.length === 1 ? '' : 's'}</span></div><div class="card-body">${suggestions.length ? suggestions.map(t => `<div class="transfer-card"><div class="transfer-card-head"><span class="pill pill-amber">Suggested</span><strong>${money(t.amount)}</strong></div><div class="transfer-flow"><div class="transfer-person">${avatar(t.from, 'avatar-sm')}<span>${escapeHtml(person(t.from).name)}</span></div><span class="transfer-arrow icon icon-arrow"></span><div class="transfer-person" style="justify-content:flex-end">${avatar(t.to, 'avatar-sm')}<span>${escapeHtml(person(t.to).name)}</span></div></div><div class="transfer-note">${escapeHtml(person(t.from).name)} can pay ${escapeHtml(person(t.to).name)} ${money(t.amount)} to reduce the outstanding balance.</div><button class="button button-outline button-small" style="width:100%;margin-top:11px" data-action="record-suggested" data-from="${t.from}" data-to="${t.to}" data-amount="${t.amount}">Record payment made</button></div>`).join('') : `<div class="empty-state"><div class="empty-state-icon"><span class="icon icon-check-circle"></span></div><h3>Everyone is square.</h3><p>There are no suggested transfers for this group right now.</p></div>`}<div class="settings-note" style="margin-top:13px;margin-bottom:0"><strong>Keep the distinction clear:</strong> these are suggestions. Only use “Record payment made” after the payment has actually happened or has been acknowledged.</div></div></section></div>
    <section class="card section-gap"><div class="card-header"><div><h2 class="card-title">Recorded payments</h2><p class="card-description">Payments already acknowledged in this workspace.</p></div><span class="pill pill-gray">${recorded.length} records</span></div><div class="card-body">${recorded.length ? recorded.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(s => `<div class="settlement-row"><div class="settlement-avatars">${avatar(s.from, 'avatar-sm')}${avatar(s.to, 'avatar-sm')}</div><div class="settlement-person-copy"><strong>${escapeHtml(person(s.from).name)} <span style="color:#9aa7a4;font-weight:400">paid</span> ${escapeHtml(person(s.to).name)}</strong><small>${formatDate(s.date)}${s.note ? ` · ${escapeHtml(s.note)}` : ''}</small></div><span class="pill pill-green">Recorded</span><div class="settlement-amount">${money(s.amount)}</div></div>`).join('') : `<p class="muted" style="font-size:11px">No recorded payments in this group yet.</p>`}</div></section>`;
}

function renderActivity() {
  const filter = state.activityFilter || 'all';
  const activities = [...state.activities].filter(a => filter === 'all' || a.type === filter).sort((a,b)=>b.date.localeCompare(a.date));
  const grouped = [];
  activities.forEach(a => {
    const day = formatDate(a.date.slice(0,10));
    let g = grouped[grouped.length - 1]; if (!g || g.day !== day) grouped.push(g = { day, items: [] });
    g.items.push(a);
  });
  const items = grouped.length ? grouped.map(g => `<div class="timeline-day">${g.day}</div>${g.items.map(a => {
    const group = groupById(a.groupId), p = person(a.actor); const expense = a.expenseId ? expenseById(a.expenseId) : null;
    const icon = a.type === 'settlement' ? 'exchange' : a.type === 'member' ? 'users' : 'receipt';
    const bg = a.type === 'settlement' ? '#e2f5e9' : a.type === 'member' ? '#edf3ff' : '#fff1e4';
    const color = a.type === 'settlement' ? '#20875d' : a.type === 'member' ? '#5276b9' : '#c17e3e';
    const time = new Date(a.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    return `<div class="timeline-event"><span class="timeline-icon" style="background:${bg};color:${color}"><span class="icon icon-${icon}"></span></span><div class="timeline-content"><p><strong>${escapeHtml(p.name)}</strong> ${escapeHtml(a.message)}${a.amount ? ` <strong>${money(a.amount)}</strong>` : ''}${group ? ` in <strong>${escapeHtml(group.name)}</strong>` : ''}.</p><small>${time}${expense ? ` · ${escapeHtml(expense.category || 'Expense')}` : ''}</small></div>${a.type === 'expense' && expense ? `<button class="icon-button" data-action="edit-expense" data-id="${expense.id}" title="View expense"><span class="icon icon-chevron-right"></span></button>` : ''}</div>`;
  }).join('')}`).join('') : emptyState('No activity matches this filter', 'Try another activity type, or add a new expense to get things moving.', 'Add expense', 'open-expense');
  return `${pageHeader('THE PAPER TRAIL', 'Activity', 'A readable history of changes across your shared spaces.', `${btn('Add expense', 'open-expense', 'primary', 'plus')}`)}<section class="card"><div class="card-header"><div><h2 class="card-title">Recent activity</h2><p class="card-description">Changes are based on recorded facts in this demo workspace.</p></div><span class="pill pill-gray">${state.activities.length} events</span></div><div class="card-body"><div class="activity-filter-row"><div class="filter-pills"><button class="filter-pill ${filter === 'all' ? 'active' : ''}" data-activity-filter="all">Everything</button><button class="filter-pill ${filter === 'expense' ? 'active' : ''}" data-activity-filter="expense">Expenses</button><button class="filter-pill ${filter === 'settlement' ? 'active' : ''}" data-activity-filter="settlement">Settlements</button><button class="filter-pill ${filter === 'member' ? 'active' : ''}" data-activity-filter="member">Members</button></div><span style="font-size:10px;color:#9ba7a3">Newest first</span></div><div class="timeline">${items}</div></div></section>`;
}

function renderBudget() {
  const group = groupById(state.selectedGroupId) || state.groups[0];
  const groupId = group?.id;
  const spend = groupId ? totalGroupSpend(groupId) : 0;
  const budget = group?.budget || 0;
  const pct = budget ? Math.round(spend / budget * 100) : 0;
  const byCategory = {};
  groupExpenses(groupId).forEach(e => { byCategory[e.category || 'Other'] = (byCategory[e.category || 'Other'] || 0) + e.amount; });
  const categories = Object.entries(byCategory).sort((a,b)=>b[1]-a[1]);
  const maxCat = Math.max(1, ...categories.map(c => c[1]));
  const groupOptions = groupSelectOptions(groupId);
  return `${pageHeader('SPEND WITH A LITTLE MORE CLARITY', 'Budget & insights', 'A lightweight view of where the group’s money is going. Budgets are optional, not a scorecard.', `<label style="display:flex;align-items:center;gap:8px;color:#85948f;font-size:10px;font-weight:700">GROUP <select class="inline-select" id="budget-group-select">${groupOptions}</select></label> ${btn('Set budget', 'open-budget', 'primary', 'target')}`)}
    <div class="budget-layout"><section class="card budget-main-card"><div class="budget-head"><div><p class="page-eyebrow">${escapeHtml(group?.name || 'Your group')}</p><h2 class="card-title" style="font-size:16px">Budget check-in</h2><p class="card-description">${group?.budget ? 'Recorded group expenses compared with your target.' : 'Set a target to see how spending is tracking.'}</p></div><span class="stat-icon green"><span class="icon icon-target"></span></span></div>${group?.budget ? `<div class="budget-amount">${money(spend)} <small>of ${money(budget)}</small></div><div class="budget-meter ${pct >= 100 ? 'over' : pct >= 80 ? 'warning' : ''}"><span style="width:${Math.min(100,pct)}%"></span></div><div class="budget-meter-labels"><span>${pct}% used</span><span>${money(Math.max(0,budget-spend))} remaining</span></div><div class="settings-note" style="margin-top:18px;margin-bottom:0">${pct >= 100 ? '<strong>Budget reached:</strong> spending is at or above the group target. Review upcoming costs together.' : pct >= 80 ? '<strong>Getting close:</strong> the group has crossed 80% of its budget. It may be worth checking what is still planned.' : `<strong>Room left:</strong> this group has used ${pct}% of its target so far.`}</div>` : `<div class="empty-state"><div class="empty-state-icon"><span class="icon icon-target"></span></div><h3>No budget set for this group</h3><p>Choose a target amount to start tracking the group’s recorded spending.</p>${btn('Set a budget', 'open-budget', 'primary', 'plus')}</div>`}</section>
    <section class="card"><div class="card-header"><div><h2 class="card-title">Spend by category</h2><p class="card-description">Based on expenses recorded in this group.</p></div><span class="pill pill-gray">${categories.length} categories</span></div><div class="card-body">${categories.length ? categories.map(([name, amount]) => { const meta = categoryMeta(name); return `<div class="budget-category-row"><span class="budget-category-icon" style="background:${meta.bg}">${meta.emoji}</span><div class="budget-category-copy"><strong>${escapeHtml(name)}</strong><small>${Math.round(amount / Math.max(1,spend) * 100)}% of total</small><div class="budget-category-bar"><span style="width:${Math.max(2,amount/maxCat*100)}%"></span></div></div><div class="budget-category-value">${money(amount)}</div></div>`; }).join('') : `<p class="muted" style="font-size:11px">Once expenses are recorded, the category breakdown will appear here.</p>`}</div></section></div>
    <div class="insight-grid section-gap"><article class="card insight-card"><div class="insight-label">Average expense</div><div class="insight-value">${groupExpenses(groupId).length ? money(Math.round(spend / groupExpenses(groupId).length)) : '₹0.00'}</div><div class="insight-meta">Per recorded expense</div></article><article class="card insight-card"><div class="insight-label">Largest expense</div><div class="insight-value">${groupExpenses(groupId).length ? money(Math.max(...groupExpenses(groupId).map(e=>e.amount))) : '₹0.00'}</div><div class="insight-meta">Highest single entry</div></article><article class="card insight-card"><div class="insight-label">People in the group</div><div class="insight-value">${group?.members.length || 0}</div><div class="insight-meta">Selected group members</div></article></div>`;
}

function renderPersonCard(id, context = 'search') {
  const p = profileFor(id); const status = relationship(id); const initials = p.initials || memberInitials(p.name);
  let actions = '';
  if (context === 'friends') actions = `<button class="button button-outline button-small" data-action="view-user-qr" data-user-id="${id}">Profile QR</button><button class="button button-quiet button-small" data-action="remove-friend" data-user-id="${id}">Remove</button>`;
  else if (status === 'friend') actions = `<span class="social-status good"><span>✓</span> Friends</span><button class="button button-outline button-small" data-action="invite-user-to-group" data-user-id="${id}">Add to group</button><button class="button button-quiet button-small" data-action="view-user-qr" data-user-id="${id}">View QR</button>`;
  else if (status === 'incoming') actions = `<button class="button button-primary button-small" data-action="accept-friend-request" data-user-id="${id}">Accept</button><button class="button button-outline button-small" data-action="invite-user-to-group" data-user-id="${id}">Invite to group</button><button class="button button-quiet button-small" data-action="decline-friend-request" data-user-id="${id}">Decline</button>`;
  else if (status === 'outgoing') actions = `<span class="social-status pending">Request sent</span><button class="button button-outline button-small" data-action="invite-user-to-group" data-user-id="${id}">Invite to group</button><button class="button button-quiet button-small" data-action="cancel-friend-request" data-user-id="${id}">Cancel</button>`;
  else actions = `<button class="button button-primary button-small" data-action="send-friend-request" data-user-id="${id}"><span>+</span> Add friend</button><button class="button button-outline button-small" data-action="invite-user-to-group" data-user-id="${id}">Invite to group</button><button class="button button-quiet button-small" data-action="view-user-qr" data-user-id="${id}">Profile QR</button>`;
  const maskedMobile = p.mobile ? p.mobile.replace(/(\+?\d[\d\s-]{3,7})\d{3}(\d{2})$/, '$1•••$2') : 'Not shared';
  const contact = state.preferences?.discoverability?.showEmailToFriends && status === 'friend' ? p.email : 'Email hidden';
  return `<article class="social-person-card"><span class="avatar ${p.avatarClass || 'avatar-dev'} social-avatar">${escapeHtml(initials)}</span><div class="social-person-copy"><strong>${escapeHtml(p.name)}</strong><small>${status === 'friend' ? 'Connected on Spliz' : 'Spliz member'} · ${escapeHtml(contact)}</small><div class="social-contact-hint">${status === 'friend' ? 'Friend' : `Mobile ${escapeHtml(maskedMobile)}`}</div></div><div class="social-person-actions">${actions}</div></article>`;
}
function renderFriendRequestCard(request, kind = 'incoming') {
  const id = request.userId; const p = profileFor(id);
  const buttons = kind === 'incoming'
    ? `<button class="button button-primary button-small" data-action="accept-friend-request" data-user-id="${id}">Accept</button><button class="button button-outline button-small" data-action="decline-friend-request" data-user-id="${id}">Decline</button>`
    : `<span class="social-status pending">Waiting for acceptance</span><button class="button button-quiet button-small" data-action="cancel-friend-request" data-user-id="${id}">Cancel request</button>`;
  return `<article class="social-request-card"><span class="avatar ${p.avatarClass || 'avatar-dev'} social-avatar">${escapeHtml(p.initials || memberInitials(p.name))}</span><div class="social-person-copy"><strong>${escapeHtml(p.name)}</strong><small>${kind === 'incoming' ? 'Wants to connect with you' : 'Friend request sent'} · ${escapeHtml(request.createdAt || 'Recently')}</small></div><div class="social-person-actions">${buttons}</div></article>`;
}
function renderFriends() {
  const tab = state.social.activeTab || 'friends';
  const tabs = [['friends','My friends',state.social.friends.length],['requests','Requests',state.social.friendRequestsIn.length + state.social.groupInvitesIn.length],['find','Find people',null],['qr','My QR',null]];
  let content = '';
  if (tab === 'friends') {
    const friendCards = state.social.friends.map(id => renderPersonCard(id, 'friends')).join('');
    content = `<div class="social-layout"><section class="card"><div class="card-header"><div><h2 class="card-title">Your friends</h2><p class="card-description">Only accepted connections appear here.</p></div><span class="pill pill-gray">${state.social.friends.length} friends</span></div><div class="social-card-list">${friendCards || `<div class="empty-state"><h3>Your circle starts here</h3><p>Search for someone by name, mobile number or UPI ID and send a request.</p><button class="button button-primary" data-action="friend-tab" data-tab="find">Find people</button></div>`}</div></section><aside class="card profile-qr-mini"><div class="card-header"><div><h2 class="card-title">Your Spliz profile</h2><p class="card-description">A handy way to connect in person.</p></div><span class="pill pill-green">Demo QR</span></div><div class="mini-qr-frame"><img src="./assets/qr/qr-sab.png" alt="Demo QR code for the current Spliz profile" /></div><h3>${escapeHtml(currentUserName())}</h3><p>Share your profile QR to make it easier for friends to find you.</p><button class="button button-outline" data-action="friend-tab" data-tab="qr">Open QR & scanner</button></aside></div>`;
  } else if (tab === 'requests') {
    const incomingFriends = state.social.friendRequestsIn.map(r => renderFriendRequestCard(r, 'incoming')).join('');
    const outgoingFriends = state.social.friendRequestsOut.map(r => renderFriendRequestCard(r, 'outgoing')).join('');
    const incomingGroups = state.social.groupInvitesIn.map(inv => `<article class="social-request-card"><span class="social-emoji-avatar">${escapeHtml(inv.emoji || '👥')}</span><div class="social-person-copy"><strong>${escapeHtml(inv.groupName)}</strong><small>${escapeHtml(profileFor(inv.from).name)} invited you to join · ${escapeHtml(inv.createdAt || 'Recently')}</small><p>${escapeHtml(inv.description || 'A shared group invitation.')}</p></div><div class="social-person-actions"><button class="button button-primary button-small" data-action="accept-group-invite" data-invite-id="${inv.id}">Accept & join</button><button class="button button-quiet button-small" data-action="decline-group-invite" data-invite-id="${inv.id}">Decline</button></div></article>`).join('');
    const outgoingGroups = state.social.groupInvitesOut.map(inv => `<article class="social-request-card"><span class="social-emoji-avatar">${escapeHtml(groupById(inv.groupId)?.emoji || '👥')}</span><div class="social-person-copy"><strong>${escapeHtml(profileFor(inv.userId).name)}</strong><small>Invited to ${escapeHtml(groupById(inv.groupId)?.name || 'a group')} · Waiting for acceptance</small></div><div class="social-person-actions"><span class="social-status pending">Pending</span><button class="button button-quiet button-small" data-action="cancel-group-invite" data-invite-id="${inv.id}">Cancel</button><button class="button button-outline button-small" data-action="simulate-group-accept" data-invite-id="${inv.id}" title="Demo-only control">Simulate acceptance</button></div></article>`).join('');
    content = `<div class="social-section-stack"><section class="card"><div class="card-header"><div><h2 class="card-title">Friend requests received</h2><p class="card-description">You're in control of who enters your friends list.</p></div><span class="pill pill-gray">${state.social.friendRequestsIn.length} pending</span></div><div class="social-card-list">${incomingFriends || '<div class="social-empty-line">No incoming friend requests.</div>'}</div></section><section class="card"><div class="card-header"><div><h2 class="card-title">Friend requests sent</h2><p class="card-description">Cancel a request any time before it is accepted.</p></div></div><div class="social-card-list">${outgoingFriends || '<div class="social-empty-line">No outgoing friend requests.</div>'}</div></section><section class="card"><div class="card-header"><div><h2 class="card-title">Group invitations received</h2><p class="card-description">Accept to join the group; declining leaves your account out.</p></div><span class="pill pill-gray">${state.social.groupInvitesIn.length} pending</span></div><div class="social-card-list">${incomingGroups || '<div class="social-empty-line">No incoming group invitations.</div>'}</div></section><section class="card"><div class="card-header"><div><h2 class="card-title">Group invitations sent</h2><p class="card-description">Non-friends are not added to a group until they accept.</p></div></div><div class="social-card-list">${outgoingGroups || '<div class="social-empty-line">No outgoing group invitations.</div>'}</div></section><p class="demo-callout"><strong>Demo mode:</strong> requests are saved only in this browser. “Simulate acceptance” demonstrates the recipient response without sending a real notification.</p></div>`;
  } else if (tab === 'find') {
    content = `<section class="card"><div class="card-header"><div><h2 class="card-title">Find someone on Spliz</h2><p class="card-description">Search people who have opted in to be found through that identifier.</p></div><span class="pill pill-green">Privacy-aware</span></div><div class="people-search-form"><div class="form-field"><label class="form-label" for="people-search-type">Search using</label><select class="field" id="people-search-type"><option value="name" ${state.social.searchType==='name'?'selected':''}>Name · partial match</option><option value="mobile" ${state.social.searchType==='mobile'?'selected':''}>Mobile number · exact match</option><option value="upi" ${state.social.searchType==='upi'?'selected':''}>UPI ID · exact match</option></select></div><div class="form-field"><label class="form-label" for="people-search">${state.social.searchType === 'name' ? 'Person’s name' : state.social.searchType === 'mobile' ? 'Full mobile number' : 'Full UPI ID'}</label><input class="field" id="people-search" value="${escapeHtml(state.social.searchQuery)}" placeholder="${state.social.searchType === 'name' ? 'Try “Nisha” or “Rahul”' : state.social.searchType === 'mobile' ? 'Enter the exact mobile number' : 'Enter the exact UPI ID'}" ${state.social.searchType==='mobile'?'inputmode="tel"':''} autocomplete="off" /><p class="field-hint">Names support partial matching. Mobile numbers and UPI IDs require an exact match. Hidden identifiers do not appear in search.</p></div><button class="button button-primary" data-action="search-people"><span class="icon icon-search"></span> Search</button></div><div id="people-results" class="social-card-list">${renderPeopleResultsMarkup()}</div></section><section class="card social-privacy-strip"><div class="social-privacy-icon">♧</div><div><strong>You control how people find you</strong><p>Change name, mobile and UPI discoverability in Settings → Security & Privacy. The demo directory is fictional and local to this browser.</p></div><button class="button button-outline button-small" data-action="goto-security-settings">Privacy settings</button></section>`;
  } else {
    const id = state.social.selectedQrUser || 'sab'; const p = profileFor(id); const isSelf = id === 'sab';
    const scanned = state.social.scannedUserId ? profileFor(state.social.scannedUserId) : null;
    content = `<div class="qr-page-grid"><section class="card qr-profile-card"><div class="card-header"><div><h2 class="card-title">${isSelf ? 'Your profile QR' : `${escapeHtml(p.name)}’s profile QR`}</h2><p class="card-description">A QR code containing an opaque Spliz profile token, not contact details.</p></div><span class="pill pill-green">Demo QR</span></div><div class="qr-profile-content"><div class="large-qr-frame"><img src="./assets/qr/qr-${escapeHtml(id)}.png" alt="QR code for ${escapeHtml(p.name)}" onerror="this.src='./assets/qr/qr-sab.png';this.alt='Fallback demo QR code'" /></div><h3>${escapeHtml(p.name)}</h3><p class="qr-handle">@${escapeHtml(id)} · Spliz profile</p><div class="qr-action-row"><a class="button button-outline" href="./assets/qr/qr-${escapeHtml(id)}.png" download="spliz-${escapeHtml(id)}-profile-qr.png"><span class="icon icon-download"></span> Download QR</a><button class="button button-primary" data-action="share-profile"><span>↗</span> Share profile</button><button class="button button-outline" data-action="copy-profile-link">Copy link</button></div><div class="qr-token-copy"><code>${escapeHtml(p.profileToken || 'profile-id-issued-by-backend')}</code><button class="button button-quiet button-small" data-action="copy-profile-token">Copy ID</button></div><p class="field-hint">These QR images are fixed demo assets. The backend should issue a unique, revocable profile token and QR for every real account.</p>${!isSelf ? `<button class="button button-outline" data-action="${relationship(id)==='none'?'send-friend-request':'friend-tab'}" data-user-id="${id}" data-tab="find">${relationship(id)==='none'?'Send friend request':'Back to friends'}</button>` : ''}</div></section><section class="card qr-scanner-card"><div class="card-header"><div><h2 class="card-title">Scan someone’s QR</h2><p class="card-description">Use your camera or upload an image from your device.</p></div><span class="stat-icon green">⌗</span></div><div class="qr-scanner-content"><div class="qr-camera-box"><video id="qr-camera-video" playsinline muted></video><div id="qr-camera-placeholder"><span class="qr-scan-symbol">⌗</span><strong>Camera preview</strong><small>Camera scanning requires a secure context and browser support.</small></div></div><div class="qr-action-row"><button class="button button-primary" data-action="qr-camera-start">Start camera</button><button class="button button-outline" data-action="qr-camera-stop">Stop camera</button><button class="button button-outline" data-action="upload-qr-image">Upload QR image</button></div><input id="qr-image-input" type="file" accept="image/*" hidden /><div class="form-field"><label class="form-label" for="manual-profile-token">Or paste a demo profile token</label><div class="inline-token-field"><input class="field" id="manual-profile-token" placeholder="spx_demo_tulsi_4C1B" /><button class="button button-outline" data-action="lookup-profile-token">Find</button></div></div><div class="field-hint">If your browser does not support QR detection, use a compatible browser or enter the demo token manually.</div>${scanned ? `<div class="scan-result-card"><span class="avatar ${scanned.avatarClass || 'avatar-dev'}">${escapeHtml(scanned.initials || memberInitials(scanned.name))}</span><div><strong>${escapeHtml(scanned.name)}</strong><small>Profile found · ${relationship(scanned.id)==='friend'?'Already friends':'Not in your friends list yet'}</small></div><button class="button button-primary button-small" data-action="${relationship(scanned.id)==='none'?'send-friend-request':'friend-tab'}" data-user-id="${scanned.id}" data-tab="find">${relationship(scanned.id)==='none'?'Add friend':'View friends'}</button></div>` : ''}</div></section></div>`;
  }
  return `${pageHeader('YOUR PEOPLE, YOUR CALL', 'Friends & discover', 'Connect by choice. Requests are never accepted automatically.', `${btn('Find people', 'friend-tab', 'primary', 'search', 'data-tab="find"')} ${btn('My profile QR', 'friend-tab', 'outline', '', 'data-tab="qr"')}`)}<div class="social-tabs">${tabs.map(([key,label,count])=>`<button class="social-tab ${tab===key?'active':''}" data-action="friend-tab" data-tab="${key}">${label}${count !== null ? `<span>${count}</span>` : ''}</button>`).join('')}</div>${content}`;
}
function renderPeopleResultsMarkup() {
  const social = state.social; const query = String(social.searchQuery || '').trim().toLowerCase();
  if (!query) return `<div class="social-search-empty"><span class="icon icon-search"></span><strong>Search the Spliz directory</strong><p>Start with a name, or choose exact mobile/UPI lookup. Results are demo profiles, not a live user database.</p></div>`;
  const type = social.searchType || 'name'; const compact = query.replace(/[\s()+-]/g, '');
  const results = Object.values(state.directory).filter(p => p.id !== 'sab').filter(p => {
    if (type === 'name') return p.discoverableByName !== false && p.name.toLowerCase().includes(query);
    if (type === 'mobile') return p.discoverableByMobile === true && String(p.mobile || '').replace(/[\s()+-]/g, '') === compact;
    return p.discoverableByUpi === true && String(p.upi || '').toLowerCase() === query;
  }).slice(0, 30);
  return results.length ? results.map(id => renderPersonCard(id.id, 'search')).join('') : `<div class="social-search-empty"><span class="icon icon-search"></span><strong>No matching profiles</strong><p>Check the spelling or exact identifier, or try searching by name.</p></div>`;
}
function renderPeopleResults() { const holder = $('#people-results'); if (holder) { holder.innerHTML = renderPeopleResultsMarkup(); hydrateIcons(holder); } }
function renderSettings() {
  const sections = [
    ['profile','Profile & account','Manage your Spliz identity','user'],
    ['preferences','App preferences','Make Spliz work your way','settings'],
    ['notifications','Notifications','Choose what deserves a ping','bell'],
    ['security','Security & privacy','Control visibility and account access','info'],
    ['data','Data management','Export or review your information','download'],
    ['about','About & support','Help, policies and version information','heart']
  ];
  const active = state.settingsSection || 'profile'; const profile = state.profile || {}; const pref = state.preferences || defaultPreferences();
  let section = '';
  if (active === 'profile') section = `<section class="card settings-panel"><div class="card-header"><div><h2 class="card-title">Profile & account</h2><p class="card-description">The name and contact details people see in Spliz.</p></div><span class="pill pill-green">Demo profile</span></div><form id="settings-profile-form" class="settings-form"><div class="profile-settings-top"><span class="avatar avatar-sab settings-big-avatar">${escapeHtml(memberInitials(profile.name || currentUserName()))}</span><div><strong>${escapeHtml(profile.name || currentUserName())}</strong><small>Profile token · ${escapeHtml(profile.profileToken || 'issued by backend')}</small><button type="button" class="text-link" data-action="friend-tab" data-tab="qr">View profile QR ↗</button></div></div><div class="form-grid"><div class="form-field"><label class="form-label" for="settings-display-name">Display name</label><input id="settings-display-name" class="field" name="displayName" value="${escapeHtml(profile.name || currentUserName())}" required maxlength="70" /></div><div class="form-field"><label class="form-label" for="settings-email">Email</label><input id="settings-email" class="field" name="email" type="email" value="${escapeHtml(profile.email || '')}" required /><div class="field-hint">Email changes need verification in the backend.</div></div><div class="form-field"><label class="form-label" for="settings-mobile">Mobile number</label><input id="settings-mobile" class="field" name="mobile" type="tel" value="${escapeHtml(profile.mobile || '')}" required /></div><div class="form-field"><label class="form-label" for="settings-upi">UPI ID</label><input id="settings-upi" class="field" name="upi" value="${escapeHtml(profile.upi || '')}" required /><div class="field-hint">Stored in this browser in the demo only.</div></div></div><div class="settings-form-footer"><span class="demo-callout-inline">Local demo changes only. No database is connected.</span><button class="button button-primary" type="submit">Save profile</button></div></form></section>`;
  if (active === 'preferences') section = `<section class="card settings-panel"><div class="card-header"><div><h2 class="card-title">App preferences</h2><p class="card-description">A few sensible defaults to reduce repetitive setup.</p></div></div><form id="settings-preferences-form" class="settings-form"><div class="settings-option-row"><div><strong>Appearance</strong><small>Use the light dashboard or a darker workspace.</small></div><select class="field settings-select" name="theme" data-pref-theme><option value="light" ${pref.theme==='light'?'selected':''}>Light</option><option value="dark" ${pref.theme==='dark'?'selected':''}>Dark</option><option value="system" ${pref.theme==='system'?'selected':''}>System (preview as light)</option></select></div><div class="settings-option-row"><div><strong>Currency display</strong><small>Spliz's current calculation engine uses INR.</small></div><select class="field settings-select" name="currency"><option value="INR" selected>INR · ₹ Indian rupee</option></select></div><div class="settings-option-row"><div><strong>Date format</strong><small>Choose how dates appear in lists.</small></div><select class="field settings-select" name="dateFormat"><option ${pref.dateFormat==='DD MMM YYYY'?'selected':''}>DD MMM YYYY</option><option ${pref.dateFormat==='DD/MM/YYYY'?'selected':''}>DD/MM/YYYY</option><option ${pref.dateFormat==='YYYY-MM-DD'?'selected':''}>YYYY-MM-DD</option></select></div><div class="form-grid"><div class="form-field"><label class="form-label" for="pref-split">Default split method</label><select class="field" id="pref-split" name="defaultSplit"><option value="EQUAL" ${pref.defaultSplit==='EQUAL'?'selected':''}>Equal</option><option value="EXACT" ${pref.defaultSplit==='EXACT'?'selected':''}>Exact amounts</option><option value="PERCENTAGE" ${pref.defaultSplit==='PERCENTAGE'?'selected':''}>Percentage</option></select></div><div class="form-field"><label class="form-label" for="pref-category">Default category</label><select class="field" id="pref-category" name="defaultCategory">${['Food','Stay','Transport','Tickets','Groceries','Essentials','Supplies','Other'].map(c=>`<option ${pref.defaultCategory===c?'selected':''}>${c}</option>`).join('')}</select></div><div class="form-field full"><label class="form-label" for="pref-group">Default group for new expenses</label><select class="field" id="pref-group" name="defaultGroup">${groupSelectOptions(pref.defaultGroup || state.selectedGroupId)}</select></div></div><div class="settings-form-footer"><span class="demo-callout-inline">Theme and defaults apply in this browser only.</span><button class="button button-primary" type="submit">Save preferences</button></div></form></section>`;
  if (active === 'notifications') section = `<section class="card settings-panel"><div class="card-header"><div><h2 class="card-title">Notifications</h2><p class="card-description">Choose which updates would be useful to you.</p></div><span class="pill pill-gray">Template</span></div><form id="settings-notifications-form" class="settings-form"><div class="settings-check-row"><div><strong>Expense updates</strong><small>Someone adds or edits an expense in your group.</small></div><input type="checkbox" name="expenseUpdates" ${pref.notifications.expenseUpdates?'checked':''} /></div><div class="settings-check-row"><div><strong>Settlement updates</strong><small>A payment is recorded or a balance changes.</small></div><input type="checkbox" name="settlementUpdates" ${pref.notifications.settlementUpdates?'checked':''} /></div><div class="settings-check-row"><div><strong>Friend requests</strong><small>Someone wants to connect with you.</small></div><input type="checkbox" name="friendRequests" ${pref.notifications.friendRequests?'checked':''} /></div><div class="settings-check-row"><div><strong>Group invitations</strong><small>You are invited to join a group.</small></div><input type="checkbox" name="groupInvites" ${pref.notifications.groupInvites?'checked':''} /></div><div class="settings-check-row"><div><strong>Budget alerts</strong><small>A group reaches its warning threshold or budget limit.</small></div><input type="checkbox" name="budgetAlerts" ${pref.notifications.budgetAlerts?'checked':''} /></div><div class="settings-check-row"><div><strong>Email digest</strong><small>A future backend can send a periodic summary by email.</small></div><input type="checkbox" name="emailDigest" ${pref.notifications.emailDigest?'checked':''} /></div><div class="settings-form-footer"><span class="demo-callout-inline">Preferences are saved locally; delivery is not connected.</span><button class="button button-primary" type="submit">Save notifications</button></div></form></section>`;
  if (active === 'security') section = `<section class="card settings-panel"><div class="card-header"><div><h2 class="card-title">Security & privacy</h2><p class="card-description">Decide how discoverable your profile is and manage account access.</p></div></div><form id="settings-privacy-form" class="settings-form"><div class="settings-check-row"><div><strong>Find me by name</strong><small>Allow partial-name matches in Spliz search.</small></div><input type="checkbox" name="byName" ${pref.discoverability.byName?'checked':''} /></div><div class="settings-check-row"><div><strong>Find me by mobile number</strong><small>Allow exact mobile lookup. Your full number is not shown in results.</small></div><input type="checkbox" name="byMobile" ${pref.discoverability.byMobile?'checked':''} /></div><div class="settings-check-row"><div><strong>Find me by UPI ID</strong><small>Allow exact UPI lookup. Your full ID is not shown in results.</small></div><input type="checkbox" name="byUpi" ${pref.discoverability.byUpi?'checked':''} /></div><div class="settings-check-row"><div><strong>Show my email to accepted friends</strong><small>New friends can see your email only when this is enabled.</small></div><input type="checkbox" name="showEmailToFriends" ${pref.discoverability.showEmailToFriends?'checked':''} /></div><div class="settings-form-footer"><span class="demo-callout-inline">These are UI preferences only until API privacy checks are implemented.</span><button class="button button-primary" type="button" data-action="save-privacy-settings">Save privacy</button></div></form><div class="settings-divider"></div><div class="settings-action-row"><div><strong>Change password</strong><small>Requires a protected backend endpoint.</small></div><button class="button button-outline" data-action="change-password-placeholder">Change password</button></div><div class="settings-action-row"><div><strong>Active sessions</strong><small>View or revoke other devices once session management exists.</small></div><button class="button button-outline" data-action="logout-other-sessions">Manage sessions</button></div><div class="settings-action-row"><div><strong>Sign out</strong><small>End this local demo session.</small></div><button class="button button-quiet" data-action="demo-logout">Sign out</button></div></section>`;
  if (active === 'data') section = `<section class="card settings-panel"><div class="card-header"><div><h2 class="card-title">Data management</h2><p class="card-description">Your financial history should be portable and understandable.</p></div></div><div class="settings-action-row"><div><strong>Export expenses</strong><small>Download the current demo expenses as CSV.</small></div><button class="button button-outline" data-action="export-csv"><span class="icon icon-download"></span> Export CSV</button></div><div class="settings-action-row"><div><strong>Review group memberships</strong><small>See the groups currently present in this browser's demo state.</small></div><button class="button button-outline" data-page="groups">View groups</button></div><div class="settings-action-row"><div><strong>Download settlement history</strong><small>Settlement export will be connected to the backend data API.</small></div><button class="button button-outline" data-action="export-settlements">Export settlements</button></div><div class="settings-danger-zone"><strong>Delete account</strong><p>Real deletion must verify your identity and handle groups, memberships and financial history safely. This prototype will not delete database records.</p><button class="button button-danger" data-action="request-account-deletion">Review account deletion</button></div></section>`;
  if (active === 'about') section = `<section class="card settings-panel"><div class="about-spliz-mark">✓</div><h2 class="about-title">Spliz<span>.</span></h2><p class="about-subtitle">Shared money, clearer conversations.</p><div class="about-version-row"><span>Application version</span><strong>Frontend prototype · 0.2</strong></div><div class="about-version-row"><span>Data mode</span><strong>Local demo data</strong></div><div class="settings-action-row"><div><strong>Help & frequently asked questions</strong><small>How splits, balances and settlements work.</small></div><button class="button button-outline" data-action="help-placeholder">Open help</button></div><div class="settings-action-row"><div><strong>Send feedback</strong><small>Feedback delivery will be enabled with a backend endpoint.</small></div><button class="button button-outline" data-action="help-placeholder">Send feedback</button></div><div class="settings-action-row"><div><strong>Privacy policy & terms</strong><small>Placeholders for the deployed application.</small></div><button class="button button-outline" data-action="help-placeholder">View policies</button></div><div class="settings-action-row"><div><strong>Developer connection</strong><small>Configure and test the Spring Boot API during development.</small></div><button class="button button-outline" data-action="open-api-settings">API connection</button></div></section>`;
  return `${pageHeader('YOUR WORKSPACE, YOUR RULES', 'Settings', 'Manage your profile, preferences, privacy and data. Some controls are templates until the backend is connected.', '')}<div class="settings-page-layout"><nav class="settings-nav" aria-label="Settings sections">${sections.map(([id,label,sub,icon])=>`<button class="settings-nav-item ${active===id?'active':''}" data-settings-section="${id}"><span class="icon icon-${icon}"></span><span><strong>${label}</strong><small>${sub}</small></span><span class="settings-nav-arrow">›</span></button>`).join('')}</nav><div class="settings-main-panel">${section}<p class="demo-callout"><strong>Honest demo status:</strong> changes are stored in local browser data where supported. Authentication, SMS OTP, emails, database persistence and privacy enforcement require the future Spring Boot backend.</p></div></div>`;
}
function renderGroupSettings() {
  const group = groupById(state.groupSettingsId || state.selectedGroupId) || state.groups[0];
  if (!group) return renderGroups();
  const canManage = (group.ownerId || 'sab') === 'sab';
  if (!canManage) {
    const readOnlyMembers = group.members.map(id => `<div class="group-member-settings-row">${avatar(id,'avatar-sm')}<div><strong>${escapeHtml(person(id).name)}</strong><small>${id === group.ownerId ? 'Owner' : 'Member'}${id==='sab'?' · You':''}</small></div><span class="social-status ${id===group.ownerId?'good':''}">${id===group.ownerId?'Owner':'Member'}</span></div>`).join('');
    return `${pageHeader('GROUP CONTROLS', 'Group settings', `You are a member of ${escapeHtml(group.name)}. Only its owner or an authorised admin can change settings.`, `${btn('Back to group', 'back-to-group', 'outline', 'chevron-right')}`)}<section class="card settings-panel"><div class="card-header"><div><h2 class="card-title">Group details</h2><p class="card-description">Read-only settings for a group owned by another member.</p></div><span class="pill pill-gray">Read only</span></div><div class="group-members-settings"><div class="settings-option-row"><div><strong>Group name</strong><small>${escapeHtml(group.name)}</small></div></div><div class="settings-option-row"><div><strong>Description</strong><small>${escapeHtml(group.description || 'No description set')}</small></div></div><div class="settings-option-row"><div><strong>Budget</strong><small>${group.budget ? money(group.budget) : 'Not set'}</small></div></div></div></section><section class="card" style="margin-top:16px"><div class="card-header"><div><h2 class="card-title">Members</h2><p class="card-description">The current group membership list.</p></div></div><div class="group-members-settings">${readOnlyMembers}</div></section>`;
  }
  const groupInvites = state.social.groupInvitesOut.filter(inv => inv.groupId === group.id && inv.status === 'pending');
  const memberRows = group.members.map(id => `<div class="group-member-settings-row">${avatar(id,'avatar-sm')}<div><strong>${escapeHtml(person(id).name)}</strong><small>${id === (group.ownerId || 'sab') ? 'Owner' : 'Member'}${id==='sab'?' · You':''}</small></div><span class="social-status ${id === (group.ownerId || 'sab')?'good':''}">${id === (group.ownerId || 'sab')?'Owner':'In group'}</span></div>`).join('');
  const invitationRows = groupInvites.map(inv => `<div class="group-member-settings-row"><span class="social-emoji-avatar">✉</span><div><strong>${escapeHtml(profileFor(inv.userId).name)}</strong><small>Invitation sent · waiting for acceptance</small></div><button class="button button-quiet button-small" data-action="cancel-group-invite" data-invite-id="${inv.id}">Cancel</button></div>`).join('');
  return `${pageHeader('GROUP CONTROLS', 'Group settings', `Manage ${escapeHtml(group.name)} and its access.` , `${btn('Invite someone', 'open-add-member', 'primary', 'users')}`)}<div class="group-settings-select-row"><label class="form-label" for="group-settings-select">Choose a group</label><select class="field" id="group-settings-select">${groupSelectOptions(group.id)}</select></div><div class="settings-page-layout group-settings-layout"><section class="card settings-panel"><div class="card-header"><div><h2 class="card-title">Group details</h2><p class="card-description">Visible to current group members.</p></div><span class="pill pill-green">${escapeHtml(group.members.length)} members</span></div><form id="group-settings-form" class="settings-form"><div class="form-grid"><div class="form-field full"><label class="form-label" for="group-settings-name">Group name</label><input class="field" id="group-settings-name" name="name" required maxlength="80" value="${escapeHtml(group.name)}" /></div><div class="form-field full"><label class="form-label" for="group-settings-description">Description</label><textarea class="field" id="group-settings-description" name="description" rows="3" maxlength="180">${escapeHtml(group.description || '')}</textarea></div><div class="form-field"><label class="form-label" for="group-settings-emoji">Icon</label><select class="field" id="group-settings-emoji" name="emoji">${['🧳','🏖️','🏠','🍜','🛠️','🎉','📸'].map(e=>`<option ${group.emoji===e?'selected':''}>${e}</option>`).join('')}</select></div><div class="form-field"><label class="form-label" for="group-settings-budget">Budget (₹)</label><input class="field" id="group-settings-budget" name="budget" type="number" min="0" step="0.01" value="${group.budget ? rupees(group.budget).toFixed(2) : ''}" placeholder="No budget" /></div></div><div class="settings-form-footer"><span class="demo-callout-inline">Group settings are demo-local. Server-side roles will be enforced later.</span><button class="button button-primary" type="submit">Save group settings</button></div></form></section><div class="social-section-stack"><section class="card"><div class="card-header"><div><h2 class="card-title">Members & access</h2><p class="card-description">Friends can be added directly; non-friends need to accept an invite.</p></div><button class="button button-outline button-small" data-action="open-add-member">Add people</button></div><div class="group-members-settings">${memberRows || '<p class="social-empty-line">No members.</p>'}</div></section><section class="card"><div class="card-header"><div><h2 class="card-title">Pending invitations</h2><p class="card-description">People are not members until they accept.</p></div><span class="pill pill-gray">${groupInvites.length}</span></div><div class="group-members-settings">${invitationRows || '<p class="social-empty-line">No outgoing invitations for this group.</p>'}</div></section><section class="card group-danger-card"><h2 class="card-title">Archive group</h2><p class="card-description">Archiving should be a confirmed, backend-authorized action. It is left as a future backend feature here.</p><button class="button button-danger" data-action="archive-group-placeholder">Archive group (placeholder)</button></section></div></div>`;
}
function saveProfileSettings(form) {
  const fd = new FormData(form); const name = String(fd.get('displayName') || '').trim(); const email = String(fd.get('email') || '').trim().toLowerCase(); const mobile = String(fd.get('mobile') || '').trim(); const upi = String(fd.get('upi') || '').trim();
  if (name.length < 2) return toast('Check your name', 'Enter at least two characters.', 'error');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast('Check your email', 'Enter a valid email address.', 'error');
  if (!/^\+?\d[\d\s()-]{8,16}$/.test(mobile)) return toast('Check your mobile number', 'Enter a valid mobile number.', 'error');
  if (!/^[\w.-]{2,}@[\w.-]{2,}$/.test(upi)) return toast('Check your UPI ID', 'Enter a UPI ID in name@provider format.', 'error');
  state.profile = { ...state.profile, id: 'sab', name, email, mobile, upi, profileToken: state.profile.profileToken || profileFor('sab').profileToken };
  state.people.sab = { ...state.people.sab, name, initials: memberInitials(name) };
  state.directory.sab = { ...state.directory.sab, ...state.profile, discoverableByName: state.preferences.discoverability.byName, discoverableByMobile: state.preferences.discoverability.byMobile, discoverableByUpi: state.preferences.discoverability.byUpi };
  persist(); render(); toast('Profile saved in this browser', 'A real account update will require the authenticated profile API.');
}
function savePreferenceSettings(form) {
  const fd = new FormData(form); state.preferences = { ...state.preferences, theme: String(fd.get('theme') || 'light'), currency: 'INR', dateFormat: String(fd.get('dateFormat') || 'DD MMM YYYY'), defaultSplit: String(fd.get('defaultSplit') || 'EQUAL'), defaultCategory: String(fd.get('defaultCategory') || 'Food'), defaultGroup: String(fd.get('defaultGroup') || state.selectedGroupId) };
  persist(); render(); toast('Preferences saved', 'These defaults will be used by this browser prototype.');
}
function saveNotificationSettings(form) {
  const fd = new FormData(form); const keys = ['expenseUpdates','settlementUpdates','friendRequests','groupInvites','budgetAlerts','emailDigest'];
  state.preferences.notifications = Object.fromEntries(keys.map(key => [key, fd.has(key)])); persist(); render(); toast('Notification preferences saved', 'Actual in-app and email delivery requires backend support.');
}
function savePrivacySettings() {
  const form = $('#settings-privacy-form'); if (!form) return;
  const fd = new FormData(form); state.preferences.discoverability = { byName: fd.has('byName'), byMobile: fd.has('byMobile'), byUpi: fd.has('byUpi'), showEmailToFriends: fd.has('showEmailToFriends') };
  state.directory.sab.discoverableByName = state.preferences.discoverability.byName; state.directory.sab.discoverableByMobile = state.preferences.discoverability.byMobile; state.directory.sab.discoverableByUpi = state.preferences.discoverability.byUpi; state.directory.sab.email = state.profile.email;
  persist(); render(); toast('Privacy preferences saved', 'The demo search respects these flags. A real backend must enforce them on every search request.');
}
function saveGroupSettings(form) {
  const fd = new FormData(form); const group = groupById(state.groupSettingsId || state.selectedGroupId); if (!group) return toast('Group not found', 'Select a valid group.', 'error');
  const name = String(fd.get('name') || '').trim(); const budget = Number(fd.get('budget') || 0);
  if (name.length < 2) return toast('Check the group name', 'Enter at least two characters.', 'error');
  if (budget < 0 || !Number.isFinite(budget)) return toast('Check the budget', 'Budget cannot be negative.', 'error');
  if (state.groups.some(other => other.id !== group.id && other.name.toLowerCase() === name.toLowerCase())) return toast('Group name already used', 'Choose a different name.', 'error');
  group.name = name; group.description = String(fd.get('description') || '').trim(); group.emoji = String(fd.get('emoji') || '🧳'); group.budget = budget ? paise(budget) : 0;
  logActivity({ groupId: group.id, type: 'group', actor: 'sab', message: `updated settings for ${name}` }); persist(); render(); toast('Group settings saved', 'Changes are local demo data. Group-owner permissions need backend enforcement.');
}
function sendFriendRequest(userId) {
  if (!userId || userId === 'sab') return;
  if (state.social.friends.includes(userId)) return toast('Already connected', 'This person is already in your friends list.');
  if (state.social.friendRequestsIn.some(r=>r.userId===userId)) return acceptFriendRequest(userId);
  if (state.social.friendRequestsOut.some(r=>r.userId===userId)) return toast('Request already sent', 'You can cancel it from Requests.');
  state.social.friendRequestsOut.push({ id: uid('frout'), userId, createdAt: todayISO() }); persist(); render(); toast('Friend request sent', `${profileFor(userId).name} must accept before becoming your friend.`);
}
function acceptFriendRequest(userId) {
  const request = state.social.friendRequestsIn.find(r=>r.userId===userId); if (!request) return;
  state.social.friendRequestsIn = state.social.friendRequestsIn.filter(r=>r.userId!==userId); state.social.friends = [...new Set([...state.social.friends,userId])];
  state.social.friendRequestsOut = state.social.friendRequestsOut.filter(r=>r.userId!==userId); persist(); render(); toast('Friend request accepted', `${profileFor(userId).name} is now in your friends list.`);
}
function declineFriendRequest(userId) { state.social.friendRequestsIn = state.social.friendRequestsIn.filter(r=>r.userId!==userId); persist(); render(); toast('Request declined', 'This person was not added to your friends list.'); }
function cancelFriendRequest(userId) { state.social.friendRequestsOut = state.social.friendRequestsOut.filter(r=>r.userId!==userId); persist(); render(); toast('Request cancelled', 'The pending request has been removed.'); }
function removeFriend(userId) {
  const p = profileFor(userId); if (!window.confirm(`Remove ${p.name} from your friends list? They will not be removed from existing groups.`)) return;
  state.social.friends = state.social.friends.filter(id=>id!==userId); persist(); render(); toast('Friend removed', 'Existing group membership and expense history are unchanged.');
}
function acceptGroupInvite(inviteId) {
  const invite = state.social.groupInvitesIn.find(inv=>inv.id===inviteId); if (!invite) return;
  const id = uid('g'); const group = { id, name: invite.groupName, description: invite.description || '', emoji: invite.emoji || '👥', tone: invite.tone || 'mint', members: ['sab', invite.from], budget: 0, createdAt: todayISO(), ownerId: invite.from };
  state.groups.push(group); state.social.groupInvitesIn = state.social.groupInvitesIn.filter(inv=>inv.id!==inviteId); state.selectedGroupId = id; state.activePage = 'group-detail'; logActivity({ groupId: id, type: 'member', actor: 'sab', message: `accepted an invitation to ${group.name}` }); persist(); render(); toast('Invitation accepted', `You have joined ${group.name}.`);
}
function declineGroupInvite(inviteId) { state.social.groupInvitesIn = state.social.groupInvitesIn.filter(inv=>inv.id!==inviteId); persist(); render(); toast('Invitation declined', 'You were not added to that group.'); }
function cancelGroupInvite(inviteId) { state.social.groupInvitesOut = state.social.groupInvitesOut.filter(inv=>inv.id!==inviteId); persist(); render(); toast('Invitation cancelled', 'The invitation is no longer pending in this demo.'); }
function simulateGroupInviteAcceptance(inviteId) {
  const inv = state.social.groupInvitesOut.find(i=>i.id===inviteId); if (!inv) return; const group = groupById(inv.groupId); if (!group) return;
  if (!group.members.includes(inv.userId)) group.members.push(inv.userId); state.social.groupInvitesOut = state.social.groupInvitesOut.filter(i=>i.id!==inviteId); logActivity({ groupId: group.id, type: 'member', actor: 'sab', message: `${profileFor(inv.userId).name} accepted the group invitation` }); persist(); render(); toast('Demo acceptance simulated', `${profileFor(inv.userId).name} was added to ${group.name} to demonstrate the accepted-invitation state.`);
}
function currentQrUser() { return profileFor(state.social.selectedQrUser || 'sab'); }
async function copyText(value, label='Copied') { try { await navigator.clipboard.writeText(value); toast(label, 'Copied to clipboard.'); } catch { window.prompt('Copy this value:', value); } }
function copyProfileToken() { copyText(currentQrUser().profileToken || '', 'Profile token copied'); }
function copyProfileLink() { copyText(`${window.location.origin}${window.location.pathname.split('#')[0]}#profile=${encodeURIComponent(currentQrUser().profileToken || '')}`, 'Profile link copied'); }
async function shareProfile() {
  const p = currentQrUser(); const url = `${window.location.origin}${window.location.pathname.split('#')[0]}#profile=${encodeURIComponent(p.profileToken || '')}`;
  const text = `Find ${p.name} on Spliz · profile token ${p.profileToken}`;
  if (navigator.share) { try { await navigator.share({ title: `${p.name} on Spliz`, text, url }); } catch (error) { if (error.name !== 'AbortError') toast('Sharing unavailable', 'Use Copy link or copy the profile token instead.', 'error'); } }
  else await copyText(`${text} · ${url}`, 'Profile share text copied');
}
function handleScannedQr(raw) {
  const value = String(raw || '').trim(); const token = value.startsWith('spliz-profile:') ? value.slice('spliz-profile:'.length) : value;
  const found = Object.values(state.directory).find(p=>p.profileToken===token || p.id===token);
  if (found?.id === 'sab') return toast('That is your own profile QR', 'Your profile is already open. Scan a different Spliz profile to connect.');
  if (!found) return toast('Profile QR not recognised', 'This QR is not one of the included demo profiles. Real profiles will be resolved by the backend.', 'error');
  state.social.scannedUserId = found.id; state.social.selectedQrUser = found.id; state.social.activeTab = 'qr'; persist(); render(); toast('Profile found', `${found.name} is on Spliz.`);
}
let qrCameraStream = null; let qrCameraTimer = null; let qrDetector = null;
async function startQrCamera() {
  const video = $('#qr-camera-video'); if (!video) return;
  if (!navigator.mediaDevices?.getUserMedia || !('BarcodeDetector' in window)) return toast('Camera QR scanning unavailable', 'Use Chrome on localhost/HTTPS with BarcodeDetector support, or upload an image / paste a demo profile token.', 'error');
  try {
    qrDetector = new BarcodeDetector({ formats: ['qr_code'] }); qrCameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    video.srcObject = qrCameraStream; video.style.display = 'block'; $('#qr-camera-placeholder')?.setAttribute('hidden',''); await video.play();
    qrCameraTimer = window.setInterval(async()=>{ try { if (!video.videoWidth) return; const codes = await qrDetector.detect(video); if (codes?.length) { stopQrCamera(); handleScannedQr(codes[0].rawValue); } } catch {} }, 650);
    toast('Camera started', 'Point the camera at a Spliz demo profile QR.');
  } catch { toast('Camera permission needed', 'Allow camera access or use the upload/manual-token options.', 'error'); }
}
function stopQrCamera() { if (qrCameraTimer) window.clearInterval(qrCameraTimer); qrCameraTimer=null; if (qrCameraStream) qrCameraStream.getTracks().forEach(track=>track.stop()); qrCameraStream=null; const video=$('#qr-camera-video'); if(video){video.pause();video.srcObject=null;video.style.display='none';} $('#qr-camera-placeholder')?.removeAttribute('hidden'); }
async function scanQrImage(file) {
  if (!('BarcodeDetector' in window) || !window.createImageBitmap) return toast('Image QR scanning unavailable', 'This browser cannot detect QR codes from uploaded images. Try camera support or enter the demo token manually.', 'error');
  try { const bitmap = await createImageBitmap(file); const detector = new BarcodeDetector({formats:['qr_code']}); const codes = await detector.detect(bitmap); bitmap.close?.(); if (!codes.length) return toast('No QR found', 'Choose an image containing a clear Spliz profile QR.', 'error'); handleScannedQr(codes[0].rawValue); } catch { toast('Could not read image', 'Choose a PNG or JPEG image containing a supported QR code.', 'error'); }
}
function lookupProfileToken() { const input=$('#manual-profile-token'); if (!input?.value.trim()) return toast('Enter a profile token', 'Paste a token printed under a Spliz demo QR.','error'); handleScannedQr(input.value.trim()); }
function saveSocialDiscovery() { const section = state.settingsSection; state.settingsSection='security'; setPage('settings'); toast('Open Security & privacy', 'Use the discovery switches to control how demo users can find you.'); }
function requestAccountDeletion() { if (!window.confirm('Review account deletion? This prototype will not delete real account or group data. In production, the backend must verify identity and explain how shared financial records are handled.')) return; toast('Deletion workflow placeholder', 'No data was deleted. Connect the account-deletion API before enabling this action.'); }
function savePrivacyFormFromCurrent() { savePrivacySettings(); }

function render() {
  renderSidebar();
  const root = $('#page-content');
  const renderers = { overview: renderOverview, groups: renderGroups, friends: renderFriends, settings: renderSettings, 'group-settings': renderGroupSettings, 'group-detail': renderGroupDetail, expenses: renderExpenses, simulator: renderSimulator, settlements: renderSettlements, activity: renderActivity, budget: renderBudget };
  document.body.classList.toggle('theme-dark', state.preferences?.theme === 'dark');
  root.innerHTML = (renderers[state.activePage] || renderOverview)() + srOnlyStyle();
  hydrateIcons(document);
  if (state.activePage === 'expenses') {
    const filter = $('#expense-group-filter');
    if (filter) {
      [...filter.options].forEach(option => { if (!option.value) return; option.selected = false; });
      filter.value = 'all';
    }
  }
  if (state.activePage === 'simulator') updateSimulatorResultOnly();
}

function updateSimulatorResultOnly() {
  const panel = $('#sim-result-panel');
  if (!panel) return;
  const expense = ensureSimulatorSelection();
  const config = getSimulatorConfig(expense);
  panel.innerHTML = renderSimulatorResults(expense, config);
  hydrateIcons(panel);
  const fields = $('#sim-custom-fields');
  if (fields && expense) fields.innerHTML = simulatorCustomFields(expense, config);
}

function logActivity({ groupId, type = 'expense', actor = 'sab', message, amount = 0, expenseId = null }) {
  state.activities.unshift({ id: uid('a'), groupId, type, actor, message, amount, expenseId, date: new Date().toISOString() });
}
function toast(title, message = '', type = 'success') {
  const id = `toast_${++toastCounter}`;
  const stack = $('#toast-stack');
  const icon = type === 'error' ? 'info' : 'check-circle';
  const node = document.createElement('div');
  node.className = 'toast'; node.id = id;
  node.innerHTML = `<span class="toast-icon"><span class="icon icon-${icon}"></span></span><span><strong>${escapeHtml(title)}</strong>${message ? `<p>${escapeHtml(message)}</p>` : ''}</span>`;
  stack.appendChild(node); hydrateIcons(node);
  window.setTimeout(() => node.remove(), 3800);
}
function openModal(type, data = {}) {
  currentModal = { type, ...data };
  $('#modal-card').innerHTML = modalContent(currentModal);
  $('#modal-card').classList.toggle('modal-wide', ['expense', 'settings', 'add-member'].includes(type));
  $('#modal-layer').classList.add('open');
  $('#modal-layer').setAttribute('aria-hidden', 'false');
  hydrateIcons($('#modal-card'));
  if (type === 'expense') updateExpenseCustomShares();
  const first = $('#modal-card input:not([type="checkbox"]), #modal-card select', $('#modal-card'));
  window.setTimeout(() => first?.focus(), 25);
}
function closeModal() {
  $('#modal-layer').classList.remove('open');
  $('#modal-layer').setAttribute('aria-hidden', 'true');
  currentModal = null;
}
function modalHeader(title, subtitle) {
  return `<div class="modal-header"><div><h2 id="modal-title">${title}</h2><p>${subtitle}</p></div><button class="icon-button modal-close" type="button" data-action="close-modal" aria-label="Close dialog"><span class="icon icon-close"></span></button></div>`;
}
function modalFooter(cancel = 'Cancel', submit = 'Save changes') {
  return `<div class="modal-footer"><button class="button button-outline" type="button" data-action="close-modal">${cancel}</button><button class="button button-primary" type="submit">${submit}</button></div>`;
}
function modalContent(modal) {
  if (modal.type === 'expense') return expenseModalContent(modal.id ? expenseById(modal.id) : null);
  if (modal.type === 'create-group') return `${modalHeader('Create a group', 'A separate space for one shared plan or set of expenses.')}<form id="modal-form" data-form="create-group" class="modal-body"><div class="form-grid"><div class="form-field full"><label class="form-label" for="group-name">Group name</label><input class="field" id="group-name" name="name" maxlength="80" required placeholder="e.g. Jaipur trip, Flat 302" /></div><div class="form-field full"><label class="form-label" for="group-description">A short description <span style="color:#a4afaa;font-weight:400">(optional)</span></label><input class="field" id="group-description" name="description" maxlength="180" placeholder="What is this group for?" /></div><div class="form-field"><label class="form-label" for="group-emoji">Group icon</label><select class="field" id="group-emoji" name="emoji"><option value="🧳">🧳 Travel</option><option value="🏖️">🏖️ Weekend away</option><option value="🏠">🏠 Flat / hostel</option><option value="🍜">🍜 Food plans</option><option value="🛠️">🛠️ Project</option><option value="🎉">🎉 Event</option></select></div><div class="form-field"><label class="form-label" for="group-budget">Budget (₹, optional)</label><input class="field" id="group-budget" name="budget" type="number" min="0" step="0.01" placeholder="15000.00" /></div></div><div class="form-error" id="form-error"></div>${modalFooter('Cancel', 'Create group')}</form>`;
  if (modal.type === 'add-member') {
    const group = groupById(modal.groupId || state.selectedGroupId) || state.groups[0];
    const groupId = group?.id;
    const friendIds = state.social.friends.filter(id => !group?.members.includes(id));
    const nonFriendIds = Object.keys(state.directory).filter(id => id !== 'sab' && !state.social.friends.includes(id) && !group?.members.includes(id));
    return `${modalHeader('Add someone to a group', `Friends can be added directly. Someone new must accept an invitation to join ${escapeHtml(group?.name || 'this group')}.`)}<form id="modal-form" data-form="add-member" class="modal-body"><div class="form-grid"><div class="form-field full"><label class="form-label" for="member-group">Group</label><select class="field" id="member-group" name="groupId">${groupSelectOptions(groupId)}</select></div><div class="form-field full"><label class="form-label" for="member-type">Who are you adding?</label><select class="field" id="member-type" name="memberType"><option value="friend">Someone from my friends list</option><option value="nonfriend">Someone who is not my friend</option></select></div><div class="form-field full" id="member-friend-wrap"><label class="form-label" for="member-friend">Select a friend</label><select class="field" id="member-friend" name="friendId" ${friendIds.length ? 'required' : 'disabled'}>${friendIds.map(id => `<option value="${id}">${escapeHtml(profileFor(id).name)}</option>`).join('')}${!friendIds.length ? '<option value="">All friends are already in this group</option>' : ''}</select></div><div class="form-field full" id="member-nonfriend-wrap" hidden><label class="form-label" for="member-nonfriend">Find a person to invite</label><select class="field" id="member-nonfriend" name="nonFriendId" disabled>${nonFriendIds.map(id => `<option value="${id}">${escapeHtml(profileFor(id).name)} · ${escapeHtml(profileFor(id).email || 'Spliz user')}</option>`).join('')}${!nonFriendIds.length ? '<option value="">No demo users available</option>' : ''}</select></div></div><div class="settings-note" id="member-invite-note"><strong>Direct add.</strong> Your friend is added to this demo group immediately.</div><div class="form-error" id="form-error"></div>${modalFooter('Cancel', 'Add friend')}</form>`;
  }
  if (modal.type === 'invite-user-group') {
    const p = profileFor(modal.userId);
    return `${modalHeader(`Invite ${escapeHtml(p.name)} to a group`, 'Friends can join directly from the group controls. For a non-friend, an invitation stays pending until they accept.')}<form id="modal-form" data-form="invite-user-group" data-user-id="${escapeHtml(p.id)}" class="modal-body"><div class="form-field"><label class="form-label" for="invite-target-group">Choose a group</label><select class="field" id="invite-target-group" name="groupId">${groupSelectOptions(state.selectedGroupId)}</select></div><div class="settings-note"><strong>No automatic membership.</strong> ${state.social.friends.includes(p.id) ? 'This person is your accepted friend; from a group page you can add them directly.' : 'This invitation will remain pending and the person will not be added until acceptance.'}</div><div class="form-error" id="form-error"></div>${modalFooter('Cancel', 'Send group invitation')}</form>`;
  }
  if (modal.type === 'settlement') return settlementModalContent(modal);
  if (modal.type === 'budget') {
    const group = groupById(state.selectedGroupId) || state.groups[0];
    return `${modalHeader('Set a group budget', 'Choose a target. Spliz will compare it with recorded expenses.')}<form id="modal-form" data-form="budget" class="modal-body"><div class="form-grid"><div class="form-field full"><label class="form-label" for="budget-group">Group</label><select class="field" id="budget-group" name="groupId">${groupSelectOptions(group?.id)}</select></div><div class="form-field full"><label class="form-label" for="budget-amount">Budget amount (₹)</label><input class="field" id="budget-amount" name="budget" type="number" min="0.01" step="0.01" required value="${group?.budget ? rupees(group.budget).toFixed(2) : ''}" placeholder="20000.00" /></div></div><p class="field-hint">Budgets are tracked against expenses currently recorded in the selected group. Editing expenses updates the summary.</p><div class="form-error" id="form-error"></div>${modalFooter('Cancel', 'Save budget')}</form>`;
  }
  if (modal.type === 'settings') {
    return `${modalHeader('Workspace settings', 'The visual prototype runs with local demo data. Configure and test the Spring Boot API endpoint here.')}<div class="modal-body"><div class="settings-note"><strong>Demo workspace is active.</strong> Groups, expenses, and settlements are stored in this browser only. Clearing this browser’s local storage resets the demo. A successful API check confirms that <code>/groups</code> responds; the full API data adapter still needs to be wired to your final DTOs.</div><form id="modal-form" data-form="settings"><div class="form-field"><label class="form-label" for="api-base">Spring Boot API base URL</label><input class="field" id="api-base" name="apiBase" type="url" value="${escapeHtml(getApiBase())}" required placeholder="http://localhost:8080/api" /></div><div class="connection-status" id="api-status"><i></i><span>Not checked in this session</span></div><div class="form-error" id="form-error"></div><div class="modal-footer"><button class="button button-quiet" type="button" data-action="demo-logout">Sign out</button><button class="button button-outline" type="button" data-action="close-modal">Close</button><button class="button button-primary" type="button" data-action="test-api"><span class="icon icon-exchange"></span>Test connection</button></div></form></div>`;
  }
  if (modal.type === 'notifications') return `${modalHeader('You’re all caught up', 'No new notifications in this demo workspace.')}<div class="modal-body"><div class="empty-state"><div class="empty-state-icon"><span class="icon icon-bell"></span></div><h3>No new notifications</h3><p>When your group records an expense or a payment, activity appears in the timeline.</p><button class="button button-outline" data-action="go-activity">View activity</button></div></div>`;
  return `${modalHeader('Spliz', 'Shared expenses, made clear.')}<div class="modal-body">This is the demo workspace.</div>`;
}
function expenseModalContent(expense) {
  const groupId = expense?.groupId || state.preferences?.defaultGroup || state.selectedGroupId || state.groups[0]?.id;
  const group = groupById(groupId);
  const selectedParticipants = expense?.participants || group?.members || [];
  return `${modalHeader(expense ? 'Edit expense' : 'Add an expense', expense ? 'Update the details and shares for this expense.' : 'Record a shared cost. Shares will be calculated before it is saved.')}<form id="modal-form" data-form="expense" data-edit-id="${expense?.id || ''}" class="modal-body"><div class="form-grid"><div class="form-field full"><label class="form-label" for="expense-description">What was it for?</label><input class="field" id="expense-description" name="description" required maxlength="100" value="${escapeHtml(expense?.description || '')}" placeholder="e.g. Dinner at the new place" /></div><div class="form-field"><label class="form-label" for="expense-amount">Amount (₹)</label><input class="field" id="expense-amount" name="amount" type="number" min="0.01" step="0.01" required value="${expense ? rupees(expense.amount).toFixed(2) : ''}" placeholder="850.00" /></div><div class="form-field"><label class="form-label" for="expense-group">Group</label><select class="field" id="expense-group" name="groupId">${groupSelectOptions(groupId)}</select></div><div class="form-field"><label class="form-label" for="expense-payer">Paid by</label><select class="field" id="expense-payer" name="paidBy">${memberSelectOptions(groupId, expense?.paidBy || 'sab')}</select></div><div class="form-field"><label class="form-label" for="expense-category">Category</label><select class="field" id="expense-category" name="category">${['Food','Stay','Transport','Tickets','Groceries','Essentials','Supplies','Other'].map(c=>`<option ${c === (expense?.category || state.preferences?.defaultCategory || 'Food') ? 'selected' : ''}>${c}</option>`).join('')}</select></div><div class="form-field"><label class="form-label" for="expense-date">Date</label><input class="field" id="expense-date" name="date" type="date" max="2099-12-31" value="${expense?.date || todayISO()}" required /></div><div class="form-field"><label class="form-label" for="expense-method">Split method</label><select class="field" id="expense-method" name="splitMethod"><option value="EQUAL" ${(expense ? expense.splitMethod : (state.preferences?.defaultSplit || 'EQUAL')) === 'EQUAL' ? 'selected' : ''}>Equal split</option><option value="EXACT" ${(expense ? expense.splitMethod : (state.preferences?.defaultSplit || 'EQUAL')) === 'EXACT' ? 'selected' : ''}>Exact amounts</option><option value="PERCENTAGE" ${(expense ? expense.splitMethod : (state.preferences?.defaultSplit || 'EQUAL')) === 'PERCENTAGE' ? 'selected' : ''}>Percentage split</option></select></div><div class="form-field full"><label class="form-label">Who was included?</label><div class="check-grid" id="expense-participant-grid">${(group?.members || []).map(id => `<label class="check-item"><input type="checkbox" name="participants" value="${id}" ${selectedParticipants.includes(id) ? 'checked' : ''} />${escapeHtml(person(id).name)}</label>`).join('')}</div><div class="field-hint">Only selected participants are assigned a share. The payer can be different from the participants.</div></div><div class="form-field full" id="expense-custom-shares"></div></div><div class="form-error" id="form-error"></div>${modalFooter('Cancel', expense ? 'Save expense' : 'Add expense')}</form>`;
}
function settlementModalContent(modal) {
  const groupId = modal.groupId || state.selectedGroupId;
  const group = groupById(groupId);
  return `${modalHeader('Record a payment', 'Use this after a real payment has happened or been acknowledged.')}<form id="modal-form" data-form="settlement" class="modal-body"><div class="form-grid"><div class="form-field full"><label class="form-label" for="settlement-group">Group</label><select class="field" id="settlement-group" name="groupId">${groupSelectOptions(groupId)}</select></div><div class="form-field"><label class="form-label" for="settlement-from">Paid by</label><select class="field" id="settlement-from" name="from">${memberSelectOptions(groupId, modal.from || 'sab')}</select></div><div class="form-field"><label class="form-label" for="settlement-to">Paid to</label><select class="field" id="settlement-to" name="to">${memberSelectOptions(groupId, modal.to || group?.members.find(id => id !== 'sab') || 'sab')}</select></div><div class="form-field full"><label class="form-label" for="settlement-amount">Amount (₹)</label><input class="field" id="settlement-amount" name="amount" min="0.01" step="0.01" type="number" required value="${modal.amount ? rupees(Number(modal.amount)).toFixed(2) : ''}" placeholder="400.00" /></div><div class="form-field full"><label class="form-label" for="settlement-note">Note <span style="color:#a4afaa;font-weight:400">(optional)</span></label><input class="field" id="settlement-note" name="note" maxlength="120" placeholder="e.g. Paid via UPI" /></div></div><div class="form-error" id="form-error"></div>${modalFooter('Cancel', 'Record payment')}</form>`;
}

function updateExpenseCustomShares() {
  const form = $('#modal-form[data-form="expense"]');
  const holder = $('#expense-custom-shares');
  if (!form || !holder) return;
  const method = $('#expense-method', form)?.value || 'EQUAL';
  const groupId = $('#expense-group', form)?.value || state.selectedGroupId;
  const ids = $$('input[name="participants"]:checked', form).map(el => el.value);
  if (method === 'EQUAL' || !ids.length) { holder.innerHTML = ''; return; }
  const editId = form.dataset.editId;
  const expense = editId ? expenseById(editId) : null;
  const total = Number($('#expense-amount', form)?.value || 0);
  const oldValues = {};
  const sameMethod = holder.dataset.method === method;
  ids.forEach(id => {
    const el = $(`[data-expense-share="${id}"]`, holder);
    if (sameMethod && el) oldValues[id] = el.value;
  });
  const vals = method === 'EXACT'
    ? Object.fromEntries(ids.map(id => [id, oldValues[id] ?? (expense?.shares[id] !== undefined && ids.length === expense.participants.length ? rupees(expense.shares[id]).toFixed(2) : (total / Math.max(1,ids.length)).toFixed(2))]))
    : Object.fromEntries(ids.map(id => [id, oldValues[id] ?? (expense?.splitMethod === 'PERCENTAGE' && expense.participants.length === ids.length ? ((expense.shares[id] / Math.max(1, expense.amount)) * 100).toFixed(2) : (100 / Math.max(1,ids.length)).toFixed(2))]));
  holder.dataset.method = method;
  holder.innerHTML = `<label class="form-label">${method === 'EXACT' ? 'Share per person (₹)' : 'Share per person (%)'}</label>${ids.map(id => `<div class="sim-custom-row" style="margin-bottom:7px">${avatar(id, 'avatar-sm')}<span class="custom-name">${escapeHtml(person(id).name)}</span><span class="custom-field-wrap"><span class="custom-prefix">${method === 'EXACT' ? '₹' : '%'}</span><input data-expense-share="${id}" name="share_${id}" type="number" step="0.01" min="0" ${method === 'PERCENTAGE' ? 'max="100"' : ''} class="field" style="height:34px;padding:0 8px 0 23px" value="${escapeHtml(vals[id])}" required /></span></div>`).join('')}<p class="field-hint">${method === 'EXACT' ? 'The shares must add up to the expense amount exactly.' : 'The percentages must add up to 100%. Rounding differences are allocated in paise.'}</p>`;
}

function showFormError(message) {
  const error = $('#form-error');
  if (error) { error.textContent = message; error.classList.add('show'); }
}
function clearFormError() { const error = $('#form-error'); if (error) error.classList.remove('show'); }
function submitGroup(form) {
  const fd = new FormData(form);
  const name = String(fd.get('name') || '').trim();
  if (!name) return showFormError('Please give this group a name.');
  if (state.groups.some(g => g.name.toLowerCase() === name.toLowerCase())) return showFormError('A group with this name already exists.');
  const budget = Number(fd.get('budget') || 0);
  if (budget < 0) return showFormError('Budget cannot be negative.');
  const group = { id: uid('g'), name, description: String(fd.get('description') || '').trim(), emoji: fd.get('emoji') || '🧳', tone: ['peach','mint','lavender'][state.groups.length % 3], members: ['sab'], budget: paise(budget), createdAt: todayISO() };
  state.groups.push(group); state.selectedGroupId = group.id; state.activePage = 'group-detail';
  logActivity({ groupId: group.id, type: 'member', actor: 'sab', message: `created ${group.name}` });
  persist(); closeModal(); render(); toast('Group created', `${name} is ready for its first shared expense.`);
}
function submitMember(form) {
  const fd = new FormData(form); const groupId = String(fd.get('groupId') || ''); const group = groupById(groupId);
  const memberType = String(fd.get('memberType') || 'friend');
  if (!group) return showFormError('Choose a valid group.');
  if (memberType === 'friend') {
    const id = String(fd.get('friendId') || '');
    if (!id || !state.social.friends.includes(id)) return showFormError('Choose someone from your accepted friends list.');
    if (group.members.includes(id)) return showFormError('That friend is already in this group.');
    group.members.push(id); logActivity({ groupId, type: 'member', actor: 'sab', message: `added friend ${profileFor(id).name} to ${group.name}` });
    state.selectedGroupId = groupId; state.activePage = 'group-detail'; persist(); closeModal(); render(); toast('Friend added', `${profileFor(id).name} is now part of ${group.name}.`);
    return;
  }
  const userId = String(fd.get('nonFriendId') || '');
  if (!userId || !state.directory[userId] || userId === 'sab') return showFormError('Choose a person to invite.');
  if (group.members.includes(userId)) return showFormError('That person is already in this group.');
  if (state.social.groupInvitesOut.some(invite => invite.groupId === groupId && invite.userId === userId && invite.status === 'pending')) return showFormError('An invitation is already pending for this person.');
  state.social.groupInvitesOut.push({ id: uid('giout'), groupId, userId, createdAt: todayISO(), status: 'pending' });
  logActivity({ groupId, type: 'member', actor: 'sab', message: `sent a group invitation to ${profileFor(userId).name}` });
  state.activePage = 'friends'; state.social.activeTab = 'requests'; persist(); closeModal(); render(); toast('Invitation sent', `${profileFor(userId).name} must accept before being added to ${group.name}.`);
}
function submitUserGroupInvite(form) {
  const fd = new FormData(form); const userId = form.dataset.userId; const groupId = String(fd.get('groupId') || ''); const group = groupById(groupId);
  if (!group || !state.directory[userId]) return showFormError('Choose a valid person and group.');
  if ((group.ownerId || 'sab') !== 'sab') return showFormError('Only the group owner or an authorised admin can invite people.');
  if (group.members.includes(userId)) return showFormError('That person is already in this group.');
  if (state.social.friends.includes(userId)) {
    group.members.push(userId); logActivity({ groupId, type: 'member', actor: 'sab', message: `added friend ${profileFor(userId).name} to ${group.name}` });
    state.selectedGroupId=groupId; state.activePage='group-detail'; persist(); closeModal(); render(); toast('Friend added', `${profileFor(userId).name} is now part of ${group.name}.`); return;
  }
  if (state.social.groupInvitesOut.some(inv=>inv.groupId===groupId && inv.userId===userId && inv.status==='pending')) return showFormError('An invitation is already pending for this person.');
  state.social.groupInvitesOut.push({id:uid('giout'),groupId,userId,createdAt:todayISO(),status:'pending'});
  logActivity({ groupId, type: 'member', actor: 'sab', message: `sent a group invitation to ${profileFor(userId).name}` });
  state.activePage='friends'; state.social.activeTab='requests'; persist(); closeModal(); render(); toast('Invitation sent', `${profileFor(userId).name} must accept before joining ${group.name}.`);
}

function submitExpense(form) {
  const fd = new FormData(form); const editId = form.dataset.editId; const existing = editId ? expenseById(editId) : null;
  const description = String(fd.get('description') || '').trim(), groupId = String(fd.get('groupId') || ''), paidBy = String(fd.get('paidBy') || ''), amount = paise(fd.get('amount')), date = String(fd.get('date') || todayISO()), category = String(fd.get('category') || 'Other'), method = String(fd.get('splitMethod') || 'EQUAL');
  const group = groupById(groupId); const ids = [...new Set(fd.getAll('participants').map(String))];
  if (!description) return showFormError('Add a short description so everyone knows what this was for.');
  if (!group) return showFormError('Choose a valid group.');
  if (!isMember(groupId, paidBy)) return showFormError('The payer must be a member of the selected group.');
  if (!Number.isInteger(amount) || amount <= 0) return showFormError('Enter an amount greater than ₹0.00.');
  if (!ids.length) return showFormError('Choose at least one participant.');
  if (!ids.every(id => isMember(groupId, id))) return showFormError('All participants must belong to the selected group.');
  const values = {};
  ids.forEach(id => { values[id] = $(`[data-expense-share="${id}"]`, form)?.value ?? 0; });
  const calculated = calcShares(amount, ids, method, values);
  if (calculated.error) return showFormError(calculated.error);
  if (Object.values(calculated.shares).reduce((s,v)=>s+v,0) !== amount) return showFormError('The shares must equal the total expense exactly.');
  const expense = { id: existing?.id || uid('e'), groupId, description, amount, paidBy, date, category, splitMethod: method, participants: ids, shares: calculated.shares };
  if (existing) {
    const idx = state.expenses.findIndex(e => e.id === existing.id); state.expenses[idx] = expense;
    logActivity({ groupId, type: 'expense', actor: 'sab', message: `updated ${description}`, amount, expenseId: expense.id });
  } else {
    state.expenses.push(expense); logActivity({ groupId, type: 'expense', actor: 'sab', message: `added ${description}`, amount, expenseId: expense.id });
  }
  state.selectedGroupId = groupId; state.activePage = 'expenses'; state.searchQuery = '';
  persist(); closeModal(); render(); toast(existing ? 'Expense updated' : 'Expense added', `${description} · ${money(amount)}. Shares add up exactly.`);
}
function submitSettlement(form) {
  const fd = new FormData(form); const groupId = String(fd.get('groupId') || ''), from = String(fd.get('from') || ''), to = String(fd.get('to') || ''), amount = paise(fd.get('amount')), note = String(fd.get('note') || '').trim();
  if (!groupById(groupId)) return showFormError('Choose a valid group.');
  if (!isMember(groupId, from) || !isMember(groupId, to)) return showFormError('Both people must belong to the selected group.');
  if (from === to) return showFormError('The person paying and receiving must be different.');
  if (!Number.isInteger(amount) || amount <= 0) return showFormError('Enter a payment greater than ₹0.00.');
  const settlement = { id: uid('s'), groupId, from, to, amount, date: todayISO(), note, status: 'recorded' };
  state.settlements.push(settlement); logActivity({ groupId, type: 'settlement', actor: from, message: `recorded a payment to ${person(to).name}`, amount });
  state.selectedGroupId = groupId; state.activePage = 'settlements'; persist(); closeModal(); render(); toast('Payment recorded', `${person(from).name} → ${person(to).name}: ${money(amount)}.`);
}
function submitBudget(form) {
  const fd = new FormData(form); const groupId = String(fd.get('groupId') || ''), amount = paise(fd.get('budget')); const group = groupById(groupId);
  if (!group) return showFormError('Choose a valid group.');
  if (!Number.isInteger(amount) || amount <= 0) return showFormError('Enter a budget greater than ₹0.00.');
  group.budget = amount; state.selectedGroupId = groupId; state.activePage = 'budget';
  logActivity({ groupId, type: 'budget', actor: 'sab', message: `updated the group budget to ${money(amount)}`, amount });
  persist(); closeModal(); render(); toast('Budget saved', `${group.name} is now tracking ${money(amount)}.`);
}
function submitSettings(form) {
  const url = String(new FormData(form).get('apiBase') || '').trim();
  if (!/^https?:\/\//i.test(url)) return showFormError('Enter a complete URL that starts with http:// or https://.');
  localStorage.setItem('spliz_api_base', url.replace(/\/$/, ''));
  toast('API URL saved', 'The demo still uses browser data; test the URL to check that the backend responds.');
  $('#api-status').classList.remove('connected'); $('#api-status').innerHTML = '<i></i><span>URL saved · connection not yet checked</span>';
}
function submitModal(form) {
  clearFormError();
  switch (form.dataset.form) {
    case 'create-group': return submitGroup(form);
    case 'add-member': return submitMember(form);
    case 'invite-user-group': return submitUserGroupInvite(form);
    case 'expense': return submitExpense(form);
    case 'settlement': return submitSettlement(form);
    case 'budget': return submitBudget(form);
    case 'settings': return submitSettings(form);
  }
}
function deleteExpense(id) {
  const expense = expenseById(id); if (!expense) return;
  pendingConfirm = () => {
    state.expenses = state.expenses.filter(e => e.id !== id);
    logActivity({ groupId: expense.groupId, type: 'expense', actor: 'sab', message: `removed ${expense.description}`, amount: expense.amount });
    if (state.simExpenseId === id) { state.simExpenseId = groupExpenses(expense.groupId).find(e=>e.id!==id)?.id || null; state.simParticipants = null; state.simValues = {}; }
    persist(); render(); toast('Expense removed', 'Balances have been recalculated from the remaining records.');
  };
  $('#modal-card').innerHTML = `${modalHeader('Remove this expense?', 'This removes the expense from the demo ledger and recalculates the group’s balances.')}<div class="modal-body"><div class="settings-note"><strong>${escapeHtml(expense.description)}</strong><br>${money(expense.amount)} · ${escapeHtml(groupById(expense.groupId)?.name || '')}<br><br>This prototype does not rewrite any separately recorded settlements when an expense is removed.</div><div class="modal-footer"><button class="button button-outline" data-action="close-modal">Keep expense</button><button class="button button-danger" data-action="confirm-delete-expense">Remove expense</button></div></div>`;
  currentModal = { type: 'confirm-delete', id }; $('#modal-layer').classList.add('open'); $('#modal-layer').setAttribute('aria-hidden','false'); hydrateIcons($('#modal-card'));
}
function deleteConfirm() { if (pendingConfirm) pendingConfirm(); pendingConfirm = null; closeModal(); render(); }

function applySimulator() {
  const expense = expenseById(state.simExpenseId); if (!expense) return toast('Choose an expense', 'Select an expense before confirming a new split.', 'error');
  const config = getSimulatorConfig(expense);
  if (config.calc.error) return toast('Check the split amounts', config.calc.error, 'error');
  const sum = Object.values(config.calc.shares).reduce((s,v)=>s+v,0);
  if (sum !== expense.amount) return toast('Shares do not match', 'The proposed shares must equal the expense amount.', 'error');
  // The simulator only mutates saved data after this explicit confirm action.
  expense.participants = [...config.ids]; expense.shares = { ...config.calc.shares }; expense.splitMethod = config.method;
  logActivity({ groupId: expense.groupId, type: 'expense', actor: 'sab', message: `applied a ${config.method.toLowerCase()} split to ${expense.description}`, amount: expense.amount, expenseId: expense.id });
  state.activePage = 'simulator'; state.simParticipants = [...expense.participants]; state.simValues = {};
  persist(); render(); toast('New split saved', `${expense.description} now has the proposed shares.`);
}
function resetSimulator() {
  const expense = expenseById(state.simExpenseId);
  state.simMethod = 'EQUAL'; state.simValues = {}; state.simParticipants = expense ? [...expense.participants] : [];
  render(); toast('Preview reset', 'The simulator is back to an equal split with the saved participants.');
}
function updateModalGroupRelatedFields(groupId, formType) {
  const group = groupById(groupId);
  if (!group) return;
  if (formType === 'expense') {
    const payer = $('#expense-payer');
    const oldPayer = payer?.value;
    if (payer) payer.innerHTML = memberSelectOptions(groupId, group.members.includes(oldPayer) ? oldPayer : 'sab');
    const grid = $('#expense-participant-grid');
    const form = $('#modal-form');
    const selected = $$('input[name="participants"]:checked', form).map(el=>el.value);
    if (grid) grid.innerHTML = group.members.map(id => `<label class="check-item"><input type="checkbox" name="participants" value="${id}" ${selected.includes(id) || (!selected.length && group.members.includes(id)) ? 'checked' : ''} />${escapeHtml(person(id).name)}</label>`).join('');
    updateExpenseCustomShares();
  } else if (formType === 'settlement') {
    const from = $('#settlement-from')?.value, to = $('#settlement-to')?.value;
    if ($('#settlement-from')) $('#settlement-from').innerHTML = memberSelectOptions(groupId, group.members.includes(from) ? from : group.members[0]);
    if ($('#settlement-to')) $('#settlement-to').innerHTML = memberSelectOptions(groupId, group.members.includes(to) ? to : group.members.find(id=>id !== from) || group.members[0]);
  }
}
function exportCsv() {
  const rows = [['Description','Group','Amount INR','Paid by','Category','Date','Split method','Participants']];
  state.expenses.forEach(e => rows.push([e.description, groupById(e.groupId)?.name || '', rupees(e.amount).toFixed(2), person(e.paidBy).name, e.category, e.date, e.splitMethod, e.participants.map(id=>person(id).name).join('; ')]));
  const csv = rows.map(row => row.map(v => {
    // Prefix spreadsheet formula-like content to avoid treating untrusted descriptions as formulas.
    const str = String(v ?? ''); const safe = /^[=+@\-]/.test(str) ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
  }).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'spliz-expenses.csv'; a.click(); URL.revokeObjectURL(url);
  toast('CSV exported', `${state.expenses.length} expense records included.`);
}

function exportSettlementsCsv() {
  const rows = [['Group','From','To','Amount INR','Date','Note','Status']];
  state.settlements.forEach(item=>rows.push([groupById(item.groupId)?.name||'',person(item.from).name,person(item.to).name,rupees(item.amount).toFixed(2),item.date,item.note||'',item.status||'recorded']));
  const csv = rows.map(row=>row.map(v=>`"${String(v??'').replace(/[\r\n]/g,' ').replace(/"/g,'""')}"`).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'})); const a=document.createElement('a'); a.href=url; a.download='spliz-settlements.csv'; a.click(); URL.revokeObjectURL(url); toast('Settlement CSV exported', `${state.settlements.length} demo records included.`);
}

// Click handling is delegated because page content is re-rendered after state changes.
document.body.addEventListener('click', event => {
  const target = event.target.closest('[data-action], [data-page], [data-group-open], [data-activity-filter], [data-settings-section]');
  if (!target) return;
  if (target.dataset.page) { setPage(target.dataset.page); return; }
  if (target.dataset.settingsSection) { state.settingsSection = target.dataset.settingsSection; persist(); render(); return; }
  if (target.dataset.groupOpen) { selectGroup(target.dataset.groupOpen); return; }
  if (target.dataset.activityFilter) { state.activityFilter = target.dataset.activityFilter; persist(); render(); return; }
  const action = target.dataset.action;
  switch (action) {
    case 'toggle-sidebar':
      if (window.innerWidth <= 780) $('.sidebar').classList.toggle('mobile-open');
      else document.body.classList.toggle('sidebar-collapsed');
      break;
    case 'open-expense': openModal('expense'); break;
    case 'open-create-group': openModal('create-group'); break;
    case 'open-add-member': openModal('add-member'); break;
    case 'open-settlement': openModal('settlement'); break;
    case 'open-budget': openModal('budget'); break;
    case 'open-settings': setPage('settings'); break;
    case 'open-group-settings': state.groupSettingsId = state.selectedGroupId; setPage('group-settings'); break;
    case 'back-to-group': setPage('group-detail'); break;
    case 'friend-tab': state.social.activeTab = target.dataset.tab; state.activePage = 'friends'; persist(); render(); break;
    case 'open-api-settings': openModal('settings'); break;
    case 'goto-security-settings': state.settingsSection = 'security'; setPage('settings'); break;
    case 'send-friend-request': sendFriendRequest(target.dataset.userId); break;
    case 'invite-user-to-group': openModal('invite-user-group', { userId: target.dataset.userId }); break;
    case 'accept-friend-request': acceptFriendRequest(target.dataset.userId); break;
    case 'decline-friend-request': declineFriendRequest(target.dataset.userId); break;
    case 'cancel-friend-request': cancelFriendRequest(target.dataset.userId); break;
    case 'remove-friend': removeFriend(target.dataset.userId); break;
    case 'view-user-qr': state.social.selectedQrUser = target.dataset.userId; state.social.activeTab = 'qr'; setPage('friends'); break;
    case 'save-social-profile': saveSocialDiscovery(); break;
    case 'accept-group-invite': acceptGroupInvite(target.dataset.inviteId); break;
    case 'decline-group-invite': declineGroupInvite(target.dataset.inviteId); break;
    case 'cancel-group-invite': cancelGroupInvite(target.dataset.inviteId); break;
    case 'simulate-group-accept': simulateGroupInviteAcceptance(target.dataset.inviteId); break;
    case 'search-people': renderPeopleResults(); break;
    case 'upload-qr-image': $('#qr-image-input')?.click(); break;
    case 'qr-camera-start': startQrCamera(); break;
    case 'qr-camera-stop': stopQrCamera(); break;
    case 'lookup-profile-token': lookupProfileToken(); break;
    case 'copy-profile-link': copyProfileLink(); break;
    case 'share-profile': shareProfile(); break;
    case 'copy-profile-token': copyProfileToken(); break;
    case 'save-settings-profile': $('#settings-profile-form')?.requestSubmit(); break;
    case 'save-settings-preferences': $('#settings-preferences-form')?.requestSubmit(); break;
    case 'save-settings-notifications': $('#settings-notifications-form')?.requestSubmit(); break;
    case 'save-privacy-settings': savePrivacyFormFromCurrent(); break;
    case 'archive-group-placeholder': toast('Archive placeholder', 'Archiving needs the backend to protect existing financial records.', 'error'); break;
    case 'export-settlements': exportSettlementsCsv(); break;
    case 'save-group-settings': $('#group-settings-form')?.requestSubmit(); break;
    case 'change-password-placeholder': toast('Security action needs the backend', 'Password changes will be connected to the authenticated Spring Boot endpoint.', 'error'); break;
    case 'logout-other-sessions': toast('Session management placeholder', 'Other-session revocation will be provided by the backend.'); break;
    case 'request-account-deletion': requestAccountDeletion(); break;
    case 'help-placeholder': toast('Support placeholder', 'Connect this control to the help page or feedback endpoint when ready.'); break;
    case 'show-notifications': openModal('notifications'); break;
    case 'close-modal': closeModal(); break;
    case 'edit-expense': openModal('expense', { id: target.dataset.id }); break;
    case 'delete-expense': deleteExpense(target.dataset.id); break;
    case 'confirm-delete-expense': deleteConfirm(); break;
    case 'apply-simulator': applySimulator(); break;
    case 'reset-simulator': resetSimulator(); break;
    case 'record-suggested': openModal('settlement', { groupId: state.selectedGroupId, from: target.dataset.from, to: target.dataset.to, amount: Number(target.dataset.amount) }); break;
    case 'export-csv': exportCsv(); break;
    case 'test-api': testAPI(); break;
    case 'demo-logout': stopQrCamera(); sessionStorage.removeItem('spliz_demo_session'); localStorage.removeItem('spliz_demo_session'); window.location.replace('./login.html'); break;
    case 'go-activity': closeModal(); setPage('activity'); break;
  }
});

document.body.addEventListener('submit', event => {
  if (event.target.matches('#modal-form')) { event.preventDefault(); submitModal(event.target); return; }
  if (event.target.matches('#settings-profile-form')) { event.preventDefault(); saveProfileSettings(event.target); return; }
  if (event.target.matches('#settings-preferences-form')) { event.preventDefault(); savePreferenceSettings(event.target); return; }
  if (event.target.matches('#settings-notifications-form')) { event.preventDefault(); saveNotificationSettings(event.target); return; }
  if (event.target.matches('#group-settings-form')) { event.preventDefault(); saveGroupSettings(event.target); return; }
});
document.body.addEventListener('change', event => {
  const el = event.target;
  if (el.matches('#expense-group')) updateModalGroupRelatedFields(el.value, 'expense');
  if (el.matches('#settlement-group')) updateModalGroupRelatedFields(el.value, 'settlement');
  if (el.matches('#expense-method') || el.matches('input[name="participants"]')) updateExpenseCustomShares();
  if (el.matches('#expense-group-filter')) {
    const all = [...state.expenses].sort((a,b)=>b.date.localeCompare(a.date)); const query = state.searchQuery.trim().toLowerCase();
    const queryFiltered = query ? all.filter(e=>`${e.description} ${e.category} ${person(e.paidBy).name} ${groupById(e.groupId)?.name}`.toLowerCase().includes(query)) : all;
    $('#expense-table-holder').innerHTML = renderExpenseTable(filterExpenseGroup(queryFiltered, el.value)); hydrateIcons($('#expense-table-holder'));
  }
  if (el.matches('#sim-group-select')) { selectGroup(el.value, 'simulator'); }
  if (el.matches('#sim-expense-select')) { state.simExpenseId = el.value; state.simParticipants = null; state.simValues = {}; state.simMethod = 'EQUAL'; render(); }
  if (el.matches('#sim-method')) { state.simMethod = el.value; state.simValues = {}; render(); }
  if (el.matches('[data-sim-participant]')) {
    const id = el.dataset.simParticipant; const ids = new Set(state.simParticipants || []);
    if (el.checked) ids.add(id); else ids.delete(id);
    state.simParticipants = [...ids];
    // Keep the chosen rule; initialise defaults for the new participant set.
    state.simValues = {};
    const config = getSimulatorConfig(expenseById(state.simExpenseId));
    const custom = $('#sim-custom-fields'); if (custom) custom.innerHTML = simulatorCustomFields(expenseById(state.simExpenseId), config);
    updateSimulatorResultOnly();
    return;
  }
  if (el.matches('#settlement-group-select')) selectGroup(el.value, 'settlements');
  if (el.matches('#budget-group-select')) selectGroup(el.value, 'budget');
  if (el.matches('#budget-group') && currentModal?.type === 'budget') { state.selectedGroupId = el.value; }
  if (el.matches('#member-group') && currentModal?.type === 'add-member') {
    const type = $('#member-type')?.value || 'friend'; currentModal.groupId = el.value;
    $('#modal-card').innerHTML = modalContent(currentModal); hydrateIcons($('#modal-card'));
    const selector = $('#member-type'); if (selector) { selector.value = type; selector.dispatchEvent(new Event('change', { bubbles: true })); }
    return;
  }
  if (el.matches('#member-type')) { const isFriend = el.value === 'friend'; const fw = $('#member-friend-wrap'), nw = $('#member-nonfriend-wrap'), fs = $('#member-friend'), ns = $('#member-nonfriend'), note = $('#member-invite-note'); if (fw) fw.hidden = !isFriend; if (nw) nw.hidden = isFriend; if (fs) { fs.disabled = !isFriend || !fs.options.length || !fs.value; fs.required = isFriend; } if (ns) { ns.disabled = isFriend || !ns.options.length; ns.required = !isFriend; } if (note) note.innerHTML = isFriend ? '<strong>Direct add.</strong> Your friend is added to this demo group immediately.' : '<strong>Request first.</strong> This person will remain outside the group until they accept the invitation.'; const submit = $('#modal-form button[type=submit]'); if (submit) submit.textContent = isFriend ? 'Add friend' : 'Send invitation'; }
  if (el.matches('#people-search-type')) { state.social.searchType = el.value; state.social.searchQuery = ''; const input = $('#people-search'); const label = $('label[for="people-search"]'); if (label) label.textContent = el.value === 'name' ? 'Person’s name' : el.value === 'mobile' ? 'Full mobile number' : 'Full UPI ID'; if (input) { input.value = ''; input.placeholder = el.value === 'name' ? 'Try “Nisha” or “Rahul”' : el.value === 'mobile' ? 'Enter the exact mobile number' : 'Enter the exact UPI ID'; input.inputMode = el.value === 'mobile' ? 'tel' : 'text'; } renderPeopleResults(); }
  if (el.matches('#group-settings-select')) { state.groupSettingsId = el.value; state.selectedGroupId = el.value; persist(); render(); }
  if (el.matches('[data-pref-theme]')) { state.preferences.theme = el.value; persist(); document.body.classList.toggle('theme-dark', el.value === 'dark'); }
  if (el.matches('#qr-image-input') && el.files?.[0]) scanQrImage(el.files[0]);
});
document.body.addEventListener('input', event => {
  const el = event.target;
  if (el.matches('#people-search')) { state.social.searchQuery = el.value; renderPeopleResults(); return; }
  if (el.matches('#global-search')) {
    state.searchQuery = el.value;
    if (state.activePage !== 'expenses') setPage('expenses');
    else {
      const holder = $('#expense-table-holder');
      if (holder) {
        const query = state.searchQuery.trim().toLowerCase(); const filtered = state.expenses.filter(e => !query || `${e.description} ${e.category} ${person(e.paidBy).name} ${groupById(e.groupId)?.name}`.toLowerCase().includes(query)).sort((a,b)=>b.date.localeCompare(a.date));
        holder.innerHTML = renderExpenseTable(filterExpenseGroup(filtered, $('#expense-group-filter')?.value || 'all')); hydrateIcons(holder);
      }
    }
  }
  if (el.matches('.sim-share-input')) {
    state.simValues[el.dataset.simValue] = el.value;
    const expense = expenseById(state.simExpenseId); const config = getSimulatorConfig(expense);
    const panel = $('#sim-result-panel'); if (panel) { panel.innerHTML = renderSimulatorResults(expense, config); hydrateIcons(panel); }
  }
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeModal();
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); $('#global-search')?.focus(); }
  if (event.key === 'Enter' && event.target.matches('.group-card[role="button"]')) selectGroup(event.target.dataset.groupOpen);
});

async function testAPI() {
  const input = $('#api-base'); const status = $('#api-status'); const url = input?.value.trim();
  if (!url) return showFormError('Enter the API base URL first.');
  const button = $('[data-action="test-api"]');
  if (button) { button.disabled = true; button.innerHTML = '<span class="icon icon-exchange"></span>Checking…'; }
  try {
    await testApiConnection(url);
    if (status) { status.classList.add('connected'); status.innerHTML = '<i></i><span>Connected — GET /groups returned a successful response.</span>'; }
    toast('Backend reachable', 'The /groups endpoint responded. The current screens still use demo data until the service adapter is connected.');
  } catch (error) {
    if (status) { status.classList.remove('connected'); status.innerHTML = `<i></i><span>Could not connect: ${escapeHtml(error.message || 'network error')}</span>`; }
    toast('Connection failed', 'Check that Spring Boot is running, the URL is correct, and CORS allows this frontend.', 'error');
  } finally {
    if (button) { button.disabled = false; button.innerHTML = '<span class="icon icon-exchange"></span>Test connection'; hydrateIcons(button); }
  }
}

// Frontend-only demo gate. Real account/session validation must be implemented by Spring Security.
if (!sessionStorage.getItem('spliz_demo_session') && !localStorage.getItem('spliz_demo_session')) {
  if (window.location.hash) sessionStorage.setItem('spliz_return_hash', window.location.hash);
  window.location.replace('./login.html');
} else {
  // First render. Demo state is persisted locally so interactions survive a page refresh.
  const profileHash = window.location.hash.match(/^#profile=(.+)$/);
  if (profileHash) { const token = decodeURIComponent(profileHash[1]); const found = Object.values(state.directory).find(item => item.profileToken === token); if (found) { state.social.selectedQrUser = found.id; state.social.scannedUserId = found.id; state.social.activeTab = 'qr'; state.activePage = 'friends'; } }
  render();
}
