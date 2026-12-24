import { getApiBase, setApiBase, testApiConnection, isApiMode, setApiMode } from './api.js';
import { authService } from './services/auth-service.js';
import { userService } from './services/user-service.js';
import { groupService } from './services/group-service.js';
import { expenseService } from './services/expense-service.js';
import { socialService } from './services/social-service.js';
import { settingsService } from './services/settings-service.js';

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
const formatDate = value => {
  if (!value) return '';
  const dateStr = String(value).slice(0, 10);
  return new Date(`${dateStr}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};
const formatRelative = value => {
  if (!value) return '';
  const date = new Date(value);
  const diff = Math.floor((new Date(todayISO()) - new Date(date.toISOString().slice(0, 10))) / 86400000);
  if (diff <= 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return `${diff} days ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

function debounce(fn, delay = 300) {
  let timer = null;
  return function (...args) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

const defaultPreferences = () => ({
  theme: 'light',
  currency: 'INR',
  dateFormat: 'DD MMM YYYY',
  defaultSplit: 'EQUAL',
  defaultCategory: 'Food',
  defaultGroup: null,
  notifications: {
    expenseUpdates: true,
    settlementUpdates: true,
    friendRequests: true,
    groupInvites: true,
    budgetAlerts: true,
    emailDigest: false
  },
  discoverability: {
    byName: true,
    byMobile: true,
    byUpi: true,
    showEmailToFriends: false
  }
});

// Primary reactive state
let state = {
  isBackendMode: false,
  currentUser: null,
  groups: [],
  expenses: [],
  settlements: [],
  activities: [],
  people: {},
  directory: {},
  profile: { id: '', name: 'Spliz User', email: '', mobile: '', upi: '' },
  preferences: defaultPreferences(),
  settingsSection: 'profile',
  groupSettingsId: null,
  social: {
    friends: [],
    friendRequestsIn: [],
    friendRequestsOut: [],
    groupInvitesIn: [],
    groupInvitesOut: [],
    activeTab: 'friends',
    searchType: 'name',
    searchQuery: '',
    searchResults: [],
    scannedUserId: null,
    selectedQrUser: null,
    profileQrData: null
  },
  groupBalancesCache: {},
  groupSuggestionsCache: {},
  groupBudgetsCache: {},
  selectedGroupId: null,
  activePage: 'overview',
  simExpenseId: null,
  simMethod: 'EQUAL',
  simParticipants: null,
  simValues: {},
  activityFilter: 'all',
  searchQuery: ''
};

let currentModal = null;
let pendingConfirm = null;
let toastCounter = 0;

function currentUserName() {
  return state.profile?.name || state.currentUser?.displayName || 'Spliz User';
}

function isCurrentMemberOrUser(id) {
  if (!id) return false;
  if (state.profile?.id && (id === state.profile.id || state.people[id]?.userId === state.profile.id)) return true;
  if (!state.isBackendMode && id === 'sab') return true;
  return false;
}

function person(id) {
  if (!id) return { id: '', name: 'Unknown member', initials: '?', avatarClass: 'avatar-dev' };
  let p = state.people[id];
  if (!p) {
    p = Object.values(state.people).find(x => x.id === id || x.userId === id);
  }
  if (!p) {
    p = state.directory[id];
  }
  if (p) {
    const isMe = (p.userId && p.userId === state.profile?.id) || p.id === state.profile?.id;
    const pName = p.name || p.displayName || (isMe ? state.profile?.name : '') || 'Group member';
    return {
      ...p,
      name: pName,
      initials: p.initials || memberInitials(pName)
    };
  }
  if (id === state.profile?.id) {
    return {
      id,
      name: state.profile?.name || 'You',
      initials: memberInitials(state.profile?.name || 'You'),
      avatarClass: 'avatar-sab'
    };
  }
  return { id, name: 'Group member', initials: 'GM', avatarClass: 'avatar-dev' };
}

function profileFor(id) {
  if (!id) return { id: '', name: 'Unknown user', initials: '?' };
  const p = person(id);
  return state.directory[id] || {
    ...p,
    id,
    name: p.name,
    discoverableByName: true,
    discoverableByMobile: false,
    discoverableByUpi: false,
    profileToken: `spx_${id}`
  };
}

function groupById(id) {
  return state.groups.find(group => group.id === id);
}

function expenseById(id) {
  return state.expenses.find(expense => expense.id === id);
}

function groupExpenses(groupId) {
  return state.expenses.filter(expense => expense.groupId === groupId);
}

function groupSettlements(groupId) {
  return state.settlements.filter(settlement => settlement.groupId === groupId && settlement.status !== 'voided');
}

function isMember(groupId, memberId) {
  const group = groupById(groupId);
  if (!group || !group.members) return false;
  return group.members.includes(memberId) ||
    Boolean(state.people[memberId]?.userId && group.members.includes(state.people[memberId].userId)) ||
    group.members.some(mId => state.people[mId]?.userId === memberId);
}

function relationship(userId) {
  const social = state.social || {};
  if ((social.friends || []).includes(userId)) return 'friend';
  if ((social.friendRequestsIn || []).some(r => r.userId === userId)) return 'incoming';
  if ((social.friendRequestsOut || []).some(r => r.userId === userId)) return 'outgoing';
  return 'none';
}

function evenShares(totalPaise, memberIds) {
  const ids = [...new Set(memberIds)];
  if (!ids.length) return {};
  const base = Math.floor(totalPaise / ids.length);
  const remainder = totalPaise % ids.length;
  return Object.fromEntries(ids.map((id, index) => [id, base + (index < remainder ? 1 : 0)]));
}

function netBalance(memberOrUserId, groupId) {
  if (state.isBackendMode && state.groupBalancesCache[groupId]) {
    const balanceObj = state.groupBalancesCache[groupId].find(b => b.memberId === memberOrUserId || b.userId === memberOrUserId);
    if (balanceObj) return balanceObj.netBalancePaise;
  }
  // Client-side fallback computation
  let balance = 0;
  groupExpenses(groupId).forEach(e => {
    if (e.paidBy === memberOrUserId) balance += e.amount;
    if (e.shares?.[memberOrUserId]) balance -= e.shares[memberOrUserId];
  });
  groupSettlements(groupId).forEach(s => {
    if (s.from === memberOrUserId) balance += s.amount;
    if (s.to === memberOrUserId) balance -= s.amount;
  });
  return balance;
}

function groupBalances(groupId) {
  if (state.isBackendMode && state.groupBalancesCache[groupId]) {
    return state.groupBalancesCache[groupId].map(b => ({
      memberId: b.memberId,
      userId: b.userId,
      ...person(b.memberId),
      name: b.displayName || person(b.memberId).name,
      paid: b.totalPaidPaise,
      share: b.totalSharePaise,
      balance: b.netBalancePaise
    }));
  }
  const group = groupById(groupId);
  if (!group) return [];
  return group.members.map(id => {
    const p = person(id);
    let paid = 0, share = 0;
    groupExpenses(groupId).forEach(e => {
      if (e.paidBy === id) paid += e.amount;
      if (e.shares?.[id]) share += e.shares[id];
    });
    return { memberId: id, ...p, paid, share, balance: netBalance(id, groupId) };
  });
}

function totalGroupSpend(groupId) {
  return groupExpenses(groupId).reduce((sum, expense) => sum + expense.amount, 0);
}

function totalSpend() {
  return state.expenses.reduce((sum, expense) => sum + expense.amount, 0);
}

function overallPersonalBalance() {
  const myId = state.profile?.id || 'sab';
  return state.groups.reduce((sum, group) => sum + netBalance(myId, group.id), 0);
}

function settlementSuggestions(groupId) {
  if (state.isBackendMode && state.groupSuggestionsCache[groupId]) {
    return state.groupSuggestionsCache[groupId].map(t => ({
      from: t.fromMemberId,
      to: t.toMemberId,
      fromName: t.fromDisplayName,
      toName: t.toDisplayName,
      amount: t.amountPaise
    }));
  }
  // Client-side greedy simplification fallback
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
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  return words.length > 1 ? `${words[0][0]}${words[1][0]}`.toUpperCase() : (words[0]?.slice(0, 2) || '?').toUpperCase();
}

function avatar(id, size = '') {
  const p = person(id);
  return `<span class="avatar ${p.avatarClass || 'avatar-dev'} ${size}" title="${escapeHtml(p.name)}">${escapeHtml(p.initials || memberInitials(p.name))}</span>`;
}

function avatarStack(ids, limit = 5) {
  const shown = (ids || []).slice(0, limit).map(id => avatar(id, 'avatar-sm')).join('');
  const rest = (ids || []).length - limit;
  return `<span class="avatar-stack">${shown}${rest > 0 ? `<span class="avatar avatar-sm" style="background:#eff4ee;color:#72887b">+${rest}</span>` : ''}</span>`;
}

function categoryMeta(category) {
  const map = {
    Food: { emoji: '🍜', bg: '#fff0e4', icon: 'utensils' },
    Stay: { emoji: '🛏️', bg: '#f1eaff', icon: 'bed' },
    Transport: { emoji: '🚕', bg: '#e9f1ff', icon: 'car' },
    Tickets: { emoji: '🎟️', bg: '#fff1db', icon: 'ticket' },
    Groceries: { emoji: '🛒', bg: '#e3f5eb', icon: 'basket' },
    Essentials: { emoji: '🧺', bg: '#e5f3f4', icon: 'basket' },
    Supplies: { emoji: '📎', bg: '#f2ebff', icon: 'paperclip' },
    Other: { emoji: '🧾', bg: '#eef2ef', icon: 'receipt' }
  };
  return map[category] || map.Other;
}

function getRecentExpenses(limit = 5, groupId = null) {
  return [...state.expenses]
    .filter(e => !groupId || e.groupId === groupId)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .slice(0, limit);
}

function pageName(page) {
  const names = {
    overview: 'Overview',
    groups: 'My groups',
    friends: 'Friends & discover',
    settings: 'Settings',
    'group-settings': 'Group settings',
    'group-detail': groupById(state.selectedGroupId)?.name || 'Group details',
    expenses: 'Expenses',
    simulator: 'Fairness simulator',
    settlements: 'Settle up',
    activity: 'Activity',
    budget: 'Budget & insights'
  };
  return names[page] || 'Overview';
}

function setPage(page) {
  state.activePage = page;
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
  if (state.isBackendMode) {
    loadGroupDetailsAndExpenses(groupId).then(() => render());
  } else {
    render();
  }
  $('.sidebar')?.classList.remove('mobile-open');
}

// -----------------------------------------------------------------
// Real Backend Data Synchronization
// -----------------------------------------------------------------

async function loadBackendData() {
  try {
    // 1. Load user profile
    const profile = await userService.getProfile();
    state.currentUser = profile;
    state.profile = {
      id: profile.id,
      name: profile.displayName,
      email: profile.email,
      mobile: profile.mobileNumber || profile.mobileE164 || '',
      upi: profile.upiId || ''
    };
    state.people[profile.id] = {
      id: profile.id,
      userId: profile.id,
      name: profile.displayName,
      initials: memberInitials(profile.displayName),
      avatarClass: 'avatar-sab',
      role: 'You'
    };

    // 2. Load user groups
    const rawGroups = await groupService.getUserGroups();
    const tones = ['peach', 'mint', 'lavender'];
    state.groups = (rawGroups || []).map((g, idx) => ({
      id: g.id,
      name: g.name,
      description: g.description || '',
      emoji: g.emoji || '👥',
      tone: tones[idx % 3],
      members: [],
      budget: 0,
      createdAt: g.createdAt,
      ownerId: g.ownerId
    }));

    if (!state.selectedGroupId || !groupById(state.selectedGroupId)) {
      state.selectedGroupId = state.groups[0]?.id || null;
    }

    // 3. Load social data (friends, requests, invites)
    await loadSocialData();

    // 4. Load group-specific details and members for all groups so dropdowns and options are always populated
    await Promise.all(state.groups.map(g => loadGroupDetailsAndExpenses(g.id)));

    // 5. Load preferences and privacy
    await loadSettingsData();
  } catch (err) {
    console.error('Error loading backend data:', err);
    toast('Data sync warning', err.message || 'Could not load complete backend data', 'error');
  }
}

async function loadGroupDetailsAndExpenses(groupId) {
  if (!groupId) return;
  try {
    // A. Fetch group details with members
    const groupDetails = await groupService.getGroupDetails(groupId);
    let memberList = groupDetails?.members;
    if (!memberList || !memberList.length) {
      try {
        memberList = await groupService.getMembers(groupId);
      } catch (e) {
        console.warn('Could not fetch members fallback:', e);
      }
    }
    const targetGroup = groupById(groupId);
    if (targetGroup && Array.isArray(memberList)) {
      targetGroup.members = memberList.map(m => {
        const isMe = m.userId === state.profile?.id || m.id === state.profile?.id;
        const memberName = m.name || m.displayName || m.fullName || (isMe ? state.profile?.name : '') || 'Group member';
        state.people[m.id] = {
          id: m.id,
          userId: m.userId,
          name: memberName,
          email: m.email,
          initials: memberInitials(memberName),
          avatarClass: isMe ? 'avatar-sab' : 'avatar-dev',
          role: m.role
        };
        // Also map by userId
        if (m.userId) {
          state.people[m.userId] = state.people[m.id];
        }
        return m.id;
      });
    }

    // B. Fetch group expenses
    const rawExpenses = await expenseService.getGroupExpenses(groupId);
    // Remove existing expenses for this group and replace with fresh data
    state.expenses = [
      ...state.expenses.filter(e => e.groupId !== groupId),
      ...(rawExpenses || []).map(e => ({
        id: e.id,
        groupId: e.groupId,
        description: e.description,
        amount: e.amountPaise,
        paidBy: e.paidByMemberId,
        date: e.expenseDate,
        category: e.category || 'Other',
        splitMethod: e.splitMethod,
        participants: (e.shares || []).map(s => s.memberId),
        shares: Object.fromEntries((e.shares || []).map(s => [s.memberId, s.sharePaise]))
      }))
    ];

    // C. Fetch authoritative group balances
    try {
      const balRes = await expenseService.getGroupBalances(groupId);
      state.groupBalancesCache[groupId] = balRes?.members || balRes?.memberBalances || balRes?.balances || [];
    } catch (e) {
      console.warn('Could not load group balances:', e);
    }

    // D. Fetch settlement suggestions
    try {
      const sugRes = await expenseService.getSettlementSuggestions(groupId);
      state.groupSuggestionsCache[groupId] = sugRes?.suggestions || [];
    } catch (e) {
      console.warn('Could not load settlement suggestions:', e);
    }

    // E. Fetch recorded settlements
    try {
      const rawSettlements = await expenseService.getGroupSettlements(groupId);
      state.settlements = [
        ...state.settlements.filter(s => s.groupId !== groupId),
        ...(rawSettlements || []).map(s => ({
          id: s.id,
          groupId: s.groupId,
          from: s.paidByMemberId,
          to: s.paidToMemberId,
          amount: s.amountPaise,
          date: s.settlementDate,
          note: s.note,
          status: 'recorded'
        }))
      ];
    } catch (e) {
      console.warn('Could not load group settlements:', e);
    }

    // F. Fetch group budget
    try {
      const budgetRes = await settingsService.getGroupBudget(groupId);
      if (targetGroup) targetGroup.budget = budgetRes.amountPaise;
      state.groupBudgetsCache[groupId] = budgetRes;
    } catch {
      if (targetGroup) targetGroup.budget = 0;
      delete state.groupBudgetsCache[groupId];
    }

    // G. Fetch group activity
    try {
      const activityRes = await settingsService.getGroupActivity(groupId, 0, 30);
      const logs = activityRes?.content || [];
      state.activities = [
        ...state.activities.filter(a => a.groupId !== groupId),
        ...logs.map(log => ({
          id: log.id,
          groupId: log.groupId,
          type: (log.entityType || '').toLowerCase().includes('expense') ? 'expense' : (log.entityType || '').toLowerCase().includes('settlement') ? 'settlement' : 'member',
          actor: log.actorId,
          actorName: log.actorDisplayName,
          message: log.safeSummary,
          date: log.createdAt,
          amount: null
        }))
      ];
    } catch (e) {
      console.warn('Could not load activity logs:', e);
    }
  } catch (err) {
    console.error(`Failed to load details for group ${groupId}:`, err);
  }
}

async function loadSocialData() {
  try {
    const [friends, incomingReqs, outgoingReqs, incomingInvites, outgoingInvites] = await Promise.all([
      socialService.getFriends().catch(() => []),
      socialService.getFriendRequests('incoming').catch(() => []),
      socialService.getFriendRequests('outgoing').catch(() => []),
      socialService.getUserInvitations('incoming').catch(() => []),
      socialService.getUserInvitations('outgoing').catch(() => [])
    ]);

    state.social.friends = (friends || []).map(f => {
      state.directory[f.userId] = {
        id: f.userId,
        name: f.displayName,
        initials: memberInitials(f.displayName),
        email: f.email,
        mobile: f.maskedMobile,
        upi: f.maskedUpi,
        avatarClass: 'avatar-dev'
      };
      state.people[f.userId] = state.directory[f.userId];
      return f.userId;
    });

    state.social.friendRequestsIn = (incomingReqs || []).map(r => {
      const userId = r.senderId;
      state.directory[userId] = {
        id: userId,
        name: r.senderDisplayName,
        initials: memberInitials(r.senderDisplayName),
        avatarClass: 'avatar-dev'
      };
      state.people[userId] = state.directory[userId];
      return { id: r.id, userId, createdAt: formatDate(r.createdAt) };
    });

    state.social.friendRequestsOut = (outgoingReqs || []).map(r => {
      const userId = r.recipientId;
      state.directory[userId] = {
        id: userId,
        name: r.recipientDisplayName,
        initials: memberInitials(r.recipientDisplayName),
        avatarClass: 'avatar-dev'
      };
      state.people[userId] = state.directory[userId];
      return { id: r.id, userId, createdAt: formatDate(r.createdAt) };
    });

    state.social.groupInvitesIn = (incomingInvites || []).map(inv => ({
      id: inv.id,
      groupId: inv.groupId,
      groupName: inv.groupName,
      description: inv.groupDescription,
      emoji: inv.groupEmoji || '👥',
      from: inv.inviterUserId,
      fromName: inv.inviterDisplayName,
      createdAt: formatDate(inv.createdAt)
    }));

    state.social.groupInvitesOut = (outgoingInvites || []).map(inv => ({
      id: inv.id,
      groupId: inv.groupId,
      userId: inv.inviteeUserId,
      createdAt: formatDate(inv.createdAt),
      status: inv.status?.toLowerCase() || 'pending'
    }));
  } catch (err) {
    console.warn('Could not refresh social state:', err);
  }
}

async function loadSettingsData() {
  try {
    const prefs = await settingsService.getPreferences().catch(() => null);
    if (prefs) {
      state.preferences = {
        ...state.preferences,
        theme: prefs.theme || 'light',
        currency: prefs.defaultCurrency || 'INR',
        dateFormat: prefs.dateFormat || 'DD MMM YYYY',
        defaultSplit: prefs.defaultSplit || 'EQUAL',
        defaultCategory: prefs.defaultCategory || 'Food',
        notifications: {
          expenseUpdates: prefs.expenseUpdates ?? true,
          settlementUpdates: prefs.settlementUpdates ?? true,
          friendRequests: prefs.friendRequests ?? true,
          groupInvites: prefs.groupInvites ?? true,
          budgetAlerts: prefs.budgetAlerts ?? true,
          emailDigest: prefs.emailDigest ?? false
        }
      };
    }

    const priv = await settingsService.getPrivacy().catch(() => null);
    if (priv) {
      state.preferences.discoverability = {
        byName: priv.discoverableByName ?? true,
        byMobile: priv.discoverableByMobile ?? true,
        byUpi: priv.discoverableByUpi ?? true,
        showEmailToFriends: priv.showEmailToFriends ?? false
      };
    }

    const qr = await settingsService.getProfileQr().catch(() => null);
    if (qr) {
      state.social.profileQrData = qr;
      state.profile.profileToken = qr.token;
    }
  } catch (err) {
    console.warn('Could not load preferences/privacy:', err);
  }
}

// -----------------------------------------------------------------
// Icon Hydration
// -----------------------------------------------------------------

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
    const mapped = {
      'chevron-down': 'chevron-down',
      chevrons: 'chevrons',
      'chevron-right': 'chevron-right',
      'arrow-left-right': 'exchange',
      'arrow-up-right': 'arrow-up-right',
      'arrow-down-left': 'arrow-down-left',
      'circle-plus': 'circle-plus',
      'circle-check': 'circle-check',
      'more-horizontal': 'more-horizontal',
      'message-circle': 'message-circle',
      'receipt-text': 'receiptText',
      'wallet-cards': 'walletCards',
      'check-circle': 'checkCircle'
    }[name] || name;
    el.innerHTML = iconSvg(mapped);
  });
}

// -----------------------------------------------------------------
// Layout & Rendering
// -----------------------------------------------------------------

function renderSidebar() {
  $('#nav-group-count').textContent = state.groups.length;
  $('#nav-friend-count')?.replaceChildren(document.createTextNode(String(state.social.friends.length)));
  $$('.nav-item').forEach(item =>
    item.classList.toggle('active', item.dataset.page === state.activePage || (['group-detail', 'group-settings'].includes(state.activePage) && item.dataset.page === 'groups'))
  );

  const name = currentUserName();
  const mini = $('.profile-mini');
  const top = $('.top-profile');
  const subText = state.isBackendMode ? 'Connected account' : 'Demo workspace';

  if (mini) {
    const strong = $('strong', mini);
    const small = $('small', mini);
    const av = $('.avatar', mini);
    if (strong) strong.textContent = name;
    if (small) small.textContent = subText;
    if (av) av.textContent = memberInitials(name);
  }
  if (top) {
    const strong = $('strong', top);
    const small = $('small', top);
    const av = $('.avatar', top);
    if (strong) strong.textContent = name;
    if (small) small.textContent = subText;
    if (av) av.textContent = memberInitials(name);
  }

  const sideGroups = $('#sidebar-groups');
  if (sideGroups) {
    sideGroups.innerHTML = state.groups.slice(0, 5).map(group =>
      `<button class="space-item ${group.id === state.selectedGroupId && state.activePage === 'group-detail' ? 'active' : ''}" data-group-open="${group.id}"><span class="space-symbol" style="background:${group.tone === 'peach' ? '#664c42' : group.tone === 'mint' ? '#345b51' : '#514968'}">${group.emoji}</span><span class="space-name">${escapeHtml(group.name)}</span><span class="space-dot"></span></button>`
    ).join('');
  }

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

function balanceClass(value) {
  return value > 0 ? 'money-positive' : value < 0 ? 'money-negative' : 'money-neutral';
}

function groupSelectOptions(selected = state.selectedGroupId) {
  return state.groups.map(g => `<option value="${g.id}" ${g.id === selected ? 'selected' : ''}>${escapeHtml(g.name)}</option>`).join('');
}

function memberSelectOptions(groupId, selected) {
  const group = groupById(groupId);
  if (!group || !group.members || !group.members.length) return '<option value="">No members found</option>';
  return group.members.map(id => {
    const p = person(id);
    const label = isCurrentMemberOrUser(id) ? `${p.name} (you)` : p.name;
    return `<option value="${id}" ${id === selected ? 'selected' : ''}>${escapeHtml(label)}</option>`;
  }).join('');
}

function renderRecentExpenseRows(expenses) {
  if (!expenses.length) return `<tr><td colspan="6">${emptyState('No expenses yet', 'Add the first shared cost and Spliz will take care of the maths.', 'Add an expense', 'open-expense')}</td></tr>`;
  return expenses.map(expense => {
    const p = person(expense.paidBy);
    const group = groupById(expense.groupId);
    const meta = categoryMeta(expense.category);
    return `<tr>
      <td><div class="expense-name-cell"><span class="expense-category-icon" style="background:${meta.bg}">${meta.emoji}</span><span><strong>${escapeHtml(expense.description)}</strong><small>${escapeHtml(group?.name || 'Group')} · ${escapeHtml(expense.category || 'Other')}</small></span></div></td>
      <td><span class="payer-cell">${avatar(p.id, 'avatar-xs')} ${escapeHtml(p.name)}</span></td>
      <td>${formatDate(expense.date)}</td>
      <td>${(expense.participants || []).length} people</td>
      <td><strong style="color:#30494d;font-size:11px">${money(expense.amount)}</strong></td>
      <td><div class="table-actions"><button class="icon-button" title="Edit expense" aria-label="Edit expense" data-action="edit-expense" data-id="${expense.id}"><span class="icon icon-edit"></span></button><button class="icon-button" title="Delete expense" aria-label="Delete expense" data-action="delete-expense" data-id="${expense.id}"><span class="icon icon-trash"></span></button></div></td>
    </tr>`;
  }).join('');
}

function renderExpenseTable(expenses) {
  return `<div class="expense-table-wrap"><table class="table"><thead><tr><th>Expense</th><th>Paid by</th><th>Date</th><th>Split with</th><th>Amount</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${renderRecentExpenseRows(expenses)}</tbody></table></div>`;
}

function srOnlyStyle() {
  return '<style>.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}</style>';
}

// -----------------------------------------------------------------
// Page Renderers
// -----------------------------------------------------------------

function renderOverview() {
  const net = overallPersonalBalance();
  const owed = net > 0 ? net : 0;
  const owe = net < 0 ? -net : 0;
  const allRecent = [...state.expenses].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 5);
  const suggestions = state.groups.flatMap(g => settlementSuggestions(g.id).map(t => ({ ...t, groupId: g.id }))).slice(0, 4);

  const topStats = [
    { label: 'Total group spend', value: moneyShort(totalSpend()), sub: `${state.expenses.length} recorded expenses`, icon: 'wallet', tone: 'green', foot: 'Across all spaces' },
    { label: 'You are owed', value: moneyShort(owed), sub: owed ? 'Waiting to come back to you' : 'Nothing outstanding', icon: 'arrow-down-left', tone: 'blue', foot: 'Your net position', moneyClass: 'money-positive' },
    { label: 'You owe', value: moneyShort(owe), sub: owe ? 'Ready when you are' : 'No pending amount', icon: 'arrow-up-right', tone: 'amber', foot: 'Your net position', moneyClass: 'money-negative' },
    { label: 'Active groups', value: state.groups.length, sub: `${state.groups.reduce((sum, g) => sum + (g.members?.length || 0), 0)} memberships`, icon: 'users', tone: 'purple', foot: 'All your circles' }
  ];

  const seven = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const iso = d.toISOString().slice(0, 10);
    return {
      iso,
      label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      total: state.expenses.filter(e => (e.date || '').slice(0, 10) === iso).reduce((s, e) => s + e.amount, 0)
    };
  });
  const max = Math.max(1, ...seven.map(d => d.total));
  const chartBars = seven.map((d, i) => {
    const x = 35 + i * 48;
    const h = Math.max(3, (d.total / max) * 126);
    const y = 151 - h;
    return `<rect x="${x}" y="${y}" width="22" height="${h}" rx="5" fill="${i === 6 ? '#1d9b72' : '#d7ece0'}"/><text x="${x + 11}" y="174" text-anchor="middle" fill="#9aa8a2" font-size="9">${d.label}</text>`;
  }).join('');

  const groupCards = state.groups.slice(0, 4).map(group => {
    const balance = netBalance(state.profile?.id || 'sab', group.id);
    return `<button class="group-mini-card" data-group-open="${group.id}"><div class="group-mini-head"><span class="group-emoji" style="background:${group.tone === 'peach' ? '#fff0e4' : group.tone === 'mint' ? '#e5f4eb' : '#f0eaff'}">${group.emoji}</span><div style="min-width:0"><div class="group-mini-name">${escapeHtml(group.name)}</div><div class="group-mini-members">${(group.members || []).length} members · ${groupExpenses(group.id).length} expenses</div></div></div><div class="group-mini-bottom"><div><small>Group spend</small><strong>${moneyShort(totalGroupSpend(group.id))}</strong></div><div style="text-align:right"><small>Your balance</small><strong class="${balanceClass(balance)}">${balance > 0 ? '+' : balance < 0 ? '−' : ''}${moneyShort(Math.abs(balance))}</strong></div></div></button>`;
  }).join('');

  const settlementRows = suggestions.length
    ? suggestions.map(t => `<div class="settlement-row"><div class="settlement-avatars">${avatar(t.from, 'avatar-sm')}${avatar(t.to, 'avatar-sm')}</div><div class="settlement-person-copy"><strong>${escapeHtml(person(t.from).name)} <span style="font-weight:400;color:#9ba7a4">to</span> ${escapeHtml(person(t.to).name)}</strong><small>${escapeHtml(groupById(t.groupId)?.name || '')}</small></div><div class="settlement-amount">${money(t.amount)}</div></div>`).join('')
    : `<div class="empty-state" style="padding:20px 10px"><h3>Nothing to settle</h3><p>Everyone's balance is currently clear.</p></div>`;

  return `${pageHeader('YOUR MONEY, AT A GLANCE', `Welcome, ${escapeHtml(currentUserName())} <span style="color:#1d9b72">✳</span>`, 'A tidy view of the shared costs, the little balances, and what still needs settling.', `${btn('Add expense', 'open-expense', 'primary', 'plus')} ${btn('Create group', 'open-create-group', 'outline', 'users')}`)}
    <section class="welcome-band"><div class="welcome-copy"><h2>Shared plans. <span>Clear numbers.</span></h2><p>Your groups are in one place, backed by the Spliz PostgreSQL database.<br>Pick up right where your people left off.</p></div><div class="welcome-meta"><span class="date-icon"><span class="icon icon-calendar"></span></span><span><strong>${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</strong><span>Here's your latest snapshot</span></span></div></section>
    <section class="stats-grid">${topStats.map(stat => `<article class="card stat-card"><div class="stat-top"><span class="stat-label">${stat.label}</span><span class="stat-icon ${stat.tone}"><span class="icon icon-${stat.icon}"></span></span></div><div class="stat-value ${stat.moneyClass || ''}">${stat.value}</div><div class="stat-foot"><span>${stat.sub}</span></div></article>`).join('')}</section>
    <div class="overview-main-grid section-gap">
      <section class="card"><div class="card-header"><div><h2 class="card-title">Spending pulse</h2><p class="card-description">Group expenses over the last seven days</p></div><div class="chart-legend"><span><i class="legend-swatch" style="background:#d7ece0"></i> Earlier</span><span><i class="legend-swatch" style="background:#1d9b72"></i> Today</span></div></div><div class="card-body"><svg class="spend-chart" viewBox="0 0 390 190" role="img" aria-label="Bar chart of expenses by day"><line x1="20" y1="25" x2="365" y2="25" stroke="#edf2ef" stroke-dasharray="3 4"/><line x1="20" y1="67" x2="365" y2="67" stroke="#edf2ef" stroke-dasharray="3 4"/><line x1="20" y1="109" x2="365" y2="109" stroke="#edf2ef" stroke-dasharray="3 4"/><line x1="20" y1="151" x2="365" y2="151" stroke="#edf2ef"/>${chartBars}</svg><div class="chart-caption-row"><span>Daily shared spend</span><span><strong style="color:#3d5b50">${moneyShort(seven.reduce((s, d) => s + d.total, 0))}</strong> this week</span></div></div></section>
      <section class="card"><div class="card-header"><div><h2 class="card-title">Settle-up snapshot</h2><p class="card-description">Calculated by the backend balance engine</p></div><button class="icon-button" data-page="settlements" aria-label="View settlement suggestions"><span class="icon icon-arrow-up-right"></span></button></div><div class="card-body"><div class="settlement-summary"><div class="settle-total-row"><span class="settle-total-label">Suggested to settle</span><span class="settle-total-amount">${moneyShort(suggestions.reduce((sum, t) => sum + t.amount, 0))}</span></div><div class="settlement-list">${settlementRows}</div><button class="button button-outline" style="width:100%;margin-top:9px" data-page="settlements">Review all balances <span class="icon icon-arrow"></span></button></div></div></section>
    </div>
    <div class="dashboard-bottom-grid section-gap"><section class="card"><div class="card-header"><div><h2 class="card-title">Your spaces</h2><p class="card-description">The groups that keep the plans moving</p></div><button class="text-link" data-page="groups">See all groups <span>↗</span></button></div><div class="card-body"><div class="group-mini-grid">${groupCards || '<p class="muted" style="padding:15px">No groups yet. Click Create Group to get started.</p>'}</div></div></section><section class="card"><div class="card-header"><div><h2 class="card-title">Recent expenses</h2><p class="card-description">The latest things your group has paid for</p></div><button class="text-link" data-page="expenses">All expenses <span>↗</span></button></div>${renderExpenseTable(allRecent)}</section></div>`;
}

function renderGroups() {
  const cards = state.groups.map(group => {
    const spend = totalGroupSpend(group.id);
    const budgetPct = group.budget ? Math.round((spend / group.budget) * 100) : 0;
    const balance = netBalance(state.profile?.id || 'sab', group.id);
    return `<article class="card group-card" data-group-open="${group.id}" role="button" tabindex="0" aria-label="Open ${escapeHtml(group.name)}"><div class="group-card-top"><div class="group-card-title-wrap"><span class="group-emoji" style="background:${group.tone === 'peach' ? '#fff0e4' : group.tone === 'mint' ? '#e5f4eb' : '#f0eaff'}">${group.emoji}</span><div><h3>${escapeHtml(group.name)}</h3><div class="group-card-subtitle">Created ${formatDate(group.createdAt || todayISO())}</div></div></div><span class="icon icon-more-horizontal" style="color:#a0aca8"></span></div><p class="group-card-desc">${escapeHtml(group.description || 'A shared space for the expenses that belong together.')}</p><div class="group-card-metrics"><div><small>Total recorded spend</small><strong>${moneyShort(spend)}</strong></div><div><small>Budget used</small><strong>${group.budget ? `${budgetPct}%` : '—'}</strong></div></div>${group.budget ? `<div class="budget-meter ${budgetPct >= 100 ? 'over' : budgetPct >= 80 ? 'warning' : ''}" style="height:4px;margin-top:10px"><span style="width:${Math.min(100, budgetPct)}%"></span></div>` : ''}<div class="group-card-members"><div>${avatarStack(group.members, 4)}<span style="font-size:10px;color:#95a39d;margin-left:7px">${(group.members || []).length} people</span></div><span class="group-open-label">Open group <span class="icon icon-arrow-up-right"></span></span></div><div style="margin-top:12px;display:flex;align-items:center;justify-content:space-between"><span style="font-size:10px;color:#9aa6a2">Your balance</span><strong class="${balanceClass(balance)}" style="font-size:11px">${balance > 0 ? '+' : balance < 0 ? '−' : ''}${moneyShort(Math.abs(balance))}</strong></div></article>`;
  }).join('');
  return `${pageHeader('ALL TOGETHER NOW', 'Your groups', 'A place for every trip, flat, project, and spontaneous plan.', `${btn('New group', 'open-create-group', 'primary', 'plus')}`)}<div class="group-grid">${cards}<button class="create-group-card" data-action="open-create-group"><span class="create-plus">+</span><strong>Create a new group</strong><p>Start a shared space for your next plan.</p></button></div>`;
}

function renderGroupDetail() {
  const group = groupById(state.selectedGroupId);
  if (!group) return renderGroups();
  const spend = totalGroupSpend(group.id);
  const balance = netBalance(state.profile?.id || 'sab', group.id);
  const members = groupBalances(group.id).sort((a, b) => b.balance - a.balance);
  const expenses = getRecentExpenses(20, group.id);
  const canManageGroup = !state.isBackendMode || isCurrentMemberOrUser(group.ownerId);

  const groupActions = `${btn('Group settings', 'open-group-settings', 'outline', 'settings')} ${canManageGroup ? btn('Add member', 'open-add-member', 'outline', 'users') : ''} ${btn('Add expense', 'open-expense', 'primary', 'plus')}`;

  return `${pageHeader('YOUR SPACE', escapeHtml(group.name), escapeHtml(group.description || 'Keep the expenses and balances for this group in one place.'), groupActions)}
    <section class="card group-detail-hero"><div class="group-detail-title"><span class="group-emoji" style="background:${group.tone === 'peach' ? '#fff0e4' : group.tone === 'mint' ? '#e5f4eb' : '#f0eaff'}">${group.emoji}</span><div><h2>${escapeHtml(group.name)}</h2><p>${(group.members || []).length} members <span style="padding:0 4px;color:#c0cbc5">·</span> Started ${formatDate(group.createdAt || todayISO())}</p></div></div><div class="detail-stat-line"><div><small>Group spend</small><strong>${money(spend)}</strong></div><div><small>Budget</small><strong>${group.budget ? money(group.budget) : 'Not set'}</strong></div><div><small>Your position</small><strong class="${balanceClass(balance)}">${balance > 0 ? '+' : balance < 0 ? '−' : ''}${money(Math.abs(balance))}</strong></div></div></section>
    <div class="detail-content-grid section-gap"><section class="card"><div class="card-header"><div><h2 class="card-title">Expenses in this group</h2><p class="card-description">Most recent activity first</p></div><button class="text-link" data-page="expenses">View all <span>↗</span></button></div>${renderExpenseTable(expenses)}</section><section class="card"><div class="card-header"><div><h2 class="card-title">Member balances</h2><p class="card-description">Authoritative balances from backend ledger</p></div><button class="text-link" data-page="settlements">Settle up <span>↗</span></button></div><div class="card-body">${members.map(m => `<div class="member-row">${avatar(m.memberId)}<div class="member-copy"><strong>${escapeHtml(m.name)} ${isCurrentMemberOrUser(m.memberId) ? '<span style="color:#99a8a3;font-weight:500">(you)</span>' : ''}</strong><small>Paid ${money(m.paid)} · Share ${money(m.share)}</small></div><div class="member-balance"><strong class="${balanceClass(m.balance)}">${m.balance > 0 ? '+' : m.balance < 0 ? '−' : ''}${money(Math.abs(m.balance))}</strong><small>${m.balance > 0 ? 'to receive' : m.balance < 0 ? 'to pay' : 'settled'}</small></div></div>`).join('')}</div><div class="divider"></div><div class="card-body" style="padding-top:13px"><button class="button button-outline" style="width:100%" data-action="open-add-member"><span class="icon icon-plus"></span>Add someone to this group</button></div></section></div>`;
}

function renderExpenses() {
  let expenses = [...state.expenses].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const query = state.searchQuery.trim().toLowerCase();
  if (query) {
    expenses = expenses.filter(e => `${e.description} ${e.category} ${person(e.paidBy).name} ${groupById(e.groupId)?.name}`.toLowerCase().includes(query));
  }
  return `${pageHeader('THE LEDGER', 'Expenses', 'Every shared cost, with the person who paid and the people included.', `${btn('Add expense', 'open-expense', 'primary', 'plus')}`)}
    <section class="stats-grid" style="margin-bottom:18px"><article class="card stat-card"><div class="stat-top"><span class="stat-label">Recorded expenses</span><span class="stat-icon green"><span class="icon icon-receipt"></span></span></div><div class="stat-value">${state.expenses.length}</div><div class="stat-foot">Across ${state.groups.length} groups</div></article><article class="card stat-card"><div class="stat-top"><span class="stat-label">Total amount</span><span class="stat-icon blue"><span class="icon icon-wallet"></span></span></div><div class="stat-value">${moneyShort(totalSpend())}</div><div class="stat-foot">Stored in integer paise</div></article><article class="card stat-card"><div class="stat-top"><span class="stat-label">Your payments</span><span class="stat-icon amber"><span class="icon icon-arrow-up-right"></span></span></div><div class="stat-value">${moneyShort(state.expenses.filter(e => isCurrentMemberOrUser(e.paidBy)).reduce((s, e) => s + e.amount, 0))}</div><div class="stat-foot">Expenses you paid for</div></article><article class="card stat-card"><div class="stat-top"><span class="stat-label">Categories</span><span class="stat-icon purple"><span class="icon icon-layers"></span></span></div><div class="stat-value">${new Set(state.expenses.map(e => e.category)).size}</div><div class="stat-foot">Types of shared costs</div></article></section>
    <section class="card"><div class="card-header"><div><h2 class="card-title">All expenses</h2><p class="card-description">${query ? `Search results for “${escapeHtml(state.searchQuery)}”` : 'Search, review, edit, or remove a recorded expense.'}</p></div><div class="heading-actions"><select class="inline-select" id="expense-group-filter" aria-label="Filter by group"><option value="all">All groups</option>${groupSelectOptions('')}</select><button class="button button-outline button-small" data-action="export-csv"><span class="icon icon-download"></span>Export CSV</button></div></div><div id="expense-table-holder">${renderExpenseTable(filterExpenseGroup(expenses, $('#expense-group-filter')?.value || 'all'))}</div></section>`;
}

function filterExpenseGroup(expenses, groupId) {
  return groupId === 'all' || !groupId ? expenses : expenses.filter(e => e.groupId === groupId);
}

function ensureSimulatorSelection() {
  let e = expenseById(state.simExpenseId);
  if (!e || e.groupId !== state.selectedGroupId) {
    e = groupExpenses(state.selectedGroupId)[0] || null;
    state.simExpenseId = e?.id || null;
    state.simParticipants = null;
    state.simValues = {};
  }
  if (e && !state.simParticipants) state.simParticipants = [...(e.participants || [])];
  return e;
}

function currentSimMethod() {
  return state.simMethod || 'EQUAL';
}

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
  const hint = config.method === 'EXACT' ? 'Enter each person’s share in rupees. The sum must match the expense exactly.' : 'Percentages must add up to exactly 100%. Rounding differences are allocated in paise.';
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
  const bannerTitle = valid ? 'Here’s the proposed version.' : 'One quick fix first.';
  const intro = valid ? 'A local preview only. Nothing changes on the backend until you confirm the new split.' : 'The numbers need to add up before this version can be applied.';
  return `<div class="sim-result-banner"><p class="page-eyebrow">LOCAL PREVIEW ONLY</p><h3>${bannerTitle}</h3><p>${intro}</p></div><div class="sim-result-body"><div class="sim-compare-head"><span>Member</span><span style="text-align:right">Current</span><span style="text-align:right">Proposed</span></div>${rows || `<div class="empty-state"><p>Select at least one participant to compare shares.</p></div>`}<div class="sim-total-row"><span>Share total</span><strong>${valid ? money(proposedTotal) : money(currentTotal)}</strong></div><div class="sim-validation ${valid && proposedTotal === expense.amount ? 'valid' : 'invalid'}">${valid && proposedTotal === expense.amount ? `<span class="icon icon-check-circle"></span> This split adds up to ${money(expense.amount)} exactly.` : escapeHtml(calc.error || 'The proposed shares must equal the expense total.')}</div><div class="sim-footnote">Note: Fairness simulator is a client-side preview tool. Confirming will save the updated split to the backend ledger.</div><div class="sim-actions"><button class="button button-outline" data-action="reset-simulator">Discard preview</button><button class="button button-primary" data-action="apply-simulator" ${valid && proposedTotal === expense.amount ? '' : 'disabled'}>Confirm new split <span class="icon icon-arrow"></span></button></div></div>`;
}

function renderSimulator() {
  const expense = ensureSimulatorSelection();
  const config = getSimulatorConfig(expense);
  const group = groupById(state.selectedGroupId);
  const expenseOptions = groupExpenses(state.selectedGroupId).sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(e => `<option value="${e.id}" ${e.id === expense?.id ? 'selected' : ''}>${escapeHtml(e.description)} · ${money(e.amount)}</option>`).join('');
  return `${pageHeader('TRY BEFORE YOU CHANGE IT', 'Fairness simulator', 'Compare a different participant list or split rule before updating the saved expense.', `<label style="display:flex;align-items:center;gap:8px;color:#85948f;font-size:10px;font-weight:700">GROUP <select class="inline-select" id="sim-group-select">${groupSelectOptions(state.selectedGroupId)}</select></label>`)}
    <div class="simulator-layout"><section class="card"><div class="card-header"><div><div class="sim-step-label"><span class="step-number">01</span> Choose the expense</div><p class="card-description">Start with an existing expense from ${escapeHtml(group?.name || 'this group')}.</p></div></div><div class="card-body"><select class="field" id="sim-expense-select" aria-label="Choose an expense" ${expenseOptions ? '' : 'disabled'}>${expenseOptions || '<option value="">No expenses yet</option>'}</select>${expense ? `<div class="sim-expense-card"><div class="sim-expense-main"><span class="expense-category-icon" style="background:${categoryMeta(expense.category).bg}">${categoryMeta(expense.category).emoji}</span><div><strong>${escapeHtml(expense.description)}</strong><small>Paid by ${escapeHtml(person(expense.paidBy).name)} · ${formatDate(expense.date)}</small></div><div class="sim-expense-amount">${money(expense.amount)}</div></div></div>` : ''}<div class="sim-field-row"><div class="sim-step-label"><span class="step-number">02</span> Who should share it?</div><p class="card-description" style="margin:7px 0 11px">Uncheck anyone who did not take part.</p><div class="participant-grid">${(group?.members || []).map(id => `<div class="participant-option"><input type="checkbox" id="sim-part-${id}" data-sim-participant="${id}" ${config.ids.includes(id) ? 'checked' : ''} /><label for="sim-part-${id}">${avatar(id, 'avatar-sm')}<span><strong>${escapeHtml(person(id).name)}</strong><small>${(expense?.participants || []).includes(id) ? 'Included today' : 'Not in current split'}</small></span><span class="participant-check">${config.ids.includes(id) ? '✓' : ''}</span></label></div>`).join('')}</div></div><div class="sim-field-row"><div class="sim-step-label"><span class="step-number">03</span> Choose a rule</div><p class="card-description" style="margin:7px 0 10px">Use an even split, assign exact shares, or divide by percentage.</p><div class="form-grid"><div class="form-field full"><label class="form-label" for="sim-method">Split method</label><select id="sim-method" class="field"><option value="EQUAL" ${config.method === 'EQUAL' ? 'selected' : ''}>Equal split</option><option value="EXACT" ${config.method === 'EXACT' ? 'selected' : ''}>Exact amounts</option><option value="PERCENTAGE" ${config.method === 'PERCENTAGE' ? 'selected' : ''}>Percentage split</option></select></div></div><div id="sim-custom-fields">${simulatorCustomFields(expense, config)}</div></div></div></section><section class="card sim-result-panel" id="sim-result-panel">${renderSimulatorResults(expense, config)}</section></div>`;
}

function renderSettlements() {
  const group = groupById(state.selectedGroupId) || state.groups[0];
  if (!group) return `${pageHeader('BALANCES, WITHOUT THE GUESSWORK', 'Settle up', 'Suggestions bring the remaining balances together.')}<div class="card">${emptyState('Create a group first', 'Add a group before tracking balances and settlements.', 'Create a group', 'open-create-group')}</div>`;
  const balances = groupBalances(group.id);
  const suggestions = settlementSuggestions(group.id);
  const totalToSettle = suggestions.reduce((s, t) => s + t.amount, 0);
  const netTotal = balances.reduce((s, b) => s + b.balance, 0);
  const recorded = groupSettlements(group.id);

  return `${pageHeader('BALANCES, WITHOUT THE GUESSWORK', 'Settle up', 'Calculated settlement transfers for this group. Suggestions are not payments until explicitly recorded.', `<label style="display:flex;align-items:center;gap:8px;color:#85948f;font-size:10px;font-weight:700">GROUP <select class="inline-select" id="settlement-group-select">${groupSelectOptions(group.id)}</select></label> ${btn('Record a payment', 'open-settlement', 'primary', 'plus')}`)}
    <section class="settle-hero"><div><p class="page-eyebrow">${escapeHtml(group.name)}</p><h2>Let’s clear the little tabs.</h2><p>${suggestions.length ? `${suggestions.length} suggested transfer${suggestions.length === 1 ? '' : 's'} can bring this group's balances back to zero.` : 'Everyone is settled based on the expenses and payments recorded so far.'}</p></div><div class="settle-hero-metrics"><div><small>Suggested transfers</small><strong>${moneyShort(totalToSettle)}</strong></div><div><small>Recorded payments</small><strong>${recorded.length}</strong></div><div><small>Balance check</small><strong style="color:${netTotal === 0 ? '#d9f277' : '#ffb4a9'}">${netTotal === 0 ? '✓ Zero' : 'Review'}</strong></div></div></section>
    <div class="settle-layout"><section class="card"><div class="card-header"><div><h2 class="card-title">Where everyone stands</h2><p class="card-description">Positive means they are owed. Negative means they owe.</p></div><span class="pill pill-gray">${balances.length} members</span></div><div class="card-body">${balances.sort((a, b) => b.balance - a.balance).map(b => `<div class="balance-member-row"><div class="balance-member">${avatar(b.memberId)}<span><strong>${escapeHtml(b.name)} ${isCurrentMemberOrUser(b.memberId) ? '(you)' : ''}</strong><small>Paid ${money(b.paid)} · share ${money(b.share)}</small></span></div><div class="balance-detail">${b.balance > 0 ? 'To receive' : b.balance < 0 ? 'To pay' : 'No balance'}</div><div class="balance-amount"><strong class="${balanceClass(b.balance)}">${b.balance > 0 ? '+' : b.balance < 0 ? '−' : ''}${money(Math.abs(b.balance))}</strong></div></div>`).join('')}</div></section>
      <section class="card"><div class="card-header"><div><h2 class="card-title">Suggested transfers</h2><p class="card-description">Optimized transfers to resolve all outstanding group balances.</p></div><span class="pill pill-green">${suggestions.length} transfer${suggestions.length === 1 ? '' : 's'}</span></div><div class="card-body">${suggestions.length ? suggestions.map(t => `<div class="transfer-card"><div class="transfer-card-head"><span class="pill pill-amber">Suggested</span><strong>${money(t.amount)}</strong></div><div class="transfer-flow"><div class="transfer-person">${avatar(t.from, 'avatar-sm')}<span>${escapeHtml(person(t.from).name)}</span></div><span class="transfer-arrow icon icon-arrow"></span><div class="transfer-person" style="justify-content:flex-end">${avatar(t.to, 'avatar-sm')}<span>${escapeHtml(person(t.to).name)}</span></div></div><div class="transfer-note">${escapeHtml(person(t.from).name)} can pay ${escapeHtml(person(t.to).name)} ${money(t.amount)} to reduce the outstanding balance.</div><button class="button button-outline button-small" style="width:100%;margin-top:11px" data-action="record-suggested" data-from="${t.from}" data-to="${t.to}" data-amount="${t.amount}">Record payment made</button></div>`).join('') : `<div class="empty-state"><div class="empty-state-icon"><span class="icon icon-check-circle"></span></div><h3>Everyone is square.</h3><p>There are no suggested transfers for this group right now.</p></div>`}<div class="settings-note" style="margin-top:13px;margin-bottom:0"><strong>Important distinction:</strong> suggestions are not completed payments. Only click “Record payment made” once money has actually transferred.</div></div></section></div>
    <section class="card section-gap"><div class="card-header"><div><h2 class="card-title">Recorded payments</h2><p class="card-description">Payments acknowledged in the PostgreSQL backend.</p></div><span class="pill pill-gray">${recorded.length} records</span></div><div class="card-body">${recorded.length ? recorded.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(s => `<div class="settlement-row"><div class="settlement-avatars">${avatar(s.from, 'avatar-sm')}${avatar(s.to, 'avatar-sm')}</div><div class="settlement-person-copy"><strong>${escapeHtml(person(s.from).name)} <span style="color:#9aa7a4;font-weight:400">paid</span> ${escapeHtml(person(s.to).name)}</strong><small>${formatDate(s.date)}${s.note ? ` · ${escapeHtml(s.note)}` : ''}</small></div><span class="pill pill-green">Recorded</span><div class="settlement-amount">${money(s.amount)}</div></div>`).join('') : `<p class="muted" style="font-size:11px">No recorded payments in this group yet.</p>`}</div></section>`;
}

function renderActivity() {
  const filter = state.activityFilter || 'all';
  const activities = [...state.activities].filter(a => filter === 'all' || a.type === filter).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const grouped = [];
  activities.forEach(a => {
    const day = formatDate(a.date ? a.date.slice(0, 10) : todayISO());
    let g = grouped[grouped.length - 1];
    if (!g || g.day !== day) grouped.push(g = { day, items: [] });
    g.items.push(a);
  });
  const items = grouped.length ? grouped.map(g => `<div class="timeline-day">${g.day}</div>${g.items.map(a => {
    const group = groupById(a.groupId);
    const p = person(a.actor);
    const icon = a.type === 'settlement' ? 'exchange' : a.type === 'member' ? 'users' : 'receipt';
    const bg = a.type === 'settlement' ? '#e2f5e9' : a.type === 'member' ? '#edf3ff' : '#fff1e4';
    const color = a.type === 'settlement' ? '#20875d' : a.type === 'member' ? '#5276b9' : '#c17e3e';
    const time = a.date ? new Date(a.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
    return `<div class="timeline-event"><span class="timeline-icon" style="background:${bg};color:${color}"><span class="icon icon-${icon}"></span></span><div class="timeline-content"><p><strong>${escapeHtml(a.actorName || p.name)}</strong> ${escapeHtml(a.message || 'performed an action')}${group ? ` in <strong>${escapeHtml(group.name)}</strong>` : ''}.</p><small>${time}</small></div></div>`;
  }).join('')}`).join('') : emptyState('No activity matches this filter', 'Try another filter, or add an expense to see activity logs.', 'Add expense', 'open-expense');
  return `${pageHeader('THE PAPER TRAIL', 'Activity', 'Authoritative activity logs recorded by the Spring Boot backend.', `${btn('Add expense', 'open-expense', 'primary', 'plus')}`)}<section class="card"><div class="card-header"><div><h2 class="card-title">Recent activity</h2><p class="card-description">Events are written to PostgreSQL transactions upon successful operations.</p></div><span class="pill pill-gray">${state.activities.length} events</span></div><div class="card-body"><div class="activity-filter-row"><div class="filter-pills"><button class="filter-pill ${filter === 'all' ? 'active' : ''}" data-activity-filter="all">Everything</button><button class="filter-pill ${filter === 'expense' ? 'active' : ''}" data-activity-filter="expense">Expenses</button><button class="filter-pill ${filter === 'settlement' ? 'active' : ''}" data-activity-filter="settlement">Settlements</button><button class="filter-pill ${filter === 'member' ? 'active' : ''}" data-activity-filter="member">Members</button></div><span style="font-size:10px;color:#9ba7a3">Newest first</span></div><div class="timeline">${items}</div></div></section>`;
}

function renderBudget() {
  const group = groupById(state.selectedGroupId) || state.groups[0];
  const groupId = group?.id;
  const spend = groupId ? totalGroupSpend(groupId) : 0;
  const budget = group?.budget || 0;
  const pct = budget ? Math.round((spend / budget) * 100) : 0;
  const byCategory = {};
  groupExpenses(groupId).forEach(e => {
    byCategory[e.category || 'Other'] = (byCategory[e.category || 'Other'] || 0) + e.amount;
  });
  const categories = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const maxCat = Math.max(1, ...categories.map(c => c[1]));
  const groupOptions = groupSelectOptions(groupId);

  return `${pageHeader('SPEND WITH A LITTLE MORE CLARITY', 'Budget & insights', 'Group spending targets tracked in backend integer paise.', `<label style="display:flex;align-items:center;gap:8px;color:#85948f;font-size:10px;font-weight:700">GROUP <select class="inline-select" id="budget-group-select">${groupOptions}</select></label> ${btn('Set budget', 'open-budget', 'primary', 'target')}`)}
    <div class="budget-layout"><section class="card budget-main-card"><div class="budget-head"><div><p class="page-eyebrow">${escapeHtml(group?.name || 'Your group')}</p><h2 class="card-title" style="font-size:16px">Budget check-in</h2><p class="card-description">${group?.budget ? 'Recorded group expenses compared with your target.' : 'Set a target to track spending.'}</p></div><span class="stat-icon green"><span class="icon icon-target"></span></span></div>${group?.budget ? `<div class="budget-amount">${money(spend)} <small>of ${money(budget)}</small></div><div class="budget-meter ${pct >= 100 ? 'over' : pct >= 80 ? 'warning' : ''}"><span style="width:${Math.min(100, pct)}%"></span></div><div class="budget-meter-labels"><span>${pct}% used</span><span>${money(Math.max(0, budget - spend))} remaining</span></div><div class="settings-note" style="margin-top:18px;margin-bottom:0">${pct >= 100 ? '<strong>Budget reached:</strong> spending is at or above the group target.' : pct >= 80 ? '<strong>Getting close:</strong> the group has crossed 80% of its budget.' : `<strong>Room left:</strong> this group has used ${pct}% of its target so far.`}</div>` : `<div class="empty-state"><div class="empty-state-icon"><span class="icon icon-target"></span></div><h3>No budget set for this group</h3><p>Choose a target amount to start tracking the group’s recorded spending.</p>${btn('Set a budget', 'open-budget', 'primary', 'plus')}</div>`}</section>
    <section class="card"><div class="card-header"><div><h2 class="card-title">Spend by category</h2><p class="card-description">Based on expenses recorded in this group.</p></div><span class="pill pill-gray">${categories.length} categories</span></div><div class="card-body">${categories.length ? categories.map(([name, amount]) => { const meta = categoryMeta(name); return `<div class="budget-category-row"><span class="budget-category-icon" style="background:${meta.bg}">${meta.emoji}</span><div class="budget-category-copy"><strong>${escapeHtml(name)}</strong><small>${Math.round((amount / Math.max(1, spend)) * 100)}% of total</small><div class="budget-category-bar"><span style="width:${Math.max(2, (amount / maxCat) * 100)}%"></span></div></div><div class="budget-category-value">${money(amount)}</div></div>`; }).join('') : `<p class="muted" style="font-size:11px">Once expenses are recorded, the category breakdown will appear here.</p>`}</div></section></div>
    <div class="insight-grid section-gap"><article class="card insight-card"><div class="insight-label">Average expense</div><div class="insight-value">${groupExpenses(groupId).length ? money(Math.round(spend / groupExpenses(groupId).length)) : '₹0.00'}</div><div class="insight-meta">Per recorded expense</div></article><article class="card insight-card"><div class="insight-label">Largest expense</div><div class="insight-value">${groupExpenses(groupId).length ? money(Math.max(...groupExpenses(groupId).map(e => e.amount))) : '₹0.00'}</div><div class="insight-meta">Highest single entry</div></article><article class="card insight-card"><div class="insight-label">People in the group</div><div class="insight-value">${(group?.members || []).length}</div><div class="insight-meta">Selected group members</div></article></div>`;
}

function renderPersonCard(id, context = 'search') {
  const p = profileFor(id);
  const status = relationship(id);
  const initials = p.initials || memberInitials(p.name);
  let actions = '';
  if (context === 'friends') {
    actions = `<button class="button button-quiet button-small" data-action="remove-friend" data-user-id="${id}">Remove</button>`;
  } else if (status === 'friend') {
    actions = `<span class="social-status good"><span>✓</span> Friends</span><button class="button button-outline button-small" data-action="invite-user-to-group" data-user-id="${id}">Add to group</button>`;
  } else if (status === 'incoming') {
    actions = `<button class="button button-primary button-small" data-action="accept-friend-request" data-user-id="${id}">Accept</button><button class="button button-quiet button-small" data-action="decline-friend-request" data-user-id="${id}">Decline</button>`;
  } else if (status === 'outgoing') {
    actions = `<span class="social-status pending">Request sent</span><button class="button button-quiet button-small" data-action="cancel-friend-request" data-user-id="${id}">Cancel</button>`;
  } else {
    actions = `<button class="button button-primary button-small" data-action="send-friend-request" data-user-id="${id}"><span>+</span> Add friend</button><button class="button button-outline button-small" data-action="invite-user-to-group" data-user-id="${id}">Invite to group</button>`;
  }
  const maskedMobile = p.mobile || 'Not shared';
  const contact = p.email || 'Email hidden';
  return `<article class="social-person-card"><span class="avatar ${p.avatarClass || 'avatar-dev'} social-avatar">${escapeHtml(initials)}</span><div class="social-person-copy"><strong>${escapeHtml(p.name)}</strong><small>${status === 'friend' ? 'Connected on Spliz' : 'Spliz member'} · ${escapeHtml(contact)}</small><div class="social-contact-hint">${status === 'friend' ? 'Friend' : `Mobile ${escapeHtml(maskedMobile)}`}</div></div><div class="social-person-actions">${actions}</div></article>`;
}

function renderFriendRequestCard(request, kind = 'incoming') {
  const id = request.userId;
  const p = profileFor(id);
  const buttons = kind === 'incoming'
    ? `<button class="button button-primary button-small" data-action="accept-friend-request" data-request-id="${request.id}" data-user-id="${id}">Accept</button><button class="button button-outline button-small" data-action="decline-friend-request" data-request-id="${request.id}" data-user-id="${id}">Decline</button>`
    : `<span class="social-status pending">Waiting for acceptance</span><button class="button button-quiet button-small" data-action="cancel-friend-request" data-request-id="${request.id}" data-user-id="${id}">Cancel request</button>`;
  return `<article class="social-request-card"><span class="avatar ${p.avatarClass || 'avatar-dev'} social-avatar">${escapeHtml(p.initials || memberInitials(p.name))}</span><div class="social-person-copy"><strong>${escapeHtml(p.name)}</strong><small>${kind === 'incoming' ? 'Wants to connect with you' : 'Friend request sent'} · ${escapeHtml(request.createdAt || 'Recently')}</small></div><div class="social-person-actions">${buttons}</div></article>`;
}

function renderFriends() {
  const tab = state.social.activeTab || 'friends';
  const tabs = [
    ['friends', 'My friends', state.social.friends.length],
    ['requests', 'Requests', state.social.friendRequestsIn.length + state.social.groupInvitesIn.length],
    ['find', 'Find people', null],
    ['qr', 'My QR', null]
  ];
  let content = '';
  if (tab === 'friends') {
    const friendCards = state.social.friends.map(id => renderPersonCard(id, 'friends')).join('');
    content = `<div class="social-layout"><section class="card"><div class="card-header"><div><h2 class="card-title">Your friends</h2><p class="card-description">Only accepted connections appear here.</p></div><span class="pill pill-gray">${state.social.friends.length} friends</span></div><div class="social-card-list">${friendCards || `<div class="empty-state"><h3>Your circle starts here</h3><p>Search for someone by name, mobile number or UPI ID and send a request.</p><button class="button button-primary" data-action="friend-tab" data-tab="find">Find people</button></div>`}</div></section><aside class="card profile-qr-mini"><div class="card-header"><div><h2 class="card-title">Your Spliz profile</h2><p class="card-description">A secure way to connect in person.</p></div><span class="pill pill-green">Backend QR</span></div><div class="mini-qr-frame"><img src="./assets/qr/qr-sab.png" alt="QR code" onerror="this.style.opacity='0.4'" /></div><h3>${escapeHtml(currentUserName())}</h3><p>Share your opaque profile link or QR token.</p><button class="button button-outline" data-action="friend-tab" data-tab="qr">Open QR & details</button></aside></div>`;
  } else if (tab === 'requests') {
    const incomingFriends = state.social.friendRequestsIn.map(r => renderFriendRequestCard(r, 'incoming')).join('');
    const outgoingFriends = state.social.friendRequestsOut.map(r => renderFriendRequestCard(r, 'outgoing')).join('');
    const incomingGroups = state.social.groupInvitesIn.map(inv =>
      `<article class="social-request-card"><span class="social-emoji-avatar">${escapeHtml(inv.emoji || '👥')}</span><div class="social-person-copy"><strong>${escapeHtml(inv.groupName)}</strong><small>${escapeHtml(inv.fromName || 'Group admin')} invited you to join · ${escapeHtml(inv.createdAt || 'Recently')}</small><p>${escapeHtml(inv.description || 'A shared group invitation.')}</p></div><div class="social-person-actions"><button class="button button-primary button-small" data-action="accept-group-invite" data-invite-id="${inv.id}">Accept & join</button><button class="button button-quiet button-small" data-action="decline-group-invite" data-invite-id="${inv.id}">Decline</button></div></article>`
    ).join('');
    const outgoingGroups = state.social.groupInvitesOut.map(inv =>
      `<article class="social-request-card"><span class="social-emoji-avatar">${escapeHtml(groupById(inv.groupId)?.emoji || '👥')}</span><div class="social-person-copy"><strong>${escapeHtml(profileFor(inv.userId).name)}</strong><small>Invited to ${escapeHtml(groupById(inv.groupId)?.name || 'a group')} · Waiting for acceptance</small></div><div class="social-person-actions"><span class="social-status pending">Pending</span><button class="button button-quiet button-small" data-action="cancel-group-invite" data-invite-id="${inv.id}">Cancel</button></div></article>`
    ).join('');
    content = `<div class="social-section-stack"><section class="card"><div class="card-header"><div><h2 class="card-title">Friend requests received</h2><p class="card-description">Accept to establish a verified mutual connection.</p></div><span class="pill pill-gray">${state.social.friendRequestsIn.length} pending</span></div><div class="social-card-list">${incomingFriends || '<div class="social-empty-line">No incoming friend requests.</div>'}</div></section><section class="card"><div class="card-header"><div><h2 class="card-title">Friend requests sent</h2><p class="card-description">Cancel a request any time before it is accepted.</p></div></div><div class="social-card-list">${outgoingFriends || '<div class="social-empty-line">No outgoing friend requests.</div>'}</div></section><section class="card"><div class="card-header"><div><h2 class="card-title">Group invitations received</h2><p class="card-description">Accept to join the group; declining leaves your account out.</p></div><span class="pill pill-gray">${state.social.groupInvitesIn.length} pending</span></div><div class="social-card-list">${incomingGroups || '<div class="social-empty-line">No incoming group invitations.</div>'}</div></section><section class="card"><div class="card-header"><div><h2 class="card-title">Group invitations sent</h2><p class="card-description">Non-friends are not added to a group until they accept.</p></div></div><div class="social-card-list">${outgoingGroups || '<div class="social-empty-line">No outgoing group invitations.</div>'}</div></section></div>`;
  } else if (tab === 'find') {
    content = `<section class="card"><div class="card-header"><div><h2 class="card-title">Find someone on Spliz</h2><p class="card-description">Search people who have opted in to be discoverable.</p></div><span class="pill pill-green">Privacy-aware</span></div><div class="people-search-form"><div class="form-field"><label class="form-label" for="people-search-type">Search using</label><select class="field" id="people-search-type"><option value="name" ${state.social.searchType === 'name' ? 'selected' : ''}>Name · partial match</option><option value="mobile" ${state.social.searchType === 'mobile' ? 'selected' : ''}>Mobile number · exact match</option><option value="upi" ${state.social.searchType === 'upi' ? 'selected' : ''}>UPI ID · exact match</option></select></div><div class="form-field"><label class="form-label" for="people-search">${state.social.searchType === 'name' ? 'Person’s name' : state.social.searchType === 'mobile' ? 'Full mobile number (e.g. +919876543210)' : 'Full UPI ID (e.g. name@bank)'}</label><input class="field" id="people-search" value="${escapeHtml(state.social.searchQuery)}" placeholder="${state.social.searchType === 'name' ? 'Enter a name to search' : state.social.searchType === 'mobile' ? '+919876543210' : 'name@bank'}" ${state.social.searchType === 'mobile' ? 'inputmode="tel"' : ''} autocomplete="off" /><p class="field-hint">Names support partial matching. Mobile numbers and UPI IDs require an exact match. Private users do not appear in search.</p></div><button class="button button-primary" data-action="search-people"><span class="icon icon-search"></span> Search</button></div><div id="people-results" class="social-card-list">${renderPeopleResultsMarkup()}</div></section><section class="card social-privacy-strip"><div class="social-privacy-icon">♧</div><div><strong>You control how people find you</strong><p>Change name, mobile and UPI discoverability in Settings → Security & Privacy.</p></div><button class="button button-outline button-small" data-action="goto-security-settings">Privacy settings</button></section>`;
  } else {
    const qrData = state.social.profileQrData;
    const token = qrData?.token || state.profile?.profileToken || 'Loading token…';
    const profileLink = qrData?.profileLink || `${getApiBase()}/profile-tokens/${token}`;
    content = `<div class="qr-page-grid"><section class="card qr-profile-card"><div class="card-header"><div><h2 class="card-title">Your Profile QR & Token</h2><p class="card-description">High-entropy cryptographic token for secure discovery.</p></div><span class="pill pill-green">Secure Opaque Token</span></div><div class="qr-profile-content"><div class="large-qr-frame"><img src="./assets/qr/qr-sab.png" alt="Profile QR" onerror="this.style.opacity='0.5'" /></div><h3>${escapeHtml(currentUserName())}</h3><p class="qr-handle">${escapeHtml(state.profile?.email || 'Spliz User')}</p><div class="qr-action-row"><button class="button button-primary" data-action="copy-profile-link"><span>↗</span> Copy profile link</button><button class="button button-outline" data-action="rotate-qr-token">Rotate token</button></div><div class="qr-token-copy"><code>${escapeHtml(token)}</code><button class="button button-quiet button-small" data-action="copy-profile-token">Copy token</button></div><p class="field-hint">Rotating your token invalidates the previous token immediately. Profile tokens expose only permitted public fields.</p></div></section><section class="card qr-scanner-card"><div class="card-header"><div><h2 class="card-title">Resolve a profile token</h2><p class="card-description">Look up someone's public profile using their token.</p></div><span class="stat-icon green">⌗</span></div><div class="qr-scanner-content"><div class="form-field"><label class="form-label" for="manual-profile-token">Paste profile token</label><div class="inline-token-field"><input class="field" id="manual-profile-token" placeholder="Paste opaque profile token" /><button class="button button-outline" data-action="lookup-profile-token">Find profile</button></div></div><div id="token-lookup-result" style="margin-top:15px"></div></div></section></div>`;
  }
  return `${pageHeader('YOUR PEOPLE, YOUR CALL', 'Friends & discover', 'Connect by choice. Requests are never accepted automatically.', `${btn('Find people', 'friend-tab', 'primary', 'search', 'data-tab="find"')} ${btn('My profile QR', 'friend-tab', 'outline', '', 'data-tab="qr"')}`)}<div class="social-tabs">${tabs.map(([key, label, count]) => `<button class="social-tab ${tab === key ? 'active' : ''}" data-action="friend-tab" data-tab="${key}">${label}${count !== null ? `<span>${count}</span>` : ''}</button>`).join('')}</div>${content}`;
}

function renderPeopleResultsMarkup() {
  const results = state.social.searchResults || [];
  const query = state.social.searchQuery;
  if (!query) {
    return `<div class="social-search-empty"><span class="icon icon-search"></span><strong>Search the Spliz directory</strong><p>Enter a query above to find people registered on the backend.</p></div>`;
  }
  if (!results.length) {
    return `<div class="social-search-empty"><p>No users found matching “${escapeHtml(query)}”. Ensure the user has discoverability enabled for this search type.</p></div>`;
  }
  return results.map(u => {
    state.directory[u.id] = {
      id: u.id,
      name: u.displayName,
      initials: u.initials || memberInitials(u.displayName),
      avatarClass: 'avatar-dev',
      mobile: u.maskedMobile,
      upi: u.maskedUpi
    };
    return renderPersonCard(u.id, 'search');
  }).join('');
}

function renderSettings() {
  const section = state.settingsSection || 'profile';
  const nav = [
    ['profile', 'Profile & account'],
    ['preferences', 'App preferences'],
    ['notifications', 'Notifications'],
    ['security', 'Security & privacy'],
    ['data', 'Data management'],
    ['about', 'About & connection']
  ];

  let body = '';
  if (section === 'profile') {
    body = `<form id="settings-profile-form" class="settings-form"><div class="form-grid"><div class="form-field full"><label class="form-label" for="profile-name">Display name</label><input class="field" id="profile-name" name="name" value="${escapeHtml(state.profile?.name || '')}" required /></div><div class="form-field"><label class="form-label" for="profile-email">Email address</label><input class="field" id="profile-email" name="email" value="${escapeHtml(state.profile?.email || '')}" readonly style="background:#f4f7f5" /></div><div class="form-field"><label class="form-label" for="profile-mobile">Mobile number</label><input class="field" id="profile-mobile" name="mobile" value="${escapeHtml(state.profile?.mobile || '')}" readonly style="background:#f4f7f5" /></div><div class="form-field full"><label class="form-label" for="profile-upi">UPI ID</label><input class="field" id="profile-upi" name="upi" value="${escapeHtml(state.profile?.upi || '')}" required /></div></div><div class="settings-footer"><button class="button button-primary" type="submit">Save changes</button></div></form>`;
  } else if (section === 'preferences') {
    body = `<form id="settings-preferences-form" class="settings-form"><div class="form-grid"><div class="form-field"><label class="form-label" for="pref-theme">Interface theme</label><select class="field" id="pref-theme" name="theme"><option value="light" ${state.preferences.theme === 'light' ? 'selected' : ''}>Light theme</option><option value="dark" ${state.preferences.theme === 'dark' ? 'selected' : ''}>Dark theme</option></select></div><div class="form-field"><label class="form-label" for="pref-split">Default split method</label><select class="field" id="pref-split" name="defaultSplit"><option value="EQUAL" ${state.preferences.defaultSplit === 'EQUAL' ? 'selected' : ''}>Equal split</option><option value="EXACT" ${state.preferences.defaultSplit === 'EXACT' ? 'selected' : ''}>Exact amounts</option><option value="PERCENTAGE" ${state.preferences.defaultSplit === 'PERCENTAGE' ? 'selected' : ''}>Percentage split</option></select></div><div class="form-field full"><label class="form-label" for="pref-category">Default expense category</label><select class="field" id="pref-category" name="defaultCategory">${['Food','Stay','Transport','Tickets','Groceries','Essentials','Supplies','Other'].map(c => `<option ${c === state.preferences.defaultCategory ? 'selected' : ''}>${c}</option>`).join('')}</select></div></div><div class="settings-footer"><button class="button button-primary" type="submit">Save preferences</button></div></form>`;
  } else if (section === 'notifications') {
    const notifs = state.preferences.notifications || {};
    body = `<form id="settings-notifications-form" class="settings-form"><div class="check-list"><label class="check-item"><input type="checkbox" name="expenseUpdates" ${notifs.expenseUpdates ? 'checked' : ''} /><span><strong>Expense updates</strong><small>When someone in your group records or edits an expense.</small></span></label><label class="check-item"><input type="checkbox" name="settlementUpdates" ${notifs.settlementUpdates ? 'checked' : ''} /><span><strong>Settlement updates</strong><small>When someone acknowledges a payment in your group.</small></span></label><label class="check-item"><input type="checkbox" name="friendRequests" ${notifs.friendRequests ? 'checked' : ''} /><span><strong>Friend requests</strong><small>When someone sends you a friend request.</small></span></label><label class="check-item"><input type="checkbox" name="groupInvites" ${notifs.groupInvites ? 'checked' : ''} /><span><strong>Group invitations</strong><small>When someone invites you to join a space.</small></span></label><label class="check-item"><input type="checkbox" name="budgetAlerts" ${notifs.budgetAlerts ? 'checked' : ''} /><span><strong>Budget check-in</strong><small>When a group reaches 80% or 100% of its budget target.</small></span></label></div><div class="settings-footer"><button class="button button-primary" type="submit">Save notifications</button></div></form>`;
  } else if (section === 'security') {
    const disc = state.preferences.discoverability || {};
    body = `<form id="settings-privacy-form" class="settings-form"><div class="check-list"><label class="check-item"><input type="checkbox" name="byName" ${disc.byName ? 'checked' : ''} /><span><strong>Allow partial-name discovery</strong><small>People can find you by your display name in search.</small></span></label><label class="check-item"><input type="checkbox" name="byMobile" ${disc.byMobile ? 'checked' : ''} /><span><strong>Allow exact mobile-number discovery</strong><small>People who already know your full mobile number can find you.</small></span></label><label class="check-item"><input type="checkbox" name="byUpi" ${disc.byUpi ? 'checked' : ''} /><span><strong>Allow exact UPI ID discovery</strong><small>People who know your full UPI ID can find you.</small></span></label><label class="check-item"><input type="checkbox" name="showEmailToFriends" ${disc.showEmailToFriends ? 'checked' : ''} /><span><strong>Show email to accepted friends</strong><small>Display your email on your profile card to connected friends only.</small></span></label></div><div class="settings-footer"><button class="button button-primary" type="submit">Save privacy settings</button></div></form>`;
  } else if (section === 'data') {
    body = `<div class="settings-form"><div class="settings-note"><strong>Download group records.</strong> Export data directly from the Spring Boot backend with formula injection protection.</div><div class="data-actions-grid"><button class="button button-outline" data-action="export-csv"><span class="icon icon-download"></span> Export expenses CSV</button><button class="button button-outline" data-action="export-settlements-csv"><span class="icon icon-download"></span> Export settlements CSV</button></div></div>`;
  } else {
    body = `<div class="settings-form"><div class="form-field"><label class="form-label" for="settings-api-base">Spring Boot API base URL</label><input class="field" id="settings-api-base" value="${escapeHtml(getApiBase())}" /><p class="field-hint">Default: <code>http://localhost:8080/api</code></p></div><div class="connection-status" id="api-status"><i></i><span>Connection status not checked</span></div><div class="data-actions-grid" style="margin-top:15px"><button class="button button-primary" data-action="test-api"><span class="icon icon-exchange"></span> Test connection</button><button class="button button-danger" data-action="demo-logout">Sign out of Spliz</button></div></div>`;
  }

  return `${pageHeader('PREFERENCES & IDENTITY', 'Settings', 'Manage your profile, preferences, discoverability, and backend connections.')}
    <div class="settings-layout"><aside class="card settings-nav"><div class="card-body" style="padding:10px">${nav.map(([key, label]) => `<button class="settings-nav-item ${section === key ? 'active' : ''}" data-settings-section="${key}">${label}</button>`).join('')}</div></aside><section class="card settings-content"><div class="card-header"><div><h2 class="card-title">${nav.find(n => n[0] === section)?.[1] || 'Settings'}</h2></div></div><div class="card-body">${body}</div></section></div>`;
}

function renderGroupSettings() {
  const group = groupById(state.groupSettingsId || state.selectedGroupId);
  if (!group) return renderGroups();
  const canManage = !state.isBackendMode || isCurrentMemberOrUser(group.ownerId);

  return `${pageHeader('SPACE SETTINGS', `Settings for ${escapeHtml(group.name)}`, 'Manage metadata, members, and group-level settings.', `${btn('Back to group', 'back-to-group', 'outline', 'arrow')}`)}
    <section class="card"><div class="card-header"><div><h2 class="card-title">Group information</h2><p class="card-description">${canManage ? 'Update the details for this group.' : 'Only the group owner can modify these settings.'}</p></div></div><div class="card-body"><form id="group-settings-form" class="settings-form"><div class="form-grid"><div class="form-field full"><label class="form-label" for="gs-name">Group name</label><input class="field" id="gs-name" name="name" value="${escapeHtml(group.name)}" ${canManage ? 'required' : 'readonly'} /></div><div class="form-field full"><label class="form-label" for="gs-desc">Description</label><input class="field" id="gs-desc" name="description" value="${escapeHtml(group.description || '')}" ${canManage ? '' : 'readonly'} /></div><div class="form-field"><label class="form-label" for="gs-emoji">Group icon</label><input class="field" id="gs-emoji" name="emoji" value="${escapeHtml(group.emoji || '👥')}" ${canManage ? '' : 'readonly'} /></div><div class="form-field"><label class="form-label" for="gs-budget">Group budget (₹)</label><input class="field" id="gs-budget" name="budget" type="number" step="0.01" min="0" value="${group.budget ? rupees(group.budget).toFixed(2) : ''}" ${canManage ? '' : 'readonly'} /></div></div>${canManage ? `<div class="settings-footer"><button class="button button-primary" type="submit">Save group settings</button><button class="button button-danger" type="button" data-action="archive-group" style="margin-left:auto">Archive group</button></div>` : ''}</form></div></section>`;
}

// -----------------------------------------------------------------
// Modal Handlers & Dynamic Forms
// -----------------------------------------------------------------

function modalHeader(title, subtitle = '') {
  return `<div class="modal-header"><div><h2 class="modal-title" id="modal-title">${title}</h2>${subtitle ? `<p class="modal-subtitle">${subtitle}</p>` : ''}</div><button class="icon-button" data-action="close-modal" aria-label="Close dialog"><span class="icon icon-close"></span></button></div>`;
}

function modalFooter(cancel = 'Cancel', submit = 'Save changes') {
  return `<div class="modal-footer"><button class="button button-outline" type="button" data-action="close-modal">${cancel}</button><button class="button button-primary" type="submit">${submit}</button></div>`;
}

function modalContent(modal) {
  if (modal.type === 'expense') return expenseModalContent(modal.id ? expenseById(modal.id) : null);
  if (modal.type === 'create-group') {
    return `${modalHeader('Create a group', 'A separate space for one shared plan or set of expenses.')}<form id="modal-form" data-form="create-group" class="modal-body"><div class="form-grid"><div class="form-field full"><label class="form-label" for="group-name">Group name</label><input class="field" id="group-name" name="name" maxlength="80" required placeholder="e.g. Jaipur trip, Flat 302" /></div><div class="form-field full"><label class="form-label" for="group-description">Short description (optional)</label><input class="field" id="group-description" name="description" maxlength="180" placeholder="What is this group for?" /></div><div class="form-field"><label class="form-label" for="group-emoji">Group icon</label><select class="field" id="group-emoji" name="emoji"><option value="🧳">🧳 Travel</option><option value="🏖️">🏖️ Weekend away</option><option value="🏠">🏠 Flat / hostel</option><option value="🍜">🍜 Food plans</option><option value="🛠️">🛠️ Project</option><option value="🎉">🎉 Event</option></select></div><div class="form-field"><label class="form-label" for="group-budget">Budget (₹, optional)</label><input class="field" id="group-budget" name="budget" type="number" min="0" step="0.01" placeholder="15000.00" /></div></div><div class="form-error" id="form-error"></div>${modalFooter('Cancel', 'Create group')}</form>`;
  }
  if (modal.type === 'add-member') {
    const group = groupById(modal.groupId || state.selectedGroupId) || state.groups[0];
    const groupId = group?.id;
    const friendIds = state.social.friends.filter(id => !isMember(groupId, id));
    return `${modalHeader('Add someone to group', `Friends can be added directly. Others will receive a pending invitation to join ${escapeHtml(group?.name || 'this group')}.`)}<form id="modal-form" data-form="add-member" class="modal-body"><div class="form-grid"><div class="form-field full"><label class="form-label" for="member-group">Group</label><select class="field" id="member-group" name="groupId">${groupSelectOptions(groupId)}</select></div><div class="form-field full"><label class="form-label" for="member-type">Adding method</label><select class="field" id="member-type" name="memberType"><option value="friend">From friends list</option><option value="email">By email address</option></select></div><div class="form-field full" id="member-friend-wrap"><label class="form-label" for="member-friend">Select an accepted friend</label><select class="field" id="member-friend" name="friendId" ${friendIds.length ? 'required' : 'disabled'}>${friendIds.map(id => `<option value="${id}">${escapeHtml(profileFor(id).name || person(id).name)}</option>`).join('')}${!friendIds.length ? '<option value="">No additional friends available</option>' : ''}</select></div><div class="form-field full" id="member-email-wrap" hidden><label class="form-label" for="member-email">User email</label><input class="field" id="member-email" name="email" type="email" placeholder="friend@example.com" disabled /></div></div><div class="settings-note" id="member-invite-note"><strong>Direct add.</strong> Friends are added to the group immediately.</div><div class="form-error" id="form-error"></div>${modalFooter('Cancel', 'Add member')}</form>`;
  }
  if (modal.type === 'invite-user-group') {
    const p = profileFor(modal.userId);
    return `${modalHeader(`Invite ${escapeHtml(p.name)} to a group`, 'Invitations remain pending until the recipient accepts.')}<form id="modal-form" data-form="invite-user-group" data-user-id="${escapeHtml(p.id)}" class="modal-body"><div class="form-field"><label class="form-label" for="invite-target-group">Choose a group</label><select class="field" id="invite-target-group" name="groupId">${groupSelectOptions(state.selectedGroupId)}</select></div><div class="settings-note"><strong>No automatic membership.</strong> The recipient must accept the invitation before being added to this space.</div><div class="form-error" id="form-error"></div>${modalFooter('Cancel', 'Send group invitation')}</form>`;
  }
  if (modal.type === 'settlement') return settlementModalContent(modal);
  if (modal.type === 'budget') {
    const group = groupById(state.selectedGroupId) || state.groups[0];
    return `${modalHeader('Set a group budget', 'Choose a target. Spliz compares it with recorded expenses in whole paise.')}<form id="modal-form" data-form="budget" class="modal-body"><div class="form-grid"><div class="form-field full"><label class="form-label" for="budget-group">Group</label><select class="field" id="budget-group" name="groupId">${groupSelectOptions(group?.id)}</select></div><div class="form-field full"><label class="form-label" for="budget-amount">Budget amount (₹)</label><input class="field" id="budget-amount" name="budget" type="number" min="0.01" step="0.01" required value="${group?.budget ? rupees(group.budget).toFixed(2) : ''}" placeholder="20000.00" /></div></div><div class="form-error" id="form-error"></div>${modalFooter('Cancel', 'Save budget')}</form>`;
  }
  return `${modalHeader('Spliz', 'Shared expenses, made clear.')}<div class="modal-body">Active workspace.</div>`;
}

function expenseModalContent(expense) {
  const groupId = expense?.groupId || state.selectedGroupId || state.groups[0]?.id;
  const group = groupById(groupId);
  const selectedParticipants = expense?.participants || group?.members || [];
  return `${modalHeader(expense ? 'Edit expense' : 'Add an expense', expense ? 'Update details and shares for this expense.' : 'Record a shared cost. Shares will be validated by the backend.')}<form id="modal-form" data-form="expense" data-edit-id="${expense?.id || ''}" class="modal-body"><div class="form-grid"><div class="form-field full"><label class="form-label" for="expense-description">What was it for?</label><input class="field" id="expense-description" name="description" required maxlength="160" value="${escapeHtml(expense?.description || '')}" placeholder="e.g. Dinner at the new place" /></div><div class="form-field"><label class="form-label" for="expense-amount">Amount (₹)</label><input class="field" id="expense-amount" name="amount" type="number" min="0.01" step="0.01" required value="${expense ? rupees(expense.amount).toFixed(2) : ''}" placeholder="850.00" /></div><div class="form-field"><label class="form-label" for="expense-group">Group</label><select class="field" id="expense-group" name="groupId">${groupSelectOptions(groupId)}</select></div><div class="form-field"><label class="form-label" for="expense-payer">Paid by</label><select class="field" id="expense-payer" name="paidBy">${memberSelectOptions(groupId, expense?.paidBy || group?.members?.[0])}</select></div><div class="form-field"><label class="form-label" for="expense-category">Category</label><select class="field" id="expense-category" name="category">${['Food','Stay','Transport','Tickets','Groceries','Essentials','Supplies','Other'].map(c => `<option ${c === (expense?.category || 'Food') ? 'selected' : ''}>${c}</option>`).join('')}</select></div><div class="form-field"><label class="form-label" for="expense-date">Date</label><input class="field" id="expense-date" name="date" type="date" max="2099-12-31" value="${expense?.date || todayISO()}" required /></div><div class="form-field"><label class="form-label" for="expense-method">Split method</label><select class="field" id="expense-method" name="splitMethod"><option value="EQUAL" ${(expense?.splitMethod || 'EQUAL') === 'EQUAL' ? 'selected' : ''}>Equal split</option><option value="EXACT" ${(expense?.splitMethod) === 'EXACT' ? 'selected' : ''}>Exact amounts</option><option value="PERCENTAGE" ${(expense?.splitMethod) === 'PERCENTAGE' ? 'selected' : ''}>Percentage split</option></select></div><div class="form-field full"><label class="form-label">Who was included?</label><div class="check-grid" id="expense-participant-grid">${(group?.members || []).map(id => {
    const p = person(id);
    const label = isCurrentMemberOrUser(id) ? `${p.name} (you)` : p.name;
    return `<label class="check-item"><input type="checkbox" name="participants" value="${id}" ${selectedParticipants.includes(id) ? 'checked' : ''} /><span>${escapeHtml(label)}</span></label>`;
  }).join('')}</div><div class="field-hint">Only checked members are assigned shares. The payer can be different.</div></div><div class="form-field full" id="expense-custom-shares"></div></div><div class="form-error" id="form-error"></div>${modalFooter('Cancel', expense ? 'Save expense' : 'Add expense')}</form>`;
}

function settlementModalContent(modal) {
  const groupId = modal.groupId || state.selectedGroupId;
  const group = groupById(groupId);
  return `${modalHeader('Record a payment', 'Use this after a real payment has happened.')}<form id="modal-form" data-form="settlement" class="modal-body"><div class="form-grid"><div class="form-field full"><label class="form-label" for="settlement-group">Group</label><select class="field" id="settlement-group" name="groupId">${groupSelectOptions(groupId)}</select></div><div class="form-field"><label class="form-label" for="settlement-from">Paid by</label><select class="field" id="settlement-from" name="from">${memberSelectOptions(groupId, modal.from || group?.members?.[0])}</select></div><div class="form-field"><label class="form-label" for="settlement-to">Paid to</label><select class="field" id="settlement-to" name="to">${memberSelectOptions(groupId, modal.to || group?.members?.find(id => id !== modal.from) || group?.members?.[0])}</select></div><div class="form-field full"><label class="form-label" for="settlement-amount">Amount (₹)</label><input class="field" id="settlement-amount" name="amount" min="0.01" step="0.01" type="number" required value="${modal.amount ? rupees(Number(modal.amount)).toFixed(2) : ''}" placeholder="400.00" /></div><div class="form-field full"><label class="form-label" for="settlement-note">Note (optional)</label><input class="field" id="settlement-note" name="note" maxlength="120" placeholder="e.g. Paid via UPI" /></div></div><div class="form-error" id="form-error"></div>${modalFooter('Cancel', 'Record payment')}</form>`;
}

function updateExpenseCustomShares() {
  const form = $('#modal-form[data-form="expense"]');
  const holder = $('#expense-custom-shares');
  if (!form || !holder) return;
  const method = $('#expense-method', form)?.value || 'EQUAL';
  const ids = $$('input[name="participants"]:checked', form).map(el => el.value);
  if (method === 'EQUAL' || !ids.length) {
    holder.innerHTML = '';
    return;
  }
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
    ? Object.fromEntries(ids.map(id => [id, oldValues[id] ?? (expense?.shares?.[id] !== undefined && ids.length === expense.participants.length ? rupees(expense.shares[id]).toFixed(2) : (total / Math.max(1, ids.length)).toFixed(2))]))
    : Object.fromEntries(ids.map(id => [id, oldValues[id] ?? (expense?.splitMethod === 'PERCENTAGE' && expense.participants.length === ids.length ? ((expense.shares[id] / Math.max(1, expense.amount)) * 100).toFixed(2) : (100 / Math.max(1, ids.length)).toFixed(2))]));
  holder.dataset.method = method;
  holder.innerHTML = `<label class="form-label">${method === 'EXACT' ? 'Share per person (₹)' : 'Share per person (%)'}</label>${ids.map(id => `<div class="sim-custom-row" style="margin-bottom:7px">${avatar(id, 'avatar-sm')}<span class="custom-name">${escapeHtml(person(id).name)}</span><span class="custom-field-wrap"><span class="custom-prefix">${method === 'EXACT' ? '₹' : '%'}</span><input data-expense-share="${id}" name="share_${id}" type="number" step="0.01" min="0" ${method === 'PERCENTAGE' ? 'max="100"' : ''} class="field" style="height:34px;padding:0 8px 0 23px" value="${escapeHtml(vals[id])}" required /></span></div>`).join('')}<p class="field-hint">${method === 'EXACT' ? 'Shares must add up to the expense amount exactly.' : 'Percentages must add up to 100%.'}</p>`;
}

function showFormError(message) {
  const error = $('#form-error');
  if (error) {
    error.textContent = message;
    error.classList.add('show');
  }
}

function clearFormError() {
  const error = $('#form-error');
  if (error) error.classList.remove('show');
}

function openModal(type, data = {}) {
  currentModal = { type, ...data };
  const card = $('#modal-card');
  card.innerHTML = modalContent(currentModal);
  $('#modal-layer').classList.add('open');
  $('#modal-layer').setAttribute('aria-hidden', 'false');
  hydrateIcons(card);
  if (type === 'expense') {
    const groupId = currentModal.groupId || state.selectedGroupId || state.groups[0]?.id;
    const grp = groupById(groupId);
    if (state.isBackendMode && (!grp || !grp.members || !grp.members.length)) {
      loadGroupDetailsAndExpenses(groupId).then(() => {
        if (currentModal?.type === 'expense') {
          const payerSelect = $('#expense-payer');
          const participantGrid = $('#expense-participant-grid');
          const updatedGrp = groupById(groupId);
          if (payerSelect) payerSelect.innerHTML = memberSelectOptions(groupId, updatedGrp?.members?.[0]);
          if (participantGrid) {
            participantGrid.innerHTML = (updatedGrp?.members || []).map(id => {
              const p = person(id);
              const label = isCurrentMemberOrUser(id) ? `${p.name} (you)` : p.name;
              return `<label class="check-item"><input type="checkbox" name="participants" value="${id}" checked /><span>${escapeHtml(label)}</span></label>`;
            }).join('');
          }
          updateExpenseCustomShares();
        }
      });
    }
    updateExpenseCustomShares();
  }
}

function closeModal() {
  currentModal = null;
  $('#modal-layer').classList.remove('open');
  $('#modal-layer').setAttribute('aria-hidden', 'true');
}

function toast(title, message, type = 'info') {
  const stack = $('#toast-stack');
  if (!stack) return;
  const id = `toast_${++toastCounter}`;
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.id = id;
  el.innerHTML = `<div class="toast-head"><strong>${escapeHtml(title)}</strong><button class="toast-close" data-action="close-toast">&times;</button></div><p>${escapeHtml(message)}</p>`;
  stack.appendChild(el);
  setTimeout(() => el.remove(), 4500);
}

// -----------------------------------------------------------------
// Form Submissions Connected to Backend
// -----------------------------------------------------------------

async function submitGroup(form) {
  const submitBtn = form.querySelector('button[type="submit"]');
  const fd = new FormData(form);
  const name = String(fd.get('name') || '').trim();
  const description = String(fd.get('description') || '').trim();
  const emoji = String(fd.get('emoji') || '👥');
  const budget = Number(fd.get('budget') || 0);

  if (!name) return showFormError('Please give this group a name.');
  if (budget < 0) return showFormError('Budget cannot be negative.');

  try {
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Creating…'; }
    if (state.isBackendMode) {
      const created = await groupService.createGroup({ name, description, emoji });
      state.selectedGroupId = created.id;
      if (budget > 0) {
        await settingsService.createGroupBudget(created.id, { amountPaise: paise(budget), period: 'MONTHLY' }).catch(() => {});
      }
      await loadBackendData();
    } else {
      const g = { id: uid('g'), name, description, emoji, tone: 'peach', members: ['sab'], budget: paise(budget), createdAt: todayISO() };
      state.groups.push(g);
      state.selectedGroupId = g.id;
    }
    closeModal();
    render();
    toast('Group created', `${name} is ready for its first expense.`);
  } catch (err) {
    showFormError(err.message || 'Failed to create group');
  } finally {
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Create group'; }
  }
}

async function submitMember(form) {
  const submitBtn = form.querySelector('button[type="submit"]');
  const fd = new FormData(form);
  const groupId = String(fd.get('groupId') || '');
  const memberType = String(fd.get('memberType') || 'friend');

  let targetId = memberType === 'friend' ? String(fd.get('friendId') || '') : '';
  let email = memberType === 'email' ? String(fd.get('email') || '').trim() : '';

  if (memberType === 'friend' && !targetId) return showFormError('Select a friend to add.');
  if (memberType === 'email' && !email) return showFormError('Enter an email address to invite.');

  try {
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Adding…'; }
    if (state.isBackendMode) {
      const payload = memberType === 'friend' ? { userId: targetId, role: 'MEMBER' } : { email, role: 'MEMBER' };
      const res = await groupService.addMember(groupId, payload);
      await loadGroupDetailsAndExpenses(groupId);
      await loadSocialData();
      closeModal();
      render();
      const isInvitation = res?.pendingInvite === true || res?.invitationStatus === 'PENDING' || Boolean(res?.invitationId);
      if (isInvitation) {
        toast('Group invitation sent', 'A pending invitation was sent to this user.');
      } else {
        toast('Member added', 'Member added successfully.');
      }
    } else {
      const group = groupById(groupId);
      if (group) group.members.push(targetId);
      closeModal();
      render();
      toast('Member added', 'Member added successfully.');
    }
  } catch (err) {
    showFormError(err.message || 'Failed to add member to group');
  } finally {
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Add member'; }
  }
}

async function submitInviteUserGroup(form) {
  const submitBtn = form.querySelector('button[type="submit"]');
  const fd = new FormData(form);
  const groupId = String(fd.get('groupId') || '');
  const userId = form.dataset.userId;

  if (!groupId) return showFormError('Select a group.');
  if (!userId) return showFormError('User ID is missing.');

  try {
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Sending…'; }
    if (state.isBackendMode) {
      const res = await groupService.addMember(groupId, { userId, role: 'MEMBER' });
      await loadGroupDetailsAndExpenses(groupId);
      await loadSocialData();
      closeModal();
      render();
      const isInvitation = res?.pendingInvite === true || res?.invitationStatus === 'PENDING' || Boolean(res?.invitationId);
      if (isInvitation) {
        toast('Group invitation sent', 'A pending invitation was sent to this user.');
      } else {
        toast('Member added', 'Member added successfully.');
      }
    } else {
      const group = groupById(groupId);
      if (group && !group.members.includes(userId)) group.members.push(userId);
      closeModal();
      render();
      toast('Member added', 'Member added successfully.');
    }
  } catch (err) {
    showFormError(err.message || 'Failed to send invitation');
  } finally {
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Send group invitation'; }
  }
}

async function submitExpense(form) {
  const submitBtn = form.querySelector('button[type="submit"]');
  const fd = new FormData(form);
  const editId = form.dataset.editId;
  const description = String(fd.get('description') || '').trim();
  const groupId = String(fd.get('groupId') || '');
  const paidBy = String(fd.get('paidBy') || '');
  const amount = paise(fd.get('amount'));
  const date = String(fd.get('date') || todayISO());
  const category = String(fd.get('category') || 'Other');
  const method = String(fd.get('splitMethod') || 'EQUAL');
  const ids = [...new Set(fd.getAll('participants').map(String))];

  if (!description) return showFormError('Add a short description.');
  if (!Number.isInteger(amount) || amount <= 0) return showFormError('Enter an amount greater than ₹0.00.');
  if (!ids.length) return showFormError('Select at least one participant.');

  const values = {};
  ids.forEach(id => { values[id] = $(`[data-expense-share="${id}"]`, form)?.value ?? 0; });
  const calculated = calcShares(amount, ids, method, values);
  if (calculated.error) return showFormError(calculated.error);

  const payload = {
    description,
    amountPaise: amount,
    paidByMemberId: paidBy,
    splitMethod: method,
    expenseDate: date,
    category,
    participants: ids.map(id => ({
      memberId: id,
      sharePaise: calculated.shares[id]
    }))
  };

  try {
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Saving…'; }
    if (state.isBackendMode) {
      if (editId) {
        await expenseService.updateExpense(groupId, editId, payload);
      } else {
        await expenseService.createExpense(groupId, payload);
      }
      await loadGroupDetailsAndExpenses(groupId);
    } else {
      const expense = { id: editId || uid('e'), groupId, description, amount, paidBy, date, category, splitMethod: method, participants: ids, shares: calculated.shares };
      if (editId) {
        const idx = state.expenses.findIndex(e => e.id === editId);
        state.expenses[idx] = expense;
      } else {
        state.expenses.push(expense);
      }
    }
    closeModal();
    render();
    toast(editId ? 'Expense updated' : 'Expense added', `${description} · ${money(amount)}.`);
  } catch (err) {
    showFormError(err.message || 'Failed to save expense');
  } finally {
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = editId ? 'Save expense' : 'Add expense'; }
  }
}

async function deleteExpense(id) {
  const expense = expenseById(id);
  if (!expense) return;
  pendingConfirm = async () => {
    try {
      if (state.isBackendMode) {
        await expenseService.deleteExpense(expense.groupId, id);
        await loadGroupDetailsAndExpenses(expense.groupId);
      } else {
        state.expenses = state.expenses.filter(e => e.id !== id);
      }
      render();
      toast('Expense removed', 'Recalculated group balances.');
    } catch (err) {
      toast('Delete failed', err.message || 'Could not delete expense', 'error');
    }
  };
  $('#modal-card').innerHTML = `${modalHeader('Remove this expense?', 'This will permanently remove the expense from the group ledger.')}<div class="modal-body"><div class="settings-note"><strong>${escapeHtml(expense.description)}</strong><br>${money(expense.amount)} · ${escapeHtml(groupById(expense.groupId)?.name || '')}</div><div class="modal-footer"><button class="button button-outline" data-action="close-modal">Keep expense</button><button class="button button-danger" data-action="confirm-delete-expense">Remove expense</button></div></div>`;
  currentModal = { type: 'confirm-delete', id };
  $('#modal-layer').classList.add('open');
  $('#modal-layer').setAttribute('aria-hidden', 'false');
  hydrateIcons($('#modal-card'));
}

async function submitSettlement(form) {
  const submitBtn = form.querySelector('button[type="submit"]');
  const fd = new FormData(form);
  const groupId = String(fd.get('groupId') || '');
  const from = String(fd.get('from') || '');
  const to = String(fd.get('to') || '');
  const amount = paise(fd.get('amount'));
  const note = String(fd.get('note') || '').trim();

  if (from === to) return showFormError('The paying and receiving members must be different.');
  if (!Number.isInteger(amount) || amount <= 0) return showFormError('Enter an amount greater than ₹0.00.');

  try {
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Recording…'; }
    if (state.isBackendMode) {
      await expenseService.recordSettlement(groupId, {
        paidByMemberId: from,
        paidToMemberId: to,
        amountPaise: amount,
        settlementDate: todayISO(),
        note: note || undefined
      });
      await loadGroupDetailsAndExpenses(groupId);
    } else {
      state.settlements.push({ id: uid('s'), groupId, from, to, amount, date: todayISO(), note, status: 'recorded' });
    }
    closeModal();
    render();
    toast('Payment recorded', `${person(from).name} → ${person(to).name}: ${money(amount)}.`);
  } catch (err) {
    showFormError(err.message || 'Failed to record settlement');
  } finally {
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Record payment'; }
  }
}

async function submitBudget(form) {
  const submitBtn = form.querySelector('button[type="submit"]');
  const fd = new FormData(form);
  const groupId = String(fd.get('groupId') || '');
  const amount = paise(fd.get('budget'));

  if (!Number.isInteger(amount) || amount <= 0) return showFormError('Enter a budget greater than ₹0.00.');

  try {
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Saving…'; }
    if (state.isBackendMode) {
      await settingsService.updateGroupBudget(groupId, { amountPaise: amount, period: 'MONTHLY' });
      await loadGroupDetailsAndExpenses(groupId);
    } else {
      const g = groupById(groupId);
      if (g) g.budget = amount;
    }
    closeModal();
    render();
    toast('Budget saved', `Group budget set to ${money(amount)}.`);
  } catch (err) {
    showFormError(err.message || 'Failed to save budget');
  } finally {
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Save budget'; }
  }
}

async function exportCsv() {
  const groupId = state.selectedGroupId;
  if (state.isBackendMode && groupId) {
    try {
      const csv = await settingsService.exportExpensesCsv(groupId);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `group-${groupId}-expenses.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast('CSV exported', `Downloaded expenses for ${groupById(groupId)?.name || 'group'}.`);
      return;
    } catch (err) {
      toast('Export failed', err.message || 'Could not download expenses CSV', 'error');
      return;
    }
  }
  // Client demo fallback
  toast('Export', 'Client demo CSV exported.');
}

async function exportSettlementsCsv() {
  const groupId = state.selectedGroupId;
  if (state.isBackendMode && groupId) {
    try {
      const csv = await settingsService.exportSettlementsCsv(groupId);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `group-${groupId}-settlements.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Settlements CSV exported', `Downloaded settlements for ${groupById(groupId)?.name || 'group'}.`);
      return;
    } catch (err) {
      toast('Export failed', err.message || 'Could not download settlements CSV', 'error');
      return;
    }
  }
  toast('Export', 'Client demo settlements CSV exported.');
}

// -----------------------------------------------------------------
// Social & User Discovery Actions
// -----------------------------------------------------------------

async function searchPeople() {
  const input = $('#people-search');
  const typeSelect = $('#people-search-type');
  const query = (input?.value || '').trim();
  const type = typeSelect?.value || 'name';

  state.social.searchQuery = query;
  state.social.searchType = type;

  if (!query) {
    state.social.searchResults = [];
    $('#people-results').innerHTML = renderPeopleResultsMarkup();
    return;
  }

  try {
    $('#people-results').innerHTML = '<p class="muted" style="padding:15px">Searching directory…</p>';
    if (state.isBackendMode) {
      const results = await userService.searchUsers(type, query);
      state.social.searchResults = results || [];
    } else {
      state.social.searchResults = [];
    }
    $('#people-results').innerHTML = renderPeopleResultsMarkup();
    hydrateIcons($('#people-results'));
  } catch (err) {
    $('#people-results').innerHTML = `<p class="muted" style="padding:15px;color:#c25042">Search error: ${escapeHtml(err.message)}</p>`;
  }
}

async function sendFriendRequest(userId) {
  if (!userId) return;
  try {
    if (state.isBackendMode) {
      await socialService.sendFriendRequest(userId);
      await loadSocialData();
    } else {
      state.social.friendRequestsOut.push({ id: uid('frout'), userId, createdAt: todayISO() });
    }
    render();
    toast('Friend request sent', 'Recipient must accept before friendship is established.');
  } catch (err) {
    toast('Request failed', err.message || 'Could not send friend request', 'error');
  }
}

async function acceptFriendRequest(requestId, userId) {
  try {
    if (state.isBackendMode && requestId) {
      await socialService.acceptFriendRequest(requestId);
      await loadSocialData();
    } else if (userId) {
      state.social.friends.push(userId);
      state.social.friendRequestsIn = state.social.friendRequestsIn.filter(r => r.userId !== userId);
    }
    render();
    toast('Friend request accepted', 'Friendship established.');
  } catch (err) {
    toast('Action failed', err.message || 'Could not accept friend request', 'error');
  }
}

async function declineFriendRequest(requestId, userId) {
  try {
    if (state.isBackendMode && requestId) {
      await socialService.declineFriendRequest(requestId);
      await loadSocialData();
    } else if (userId) {
      state.social.friendRequestsIn = state.social.friendRequestsIn.filter(r => r.userId !== userId);
    }
    render();
    toast('Request declined', 'Friend request was declined.');
  } catch (err) {
    toast('Action failed', err.message || 'Could not decline friend request', 'error');
  }
}

async function cancelFriendRequest(requestId, userId) {
  try {
    if (state.isBackendMode && requestId) {
      await socialService.cancelFriendRequest(requestId);
      await loadSocialData();
    } else if (userId) {
      state.social.friendRequestsOut = state.social.friendRequestsOut.filter(r => r.userId !== userId);
    }
    render();
    toast('Request cancelled', 'Pending friend request was removed.');
  } catch (err) {
    toast('Action failed', err.message || 'Could not cancel friend request', 'error');
  }
}

async function removeFriend(userId) {
  if (!userId) return;
  if (!window.confirm('Remove this person from your friends list?')) return;
  try {
    if (state.isBackendMode) {
      await socialService.removeFriend(userId);
      await loadSocialData();
    } else {
      state.social.friends = state.social.friends.filter(id => id !== userId);
    }
    render();
    toast('Friend removed', 'Removed from friends list.');
  } catch (err) {
    toast('Remove failed', err.message || 'Could not remove friend', 'error');
  }
}

async function acceptGroupInvite(inviteId) {
  try {
    if (state.isBackendMode) {
      await socialService.acceptGroupInvitation(inviteId);
      await loadBackendData();
    }
    render();
    toast('Invitation accepted', 'Joined group successfully.');
  } catch (err) {
    toast('Action failed', err.message || 'Could not accept invitation', 'error');
  }
}

async function declineGroupInvite(inviteId) {
  try {
    if (state.isBackendMode) {
      await socialService.declineGroupInvitation(inviteId);
      await loadSocialData();
    }
    render();
    toast('Invitation declined', 'Group invitation was declined.');
  } catch (err) {
    toast('Action failed', err.message || 'Could not decline invitation', 'error');
  }
}

async function cancelGroupInvite(inviteId) {
  try {
    if (state.isBackendMode) {
      await socialService.cancelGroupInvitation(inviteId);
      await loadSocialData();
    }
    render();
    toast('Invitation cancelled', 'Pending group invitation was cancelled.');
  } catch (err) {
    toast('Action failed', err.message || 'Could not cancel invitation', 'error');
  }
}

async function rotateProfileQr() {
  try {
    if (state.isBackendMode) {
      const rotated = await settingsService.rotateProfileQr();
      state.social.profileQrData = rotated;
      state.profile.profileToken = rotated.token;
      render();
      toast('Token rotated', 'Previous QR token revoked; new token is active.');
    } else {
      toast('Token rotated', 'Demo token changed.');
    }
  } catch (err) {
    toast('Rotation failed', err.message || 'Could not rotate profile token', 'error');
  }
}

async function lookupProfileToken() {
  const input = $('#manual-profile-token');
  const token = (input?.value || '').trim();
  const resultDiv = $('#token-lookup-result');
  if (!token) return toast('Token required', 'Enter a profile token to look up.', 'error');

  try {
    if (resultDiv) resultDiv.innerHTML = '<p class="muted">Resolving public token…</p>';
    const res = await settingsService.resolveProfileToken(token);
    if (resultDiv) {
      resultDiv.innerHTML = `<div class="scan-result-card"><span class="avatar avatar-dev">${escapeHtml(res.initials || 'U')}</span><div><strong>${escapeHtml(res.displayName)}</strong><small>Public profile resolved · ${res.maskedMobile ? `Mobile: ${escapeHtml(res.maskedMobile)}` : 'Contacts private'}</small></div><button class="button button-primary button-small" data-action="send-friend-request" data-user-id="${res.id}">Add friend</button></div>`;
      hydrateIcons(resultDiv);
    }
  } catch (err) {
    if (resultDiv) {
      resultDiv.innerHTML = `<div class="settings-note" style="color:#c25042"><strong>Profile not found:</strong> ${escapeHtml(err.message || 'Token is unknown or has been revoked.')}</div>`;
    }
  }
}

// -----------------------------------------------------------------
// Global Event Delegation
// -----------------------------------------------------------------

document.body.addEventListener('click', async event => {
  const target = event.target.closest('[data-action], [data-page], [data-group-open], [data-activity-filter], [data-settings-section]');
  if (!target) return;

  const action = target.dataset.action;
  const page = target.dataset.page;
  const groupOpen = target.dataset.groupOpen;
  const activityFilter = target.dataset.activityFilter;
  const settingsSection = target.dataset.settingsSection;

  if (page) {
    setPage(page);
    return;
  }
  if (groupOpen) {
    selectGroup(groupOpen);
    return;
  }
  if (activityFilter) {
    state.activityFilter = activityFilter;
    render();
    return;
  }
  if (settingsSection) {
    state.settingsSection = settingsSection;
    render();
    return;
  }

  // Actions
  switch (action) {
    case 'toggle-sidebar':
      $('.sidebar')?.classList.toggle('mobile-open');
      break;
    case 'open-create-group':
      openModal('create-group');
      break;
    case 'open-add-member':
      openModal('add-member');
      break;
    case 'open-expense':
      openModal('expense');
      break;
    case 'edit-expense':
      openModal('expense', { id: target.dataset.id });
      break;
    case 'delete-expense':
      deleteExpense(target.dataset.id);
      break;
    case 'confirm-delete-expense':
      if (pendingConfirm) await pendingConfirm();
      pendingConfirm = null;
      closeModal();
      break;
    case 'open-settlement':
      openModal('settlement');
      break;
    case 'record-suggested':
      openModal('settlement', { from: target.dataset.from, to: target.dataset.to, amount: target.dataset.amount });
      break;
    case 'open-budget':
      openModal('budget');
      break;
    case 'open-settings':
      setPage('settings');
      break;
    case 'open-group-settings':
      state.groupSettingsId = state.selectedGroupId;
      setPage('group-settings');
      break;
    case 'back-to-group':
      setPage('group-detail');
      break;
    case 'close-modal':
      closeModal();
      break;
    case 'close-toast':
      target.closest('.toast')?.remove();
      break;
    case 'export-csv':
      await exportCsv();
      break;
    case 'export-settlements-csv':
      await exportSettlementsCsv();
      break;
    case 'friend-tab':
      state.social.activeTab = target.dataset.tab;
      render();
      break;
    case 'search-people':
      await searchPeople();
      break;
    case 'send-friend-request':
      await sendFriendRequest(target.dataset.userId);
      break;
    case 'accept-friend-request':
      await acceptFriendRequest(target.dataset.requestId, target.dataset.userId);
      break;
    case 'decline-friend-request':
      await declineFriendRequest(target.dataset.requestId, target.dataset.userId);
      break;
    case 'cancel-friend-request':
      await cancelFriendRequest(target.dataset.requestId, target.dataset.userId);
      break;
    case 'remove-friend':
      await removeFriend(target.dataset.userId);
      break;
    case 'accept-group-invite':
      await acceptGroupInvite(target.dataset.inviteId);
      break;
    case 'decline-group-invite':
      await declineGroupInvite(target.dataset.inviteId);
      break;
    case 'cancel-group-invite':
      await cancelGroupInvite(target.dataset.inviteId);
      break;
    case 'invite-user-to-group':
      openModal('invite-user-group', { userId: target.dataset.userId });
      break;
    case 'rotate-qr-token':
      await rotateProfileQr();
      break;
    case 'lookup-profile-token':
      await lookupProfileToken();
      break;
    case 'copy-profile-token':
      if (state.profile?.profileToken) {
        navigator.clipboard?.writeText(state.profile.profileToken);
        toast('Copied', 'Profile token copied to clipboard.');
      }
      break;
    case 'copy-profile-link': {
      const link = state.social.profileQrData?.profileLink || `${getApiBase()}/profile-tokens/${state.profile?.profileToken || ''}`;
      navigator.clipboard?.writeText(link);
      toast('Copied', 'Profile link copied to clipboard.');
      break;
    }
    case 'test-api': {
      const input = $('#settings-api-base');
      const statusEl = $('#api-status');
      const base = input ? input.value.trim() : getApiBase();
      if (statusEl) {
        statusEl.className = 'connection-status';
        statusEl.innerHTML = '<i></i><span>Testing health check…</span>';
      }
      try {
        const res = await testApiConnection(base);
        if (statusEl) {
          statusEl.className = 'connection-status connected';
          statusEl.innerHTML = `<i></i><span>Connected: ${escapeHtml(res.message)}</span>`;
        }
        toast('API Reachable', res.message, 'success');
      } catch (err) {
        if (statusEl) {
          statusEl.className = 'connection-status disconnected';
          statusEl.innerHTML = `<i></i><span>Unreachable: ${escapeHtml(err.message)}</span>`;
        }
        toast('Connection failed', err.message, 'error');
      }
      break;
    }
    case 'demo-logout':
      await authService.logout();
      window.location.replace('./login.html');
      break;
  }
});

// Form submission handler
document.body.addEventListener('submit', async event => {
  const form = event.target;
  if (form.id === 'modal-form') {
    event.preventDefault();
    clearFormError();
    const formType = form.dataset.form;
    switch (formType) {
      case 'create-group': return await submitGroup(form);
      case 'add-member': return await submitMember(form);
      case 'invite-user-group': return await submitInviteUserGroup(form);
      case 'expense': return await submitExpense(form);
      case 'settlement': return await submitSettlement(form);
      case 'budget': return await submitBudget(form);
    }
  }

  if (form.id === 'settings-profile-form') {
    event.preventDefault();
    const name = form.name?.value?.trim();
    const upiId = form.upi?.value?.trim();
    if (!name || name.length < 2) return toast('Name required', 'Enter at least 2 characters', 'error');
    try {
      if (state.isBackendMode) {
        await userService.updateProfile({ name, upiId });
        await loadBackendData();
      } else {
        state.profile.name = name;
        state.profile.upi = upiId;
      }
      render();
      toast('Profile saved', 'Your profile details have been updated.');
    } catch (err) {
      toast('Save failed', err.message || 'Could not update profile', 'error');
    }
  }

  if (form.id === 'settings-preferences-form') {
    event.preventDefault();
    const theme = form.theme?.value;
    const defaultSplit = form.defaultSplit?.value;
    const defaultCategory = form.defaultCategory?.value;
    try {
      if (state.isBackendMode) {
        await settingsService.updatePreferences({ theme, defaultSplit, defaultCategory });
      }
      state.preferences.theme = theme;
      state.preferences.defaultSplit = defaultSplit;
      state.preferences.defaultCategory = defaultCategory;
      render();
      toast('Preferences saved', 'Preferences updated successfully.');
    } catch (err) {
      toast('Save failed', err.message || 'Could not save preferences', 'error');
    }
  }

  if (form.id === 'settings-privacy-form') {
    event.preventDefault();
    const fd = new FormData(form);
    const byName = fd.has('byName');
    const byMobile = fd.has('byMobile');
    const byUpi = fd.has('byUpi');
    const showEmailToFriends = fd.has('showEmailToFriends');
    try {
      if (state.isBackendMode) {
        await settingsService.updatePrivacy({
          discoverableByName: byName,
          discoverableByMobile: byMobile,
          discoverableByUpi: byUpi,
          showEmailToFriends
        });
      }
      state.preferences.discoverability = { byName, byMobile, byUpi, showEmailToFriends };
      render();
      toast('Privacy saved', 'Discoverability settings updated on backend.');
    } catch (err) {
      toast('Save failed', err.message || 'Could not save privacy settings', 'error');
    }
  }

  if (form.id === 'group-settings-form') {
    event.preventDefault();
    const fd = new FormData(form);
    const groupId = state.groupSettingsId || state.selectedGroupId;
    const name = String(fd.get('name') || '').trim();
    const description = String(fd.get('description') || '').trim();
    const emoji = String(fd.get('emoji') || '👥');
    const budget = Number(fd.get('budget') || 0);

    if (name.length < 2) return toast('Name required', 'Enter at least 2 characters.', 'error');
    try {
      if (state.isBackendMode) {
        await groupService.updateGroup(groupId, { name, description, emoji });
        if (budget > 0) {
          await settingsService.updateGroupBudget(groupId, { amountPaise: paise(budget), period: 'MONTHLY' }).catch(() => {});
        }
        await loadGroupDetailsAndExpenses(groupId);
      }
      toast('Group saved', 'Group settings updated successfully.');
      setPage('group-detail');
    } catch (err) {
      toast('Save failed', err.message || 'Could not update group settings', 'error');
    }
  }
});

// Dynamic select & input listeners for modal updates
document.body.addEventListener('change', event => {
  const target = event.target;
  if (target.id === 'sim-group-select') {
    selectGroup(target.value, 'simulator');
  }
  if (target.id === 'settlement-group-select') {
    selectGroup(target.value, 'settlements');
  }
  if (target.id === 'budget-group-select') {
    selectGroup(target.value, 'budget');
  }
  if (target.id === 'expense-group-filter') {
    render();
  }
  if (target.id === 'expense-group') {
    const newGroupId = target.value;
    const updateModalForGroup = (groupId) => {
      const grp = groupById(groupId);
      const payerSelect = $('#expense-payer');
      const participantGrid = $('#expense-participant-grid');
      if (payerSelect) {
        payerSelect.innerHTML = memberSelectOptions(groupId, grp?.members?.[0]);
      }
      if (participantGrid) {
        participantGrid.innerHTML = (grp?.members || []).map(id => {
          const p = person(id);
          const label = isCurrentMemberOrUser(id) ? `${p.name} (you)` : p.name;
          return `<label class="check-item"><input type="checkbox" name="participants" value="${id}" checked /><span>${escapeHtml(label)}</span></label>`;
        }).join('');
      }
      updateExpenseCustomShares();
    };
    if (state.isBackendMode) {
      loadGroupDetailsAndExpenses(newGroupId).then(() => updateModalForGroup(newGroupId));
    } else {
      updateModalForGroup(newGroupId);
    }
  }
  if (target.id === 'settlement-group') {
    const newGroupId = target.value;
    const updateModalForSettlement = (groupId) => {
      const grp = groupById(groupId);
      const fromSelect = $('#settlement-from');
      const toSelect = $('#settlement-to');
      if (fromSelect) fromSelect.innerHTML = memberSelectOptions(groupId, grp?.members?.[0]);
      if (toSelect) toSelect.innerHTML = memberSelectOptions(groupId, grp?.members?.find(id => id !== grp?.members?.[0]) || grp?.members?.[0]);
    };
    if (state.isBackendMode) {
      loadGroupDetailsAndExpenses(newGroupId).then(() => updateModalForSettlement(newGroupId));
    } else {
      updateModalForSettlement(newGroupId);
    }
  }
  if (target.id === 'member-type') {
    const isFriend = target.value === 'friend';
    $('#member-friend-wrap')?.toggleAttribute('hidden', !isFriend);
    $('#member-friend')?.toggleAttribute('disabled', !isFriend);
    $('#member-email-wrap')?.toggleAttribute('hidden', isFriend);
    $('#member-email')?.toggleAttribute('disabled', isFriend);
    const note = $('#member-invite-note');
    if (note) {
      note.innerHTML = isFriend
        ? '<strong>Direct add.</strong> Friends are added to the group immediately.'
        : '<strong>Pending invite.</strong> Non-friends receive an invitation they must accept.';
    }
  }
  if (target.id === 'expense-method' || target.name === 'participants' || target.id === 'expense-amount') {
    updateExpenseCustomShares();
  }
});

// Debounced search on typing
document.body.addEventListener('input', event => {
  if (event.target.id === 'people-search') {
    debounce(searchPeople, 350)();
  }
});

function render() {
  renderSidebar();
  const root = $('#page-content');
  const renderers = {
    overview: renderOverview,
    groups: renderGroups,
    friends: renderFriends,
    settings: renderSettings,
    'group-settings': renderGroupSettings,
    'group-detail': renderGroupDetail,
    expenses: renderExpenses,
    simulator: renderSimulator,
    settlements: renderSettlements,
    activity: renderActivity,
    budget: renderBudget
  };
  document.body.classList.toggle('theme-dark', state.preferences?.theme === 'dark');
  root.innerHTML = (renderers[state.activePage] || renderOverview)() + srOnlyStyle();
  hydrateIcons(document);
}

// -----------------------------------------------------------------
// Startup Authentication & Initialization Gate
// -----------------------------------------------------------------

async function initSession() {
  // 1. Check if real authentication token exists
  if (authService.hasToken()) {
    try {
      const me = await authService.getCurrentUser();
      if (me && me.id) {
        state.isBackendMode = true;
        await loadBackendData();
        render();
        return;
      }
    } catch (err) {
      console.warn('Session verification error:', err);
      await authService.logout();
      window.location.replace('./login.html');
      return;
    }
  }

  // 2. Check if a prototype demo session exists
  const demoSession = sessionStorage.getItem('spliz_demo_session') || localStorage.getItem('spliz_demo_session');
  if (demoSession) {
    state.isBackendMode = false;
    render();
    return;
  }

  // 3. Otherwise unauthenticated -> redirect to login
  window.location.replace('./login.html');
}

// Run initial gate
initSession();
