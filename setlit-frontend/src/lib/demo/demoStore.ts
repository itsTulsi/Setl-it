import {
  ActivityLog,
  Balance,
  DiscoveredUser,
  Expense,
  ExpenseShare,
  Friend,
  FriendRequest,
  Group,
  GroupBudget,
  GroupInvitation,
  GroupMember,
  GroupRole,
  ProfileQr,
  Settlement,
  SettlementSuggestion,
  SplitMethod,
  UserPreferences,
  UserPrivacy,
} from '../../types';
import { getStoredToken } from '../api/client';
import { localIsoDate } from '../formatters';

const DEMO_FLAG_KEY = 'setlit_demo_session';
const DEMO_STORE_KEY = 'setlit_demo_store_v1';

export interface DemoInviteLink {
  code: string;
  groupId: string;
  createdAt: string;
}

export interface DemoReminder {
  id: string;
  groupId: string;
  fromUserId: string;
  toUserId: string;
  message: string;
  amountPaise: number;
  createdAt: string;
}

interface DemoState {
  groups: Group[];
  archivedGroups: Group[];
  membersByGroup: Record<string, (GroupMember & { upiId?: string })[]>;
  expensesByGroup: Record<string, Expense[]>;
  settlementsByGroup: Record<string, Settlement[]>;
  budgetsByGroup: Record<string, GroupBudget>;
  activities: ActivityLog[];
  friends: Friend[];
  incomingFriendRequests: FriendRequest[];
  outgoingFriendRequests: FriendRequest[];
  incomingGroupInvitations: GroupInvitation[];
  outgoingGroupInvitations: GroupInvitation[];
  inviteLinks: Record<string, DemoInviteLink>;
  reminders: DemoReminder[];
  profileQr: ProfileQr;
  preferences: UserPreferences;
  privacy: UserPrivacy;
  directory: DiscoveredUser[];
}

export function isDemoSessionActive(): boolean {
  if (typeof sessionStorage === 'undefined') return false;
  return Boolean(sessionStorage.getItem(DEMO_FLAG_KEY)) && !getStoredToken();
}

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return localIsoDate(d);
}

function isoTimestampDaysAgo(days: number, hoursOffset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(d.getHours() - hoursOffset);
  return d.toISOString();
}

function createInitialState(): DemoState {
  const aliceId = 'usr_demo_alice';
  const rohanId = 'usr_demo_rohan';
  const priyaId = 'usr_demo_priya';
  const kabirId = 'usr_demo_kabir';
  const snehaId = 'usr_demo_sneha';

  const grpGoa: Group = {
    id: 'grp_demo_goa',
    name: 'Goa Weekend',
    description: 'Beaches, scooter rentals, and coastal shacks.',
    emoji: '🏖️',
    currentUserRole: 'OWNER',
    memberCount: 4,
    createdAt: isoTimestampDaysAgo(14),
  };

  const grpFlat: Group = {
    id: 'grp_demo_flat',
    name: 'Flat 402',
    description: 'Monthly groceries, internet, and electricity bills.',
    emoji: '🏠',
    currentUserRole: 'ADMIN',
    memberCount: 3,
    createdAt: isoTimestampDaysAgo(45),
  };

  const grpOffice: Group = {
    id: 'grp_demo_office',
    name: 'Office Chai & Lunch',
    description: 'Quick weekday team lunches and snacks.',
    emoji: '🍛',
    currentUserRole: 'MEMBER',
    memberCount: 3,
    createdAt: isoTimestampDaysAgo(10),
  };

  const membersByGroup: DemoState['membersByGroup'] = {
    [grpGoa.id]: [
      { id: 'mem_g_alice', userId: aliceId, name: 'Alice Wonder', displayName: 'Alice Wonder', role: 'OWNER', upiId: 'demo@setlit', joinedAt: isoTimestampDaysAgo(14) },
      { id: 'mem_g_rohan', userId: rohanId, name: 'Rohan Mehta', displayName: 'Rohan Mehta', role: 'ADMIN', upiId: 'rohan.mehta@okicici', joinedAt: isoTimestampDaysAgo(14) },
      { id: 'mem_g_priya', userId: priyaId, name: 'Priya Nair', displayName: 'Priya Nair', role: 'MEMBER', upiId: 'priyanair@okhdfcbank', joinedAt: isoTimestampDaysAgo(13) },
      { id: 'mem_g_kabir', userId: kabirId, name: 'Kabir Sharma', displayName: 'Kabir Sharma', role: 'MEMBER', upiId: 'kabir.sharma@ybl', joinedAt: isoTimestampDaysAgo(12) },
    ],
    [grpFlat.id]: [
      { id: 'mem_f_alice', userId: aliceId, name: 'Alice Wonder', displayName: 'Alice Wonder', role: 'ADMIN', upiId: 'demo@setlit', joinedAt: isoTimestampDaysAgo(45) },
      { id: 'mem_f_priya', userId: priyaId, name: 'Priya Nair', displayName: 'Priya Nair', role: 'OWNER', upiId: 'priyanair@okhdfcbank', joinedAt: isoTimestampDaysAgo(45) },
      { id: 'mem_f_sneha', userId: snehaId, name: 'Sneha Rao', displayName: 'Sneha Rao', role: 'MEMBER', upiId: 'sneharao@oksbi', joinedAt: isoTimestampDaysAgo(40) },
    ],
    [grpOffice.id]: [
      { id: 'mem_o_alice', userId: aliceId, name: 'Alice Wonder', displayName: 'Alice Wonder', role: 'MEMBER', upiId: 'demo@setlit', joinedAt: isoTimestampDaysAgo(10) },
      { id: 'mem_o_rohan', userId: rohanId, name: 'Rohan Mehta', displayName: 'Rohan Mehta', role: 'OWNER', upiId: 'rohan.mehta@okicici', joinedAt: isoTimestampDaysAgo(10) },
      { id: 'mem_o_kabir', userId: kabirId, name: 'Kabir Sharma', displayName: 'Kabir Sharma', role: 'MEMBER', upiId: 'kabir.sharma@ybl', joinedAt: isoTimestampDaysAgo(9) },
    ],
  };

  const expensesByGroup: DemoState['expensesByGroup'] = {
    [grpGoa.id]: [
      {
        id: 'exp_demo_1',
        groupId: grpGoa.id,
        description: 'Beachfront Villa Booking (2 nights)',
        category: 'Stay',
        amountPaise: 1200000,
        splitMethod: 'EQUAL',
        paidByMemberId: 'mem_g_alice',
        paidByUserId: aliceId,
        paidByName: 'Alice Wonder',
        createdById: aliceId,
        createdByName: 'Alice Wonder',
        expenseDate: isoDaysAgo(4),
        createdAt: isoTimestampDaysAgo(4),
        shares: [
          { memberId: 'mem_g_alice', userId: aliceId, displayName: 'Alice Wonder', sharePaise: 300000 },
          { memberId: 'mem_g_rohan', userId: rohanId, displayName: 'Rohan Mehta', sharePaise: 300000 },
          { memberId: 'mem_g_priya', userId: priyaId, displayName: 'Priya Nair', sharePaise: 300000 },
          { memberId: 'mem_g_kabir', userId: kabirId, displayName: 'Kabir Sharma', sharePaise: 300000 },
        ],
      },
      {
        id: 'exp_demo_2',
        groupId: grpGoa.id,
        description: 'Scooter Rentals & Fuel',
        category: 'Transport',
        amountPaise: 240000,
        splitMethod: 'EQUAL',
        paidByMemberId: 'mem_g_rohan',
        paidByUserId: rohanId,
        paidByName: 'Rohan Mehta',
        createdById: rohanId,
        createdByName: 'Rohan Mehta',
        expenseDate: isoDaysAgo(2),
        createdAt: isoTimestampDaysAgo(2),
        shares: [
          { memberId: 'mem_g_alice', userId: aliceId, displayName: 'Alice Wonder', sharePaise: 60000 },
          { memberId: 'mem_g_rohan', userId: rohanId, displayName: 'Rohan Mehta', sharePaise: 60000 },
          { memberId: 'mem_g_priya', userId: priyaId, displayName: 'Priya Nair', sharePaise: 60000 },
          { memberId: 'mem_g_kabir', userId: kabirId, displayName: 'Kabir Sharma', sharePaise: 60000 },
        ],
      },
      {
        id: 'exp_demo_3',
        groupId: grpGoa.id,
        description: 'Dinner at Fisherman’s Wharf',
        category: 'Food',
        amountPaise: 360000,
        splitMethod: 'EQUAL',
        paidByMemberId: 'mem_g_priya',
        paidByUserId: priyaId,
        paidByName: 'Priya Nair',
        createdById: priyaId,
        createdByName: 'Priya Nair',
        expenseDate: isoDaysAgo(1),
        createdAt: isoTimestampDaysAgo(1),
        shares: [
          { memberId: 'mem_g_alice', userId: aliceId, displayName: 'Alice Wonder', sharePaise: 90000 },
          { memberId: 'mem_g_rohan', userId: rohanId, displayName: 'Rohan Mehta', sharePaise: 90000 },
          { memberId: 'mem_g_priya', userId: priyaId, displayName: 'Priya Nair', sharePaise: 90000 },
          { memberId: 'mem_g_kabir', userId: kabirId, displayName: 'Kabir Sharma', sharePaise: 90000 },
        ],
      },
    ],
    [grpFlat.id]: [
      {
        id: 'exp_demo_4',
        groupId: grpFlat.id,
        description: 'Monthly Wi-Fi & Electricity',
        category: 'Essentials',
        amountPaise: 330000,
        splitMethod: 'EQUAL',
        paidByMemberId: 'mem_f_priya',
        paidByUserId: priyaId,
        paidByName: 'Priya Nair',
        createdById: priyaId,
        createdByName: 'Priya Nair',
        expenseDate: isoDaysAgo(3),
        createdAt: isoTimestampDaysAgo(3),
        shares: [
          { memberId: 'mem_f_alice', userId: aliceId, displayName: 'Alice Wonder', sharePaise: 110000 },
          { memberId: 'mem_f_priya', userId: priyaId, displayName: 'Priya Nair', sharePaise: 110000 },
          { memberId: 'mem_f_sneha', userId: snehaId, displayName: 'Sneha Rao', sharePaise: 110000 },
        ],
      },
      {
        id: 'exp_demo_5',
        groupId: grpFlat.id,
        description: 'Weekly BigBasket Groceries',
        category: 'Groceries',
        amountPaise: 210000,
        splitMethod: 'EXACT',
        paidByMemberId: 'mem_f_alice',
        paidByUserId: aliceId,
        paidByName: 'Alice Wonder',
        createdById: aliceId,
        createdByName: 'Alice Wonder',
        expenseDate: isoDaysAgo(0),
        createdAt: isoTimestampDaysAgo(0, 3),
        shares: [
          { memberId: 'mem_f_alice', userId: aliceId, displayName: 'Alice Wonder', sharePaise: 70000 },
          { memberId: 'mem_f_priya', userId: priyaId, displayName: 'Priya Nair', sharePaise: 80000 },
          { memberId: 'mem_f_sneha', userId: snehaId, displayName: 'Sneha Rao', sharePaise: 60000 },
        ],
      },
    ],
    [grpOffice.id]: [
      {
        id: 'exp_demo_6',
        groupId: grpOffice.id,
        description: 'Friday Team Thali Lunch',
        category: 'Food',
        amountPaise: 135000,
        splitMethod: 'EQUAL',
        paidByMemberId: 'mem_o_rohan',
        paidByUserId: rohanId,
        paidByName: 'Rohan Mehta',
        createdById: rohanId,
        createdByName: 'Rohan Mehta',
        expenseDate: isoDaysAgo(0),
        createdAt: isoTimestampDaysAgo(0, 1),
        shares: [
          { memberId: 'mem_o_alice', userId: aliceId, displayName: 'Alice Wonder', sharePaise: 45000 },
          { memberId: 'mem_o_rohan', userId: rohanId, displayName: 'Rohan Mehta', sharePaise: 45000 },
          { memberId: 'mem_o_kabir', userId: kabirId, displayName: 'Kabir Sharma', sharePaise: 45000 },
        ],
      },
    ],
  };

  const settlementsByGroup: DemoState['settlementsByGroup'] = {
    [grpGoa.id]: [
      {
        id: 'stl_demo_1',
        groupId: grpGoa.id,
        paidByMemberId: 'mem_g_rohan',
        paidToMemberId: 'mem_g_alice',
        paidByName: 'Rohan Mehta',
        paidToName: 'Alice Wonder',
        amountPaise: 150000,
        settlementDate: isoDaysAgo(1),
        note: 'Advance villa share via GPay',
        recordedByUserId: rohanId,
        createdAt: isoTimestampDaysAgo(1),
      },
    ],
    [grpFlat.id]: [],
    [grpOffice.id]: [],
  };

  const budgetsByGroup: DemoState['budgetsByGroup'] = {
    [grpGoa.id]: { groupId: grpGoa.id, amountPaise: 2500000, period: 'TOTAL' },
    [grpFlat.id]: { groupId: grpFlat.id, amountPaise: 1000000, period: 'MONTHLY' },
    [grpOffice.id]: { groupId: grpOffice.id, amountPaise: 300000, period: 'WEEKLY' },
  };

  const friends: Friend[] = [
    { id: rohanId, userId: rohanId, name: 'Rohan Mehta', displayName: 'Rohan Mehta', initials: 'RM', upiId: 'rohan.mehta@okicici', maskedUpi: 'r***a@okicici', friendsSince: isoDaysAgo(60) },
    { id: priyaId, userId: priyaId, name: 'Priya Nair', displayName: 'Priya Nair', initials: 'PN', upiId: 'priyanair@okhdfcbank', maskedUpi: 'p***r@okhdfcbank', friendsSince: isoDaysAgo(48) },
    { id: kabirId, userId: kabirId, name: 'Kabir Sharma', displayName: 'Kabir Sharma', initials: 'KS', upiId: 'kabir.sharma@ybl', maskedUpi: 'k***a@ybl', friendsSince: isoDaysAgo(22) },
    { id: snehaId, userId: snehaId, name: 'Sneha Rao', displayName: 'Sneha Rao', initials: 'SR', upiId: 'sneharao@oksbi', maskedUpi: 's***o@oksbi', friendsSince: isoDaysAgo(35) },
  ];

  const activities: ActivityLog[] = [
    {
      id: 'act_demo_1',
      groupId: grpOffice.id,
      groupName: grpOffice.name,
      actorId: rohanId,
      actorName: 'Rohan Mehta',
      eventType: 'EXPENSE_CREATED',
      description: 'Rohan Mehta added "Friday Team Thali Lunch" (₹1,350.00) in Office Chai & Lunch',
      createdAt: isoTimestampDaysAgo(0, 1),
    },
    {
      id: 'act_demo_2',
      groupId: grpFlat.id,
      groupName: grpFlat.name,
      actorId: aliceId,
      actorName: 'Alice Wonder',
      eventType: 'EXPENSE_CREATED',
      description: 'Alice Wonder added "Weekly BigBasket Groceries" (₹2,100.00) in Flat 402',
      createdAt: isoTimestampDaysAgo(0, 3),
    },
    {
      id: 'act_demo_3',
      groupId: grpGoa.id,
      groupName: grpGoa.name,
      actorId: rohanId,
      actorName: 'Rohan Mehta',
      eventType: 'SETTLEMENT_CREATED',
      description: 'Rohan Mehta recorded a ₹1,500.00 payment to Alice Wonder in Goa Weekend',
      createdAt: isoTimestampDaysAgo(1, 2),
    },
    {
      id: 'act_demo_4',
      groupId: grpGoa.id,
      groupName: grpGoa.name,
      actorId: priyaId,
      actorName: 'Priya Nair',
      eventType: 'EXPENSE_CREATED',
      description: 'Priya Nair added "Dinner at Fisherman’s Wharf" (₹3,600.00) in Goa Weekend',
      createdAt: isoTimestampDaysAgo(1, 5),
    },
  ];

  const incomingFriendRequests: FriendRequest[] = [
    {
      id: 'fr_demo_1',
      senderId: 'usr_demo_vikram',
      senderUserId: 'usr_demo_vikram',
      senderName: 'Vikram Joshi',
      recipientId: aliceId,
      recipientName: 'Alice Wonder',
      status: 'PENDING',
      createdAt: isoTimestampDaysAgo(1, 4),
    },
  ];

  const incomingGroupInvitations: GroupInvitation[] = [
    {
      id: 'inv_demo_1',
      groupId: 'grp_demo_coorg',
      groupName: 'Coorg Coffee Drive',
      groupEmoji: '☕',
      inviterUserId: kabirId,
      inviterName: 'Kabir Sharma',
      inviteeUserId: aliceId,
      inviteeName: 'Alice Wonder',
      status: 'PENDING',
      createdAt: isoTimestampDaysAgo(0, 6),
      expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
    },
  ];

  return {
    groups: [grpGoa, grpFlat, grpOffice],
    archivedGroups: [],
    membersByGroup,
    expensesByGroup,
    settlementsByGroup,
    budgetsByGroup,
    activities,
    friends,
    incomingFriendRequests,
    outgoingFriendRequests: [],
    incomingGroupInvitations,
    outgoingGroupInvitations: [],
    inviteLinks: {
      [grpGoa.id]: { code: 'GOA-DEMO-42', groupId: grpGoa.id, createdAt: isoTimestampDaysAgo(10) },
      [grpFlat.id]: { code: 'FLAT-402-JOIN', groupId: grpFlat.id, createdAt: isoTimestampDaysAgo(20) },
      [grpOffice.id]: { code: 'LUNCH-CLUB-09', groupId: grpOffice.id, createdAt: isoTimestampDaysAgo(5) },
    },
    reminders: [],
    profileQr: {
      token: 'setlit_demo_qr_alice_v1',
      qrUrl: `${typeof window !== 'undefined' ? window.location.origin : ''}/friends?tab=qr&token=setlit_demo_qr_alice_v1`,
      generatedAt: isoTimestampDaysAgo(5),
    },
    preferences: {
      theme: 'light',
      dateFormat: 'DD MMM YYYY',
      defaultSplitMethod: 'EQUAL',
      notifyExpenseChanges: true,
      notifySettlements: true,
      notifyFriendRequests: true,
      notifyGroupInvitations: true,
      notifyBudgetAlerts: true,
      notifyEmailDigest: false,
    },
    privacy: {
      discoverableByName: true,
      discoverableByMobile: false,
      discoverableByUpi: false,
      showEmailToFriends: false,
    },
    directory: [
      { id: 'usr_demo_vikram', name: 'Vikram Joshi', displayName: 'Vikram Joshi', initials: 'VJ', maskedMobile: '+91 98*** **102', maskedUpi: 'vikram@okaxis' },
      { id: 'usr_demo_ananya', name: 'Ananya Verma', displayName: 'Ananya Verma', initials: 'AV', maskedMobile: '+91 97*** **841', maskedUpi: 'ananya@ybl' },
      { id: rohanId, name: 'Rohan Mehta', displayName: 'Rohan Mehta', initials: 'RM', maskedMobile: '+91 99*** **211', maskedUpi: 'r***a@okicici' },
      { id: priyaId, name: 'Priya Nair', displayName: 'Priya Nair', initials: 'PN', maskedMobile: '+91 98*** **455', maskedUpi: 'p***r@okhdfcbank' },
    ],
  };
}

function loadState(): DemoState {
  try {
    const raw = sessionStorage.getItem(DEMO_STORE_KEY);
    if (raw) {
      return JSON.parse(raw) as DemoState;
    }
  } catch {
    // fallback to clean seed
  }
  const seeded = createInitialState();
  saveState(seeded);
  return seeded;
}

function saveState(state: DemoState): void {
  try {
    sessionStorage.setItem(DEMO_STORE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota
  }
}

export function computeDemoShares(
  totalPaise: number,
  splitMethod: SplitMethod,
  participants: { memberId: string; sharePaise?: number; percentageBasisPoints?: number; shareUnits?: number }[],
  members: GroupMember[]
): ExpenseShare[] {
  const memberById = new Map(members.map((m) => [m.id, m]));
  if (participants.length === 0) return [];

  if (splitMethod === 'EXACT') {
    return participants.map((p) => {
      const m = memberById.get(p.memberId);
      return {
        memberId: p.memberId,
        userId: m?.userId,
        displayName: m?.name || m?.displayName || 'Member',
        sharePaise: p.sharePaise || 0,
      };
    });
  }

  if (splitMethod === 'PERCENTAGE') {
    const shares: ExpenseShare[] = [];
    let allocated = 0;
    participants.forEach((p, idx) => {
      const m = memberById.get(p.memberId);
      const bps = p.percentageBasisPoints || 0;
      const amt = idx === participants.length - 1 ? totalPaise - allocated : Math.round((totalPaise * bps) / 10000);
      allocated += amt;
      shares.push({
        memberId: p.memberId,
        userId: m?.userId,
        displayName: m?.name || m?.displayName || 'Member',
        sharePaise: amt,
        percentageBasisPoints: bps,
      });
    });
    return shares;
  }

  if (splitMethod === 'BY_SHARES') {
    const totalUnits = participants.reduce((s, p) => s + Math.max(1, p.shareUnits || 1), 0);
    let allocated = 0;
    return participants.map((p, idx) => {
      const m = memberById.get(p.memberId);
      const units = Math.max(1, p.shareUnits || 1);
      const amt = idx === participants.length - 1 ? totalPaise - allocated : Math.floor((totalPaise * units) / totalUnits);
      allocated += amt;
      return {
        memberId: p.memberId,
        userId: m?.userId,
        displayName: m?.name || m?.displayName || 'Member',
        sharePaise: amt,
        shareUnits: units,
      };
    });
  }

  // EQUAL
  const base = Math.floor(totalPaise / participants.length);
  const rem = totalPaise % participants.length;
  return participants.map((p, idx) => {
    const m = memberById.get(p.memberId);
    return {
      memberId: p.memberId,
      userId: m?.userId,
      displayName: m?.name || m?.displayName || 'Member',
      sharePaise: base + (idx < rem ? 1 : 0),
    };
  });
}

function computeGroupBalances(state: DemoState, groupId: string): Balance[] {
  const members = state.membersByGroup[groupId] || [];
  const expenses = state.expensesByGroup[groupId] || [];
  const settlements = state.settlementsByGroup[groupId] || [];

  const netByMember: Record<string, number> = {};
  members.forEach((m) => {
    netByMember[m.id] = 0;
  });

  for (const exp of expenses) {
    netByMember[exp.paidByMemberId] = (netByMember[exp.paidByMemberId] || 0) + (exp.amountPaise || 0);
    for (const share of exp.shares || []) {
      netByMember[share.memberId] = (netByMember[share.memberId] || 0) - (share.sharePaise || 0);
    }
  }

  for (const stl of settlements) {
    netByMember[stl.paidByMemberId] = (netByMember[stl.paidByMemberId] || 0) + (stl.amountPaise || 0);
    netByMember[stl.paidToMemberId] = (netByMember[stl.paidToMemberId] || 0) - (stl.amountPaise || 0);
  }

  return members.map((m) => ({
    memberId: m.id,
    userId: m.userId,
    memberName: m.name,
    displayName: m.displayName || m.name,
    netBalancePaise: netByMember[m.id] || 0,
  }));
}

function computeSuggestions(state: DemoState, groupId: string): SettlementSuggestion[] {
  const members = state.membersByGroup[groupId] || [];
  const memberMap = new Map(members.map((m) => [m.id, m]));
  const balances = computeGroupBalances(state, groupId);

  const debtors = balances
    .filter((b) => b.netBalancePaise < 0)
    .map((b) => ({ memberId: b.memberId, amount: Math.abs(b.netBalancePaise) }))
    .sort((a, b) => b.amount - a.amount);

  const creditors = balances
    .filter((b) => b.netBalancePaise > 0)
    .map((b) => ({ memberId: b.memberId, amount: b.netBalancePaise }))
    .sort((a, b) => b.amount - a.amount);

  const suggestions: SettlementSuggestion[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i];
    const c = creditors[j];
    const settleAmt = Math.min(d.amount, c.amount);
    if (settleAmt > 0) {
      const fromM = memberMap.get(d.memberId);
      const toM = memberMap.get(c.memberId);
      suggestions.push({
        fromMemberId: d.memberId,
        fromUserId: fromM?.userId,
        fromName: fromM?.name || 'Member',
        fromDisplayName: fromM?.name || 'Member',
        toMemberId: c.memberId,
        toUserId: toM?.userId,
        toName: toM?.name || 'Member',
        toDisplayName: toM?.name || 'Member',
        amountPaise: settleAmt,
        toUpiId: toM?.upiId,
      });
    }
    d.amount -= settleAmt;
    c.amount -= settleAmt;
    if (d.amount === 0) i++;
    if (c.amount === 0) j++;
  }
  return suggestions;
}

export const demoStore = {
  listGroups: (): Group[] => loadState().groups,
  listArchivedGroups: (): Group[] => loadState().archivedGroups,
  getGroup: (groupId: string): Group => {
    const s = loadState();
    const found = s.groups.find((g) => g.id === groupId);
    if (!found) throw new Error('Group not found');
    return found;
  },
  createGroup: (payload: { name: string; description?: string; emoji?: string }): Group => {
    const s = loadState();
    const id = `grp_demo_${Date.now()}`;
    const newGroup: Group = {
      id,
      name: payload.name,
      description: payload.description,
      emoji: payload.emoji || '👥',
      currentUserRole: 'OWNER',
      memberCount: 1,
      createdAt: new Date().toISOString(),
    };
    s.groups.unshift(newGroup);
    s.membersByGroup[id] = [
      { id: `mem_${Date.now()}`, userId: 'usr_demo_alice', name: 'Alice Wonder', displayName: 'Alice Wonder', role: 'OWNER', upiId: 'demo@setlit', joinedAt: new Date().toISOString() },
    ];
    s.expensesByGroup[id] = [];
    s.settlementsByGroup[id] = [];
    s.inviteLinks[id] = { code: `${payload.name.slice(0, 4).toUpperCase().replace(/[^A-Z0-9]/g, 'GRP')}-${Math.floor(100 + Math.random() * 900)}`, groupId: id, createdAt: new Date().toISOString() };
    s.activities.unshift({
      id: `act_${Date.now()}`,
      groupId: id,
      groupName: newGroup.name,
      actorId: 'usr_demo_alice',
      actorName: 'Alice Wonder',
      eventType: 'GROUP_CREATED',
      description: `Alice Wonder created group "${newGroup.name}"`,
      createdAt: new Date().toISOString(),
    });
    saveState(s);
    return newGroup;
  },
  updateGroup: (groupId: string, payload: { name?: string; description?: string; emoji?: string }): Group => {
    const s = loadState();
    const idx = s.groups.findIndex((g) => g.id === groupId);
    if (idx === -1) throw new Error('Group not found');
    s.groups[idx] = { ...s.groups[idx], ...payload };
    saveState(s);
    return s.groups[idx];
  },
  archiveGroup: (groupId: string): void => {
    const s = loadState();
    const grp = s.groups.find((g) => g.id === groupId);
    if (grp) {
      s.groups = s.groups.filter((g) => g.id !== groupId);
      s.archivedGroups.unshift({ ...grp, archivedAt: new Date().toISOString() });
      saveState(s);
    }
  },
  restoreGroup: (groupId: string): Group => {
    const s = loadState();
    const grp = s.archivedGroups.find((g) => g.id === groupId);
    if (!grp) throw new Error('Archived group not found');
    s.archivedGroups = s.archivedGroups.filter((g) => g.id !== groupId);
    const restored = { ...grp, archivedAt: null };
    s.groups.unshift(restored);
    saveState(s);
    return restored;
  },
  getMembers: (groupId: string): GroupMember[] => loadState().membersByGroup[groupId] || [],
  addMember: (groupId: string, payload: { userId?: string; email?: string; role?: GroupRole }): GroupMember => {
    const s = loadState();
    const list = s.membersByGroup[groupId] || [];
    if (payload.userId) {
      const friend = s.friends.find((f) => f.id === payload.userId || f.userId === payload.userId);
      const added: GroupMember & { upiId?: string } = {
        id: `mem_${Date.now()}`,
        userId: payload.userId,
        name: friend?.name || 'New Member',
        displayName: friend?.displayName || friend?.name || 'New Member',
        role: payload.role || 'MEMBER',
        upiId: friend?.upiId,
        joinedAt: new Date().toISOString(),
      };
      s.membersByGroup[groupId] = [...list, added];
      const grp = s.groups.find((g) => g.id === groupId);
      if (grp) grp.memberCount = s.membersByGroup[groupId].length;
      saveState(s);
      return added;
    }
    const pending: GroupMember = {
      id: `inv_${Date.now()}`,
      userId: '',
      name: payload.email || 'Invited user',
      displayName: payload.email || 'Invited user',
      email: payload.email,
      role: payload.role || 'MEMBER',
      pendingInvite: true,
      invitationId: `inv_${Date.now()}`,
      invitationStatus: 'PENDING',
    };
    s.outgoingGroupInvitations.unshift({
      id: pending.invitationId!,
      groupId,
      groupName: s.groups.find((g) => g.id === groupId)?.name || 'Group',
      groupEmoji: s.groups.find((g) => g.id === groupId)?.emoji || '👥',
      inviterName: 'Alice Wonder',
      inviteeName: payload.email || 'Invited user',
      status: 'PENDING',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
    });
    saveState(s);
    return pending;
  },
  removeMember: (groupId: string, memberId: string): void => {
    const s = loadState();
    const list = s.membersByGroup[groupId] || [];
    const target = list.find((m) => m.id === memberId);
    s.membersByGroup[groupId] = list.filter((m) => m.id !== memberId);
    if (target?.userId === 'usr_demo_alice') {
      s.groups = s.groups.filter((g) => g.id !== groupId);
    } else {
      const grp = s.groups.find((g) => g.id === groupId);
      if (grp) grp.memberCount = s.membersByGroup[groupId].length;
    }
    saveState(s);
  },
  updateMemberRole: (groupId: string, memberId: string, role: GroupRole): GroupMember => {
    const s = loadState();
    const list = s.membersByGroup[groupId] || [];
    const m = list.find((x) => x.id === memberId);
    if (!m) throw new Error('Member not found');
    m.role = role;
    saveState(s);
    return m;
  },
  getInviteLink: (groupId: string): DemoInviteLink => {
    const s = loadState();
    if (!s.inviteLinks[groupId]) {
      s.inviteLinks[groupId] = {
        code: `SETLIT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        groupId,
        createdAt: new Date().toISOString(),
      };
      saveState(s);
    }
    return s.inviteLinks[groupId];
  },
  joinByInviteCode: (code: string): Group => {
    const s = loadState();
    const match = Object.values(s.inviteLinks).find((l) => l.code.toLowerCase() === code.trim().toLowerCase());
    if (!match) throw new Error('Invite link is invalid or expired.');
    const grp = s.groups.find((g) => g.id === match.groupId);
    if (!grp) throw new Error('Group not found');
    return grp;
  },
  getGroupExpenses: (groupId: string): Expense[] => loadState().expensesByGroup[groupId] || [],
  getExpense: (groupId: string, expenseId: string): Expense => {
    const found = (loadState().expensesByGroup[groupId] || []).find((e) => e.id === expenseId);
    if (!found) throw new Error('Expense not found');
    return found;
  },
  createExpense: (groupId: string, payload: any): Expense => {
    const s = loadState();
    const members = s.membersByGroup[groupId] || [];
    const payer = members.find((m) => m.id === payload.paidByMemberId);
    const exp: Expense = {
      id: `exp_${Date.now()}`,
      groupId,
      description: payload.description,
      category: payload.category,
      amountPaise: payload.amountPaise,
      splitMethod: payload.splitMethod,
      paidByMemberId: payload.paidByMemberId,
      paidByUserId: payer?.userId || 'usr_demo_alice',
      paidByName: payer?.name || 'Alice Wonder',
      createdById: 'usr_demo_alice',
      createdByName: 'Alice Wonder',
      expenseDate: payload.expenseDate,
      createdAt: new Date().toISOString(),
      shares: computeDemoShares(payload.amountPaise, payload.splitMethod, payload.participants || [], members),
    };
    s.expensesByGroup[groupId] = [exp, ...(s.expensesByGroup[groupId] || [])];
    s.activities.unshift({
      id: `act_${Date.now()}`,
      groupId,
      groupName: s.groups.find((g) => g.id === groupId)?.name,
      actorId: 'usr_demo_alice',
      actorName: 'Alice Wonder',
      eventType: 'EXPENSE_CREATED',
      description: `Alice Wonder added "${exp.description}"`,
      createdAt: new Date().toISOString(),
    });
    saveState(s);
    return exp;
  },
  updateExpense: (groupId: string, expenseId: string, payload: any): Expense => {
    const s = loadState();
    const list = s.expensesByGroup[groupId] || [];
    const idx = list.findIndex((e) => e.id === expenseId);
    if (idx === -1) throw new Error('Expense not found');
    const members = s.membersByGroup[groupId] || [];
    const existing = list[idx];
    const nextAmount = payload.amountPaise ?? existing.amountPaise;
    const nextMethod = payload.splitMethod ?? existing.splitMethod;
    const payer = members.find((m) => m.id === (payload.paidByMemberId || existing.paidByMemberId));
    const updated: Expense = {
      ...existing,
      ...payload,
      paidByUserId: payer?.userId || existing.paidByUserId,
      paidByName: payer?.name || existing.paidByName,
      updatedAt: new Date().toISOString(),
      shares: payload.participants
        ? computeDemoShares(nextAmount, nextMethod, payload.participants, members)
        : existing.shares,
    };
    list[idx] = updated;
    s.expensesByGroup[groupId] = list;
    saveState(s);
    return updated;
  },
  deleteExpense: (groupId: string, expenseId: string): void => {
    const s = loadState();
    s.expensesByGroup[groupId] = (s.expensesByGroup[groupId] || []).filter((e) => e.id !== expenseId);
    saveState(s);
  },
  getBalances: (groupId: string): Balance[] => computeGroupBalances(loadState(), groupId),
  getSettlementSuggestions: (groupId: string): SettlementSuggestion[] => computeSuggestions(loadState(), groupId),
  getGroupSettlements: (groupId: string): Settlement[] => loadState().settlementsByGroup[groupId] || [],
  recordSettlement: (groupId: string, payload: any): Settlement => {
    const s = loadState();
    const members = s.membersByGroup[groupId] || [];
    const fromM = members.find((m) => m.id === payload.paidByMemberId);
    const toM = members.find((m) => m.id === payload.paidToMemberId);
    const stl: Settlement = {
      id: `stl_${Date.now()}`,
      groupId,
      paidByMemberId: payload.paidByMemberId,
      paidToMemberId: payload.paidToMemberId,
      paidByName: fromM?.name || 'Member',
      paidToName: toM?.name || 'Member',
      amountPaise: payload.amountPaise,
      settlementDate: payload.settlementDate,
      note: payload.note,
      recordedByUserId: 'usr_demo_alice',
      createdAt: new Date().toISOString(),
    };
    s.settlementsByGroup[groupId] = [stl, ...(s.settlementsByGroup[groupId] || [])];
    s.activities.unshift({
      id: `act_${Date.now()}`,
      groupId,
      groupName: s.groups.find((g) => g.id === groupId)?.name,
      actorId: 'usr_demo_alice',
      actorName: 'Alice Wonder',
      eventType: 'SETTLEMENT_CREATED',
      description: `${stl.paidByName} paid ${stl.paidToName} ₹${(stl.amountPaise / 100).toFixed(2)}`,
      createdAt: new Date().toISOString(),
    });
    saveState(s);
    return stl;
  },
  getGroupBudget: (groupId: string): GroupBudget | null => loadState().budgetsByGroup[groupId] || null,
  setGroupBudget: (groupId: string, payload: GroupBudget): GroupBudget => {
    const s = loadState();
    s.budgetsByGroup[groupId] = { ...payload, groupId };
    saveState(s);
    return s.budgetsByGroup[groupId];
  },
  deleteGroupBudget: (groupId: string): void => {
    const s = loadState();
    delete s.budgetsByGroup[groupId];
    saveState(s);
  },
  getUserActivity: (groupIds?: string[]): ActivityLog[] => {
    const s = loadState();
    if (!groupIds || groupIds.length === 0) return s.activities;
    return s.activities.filter((a) => !a.groupId || groupIds.includes(a.groupId));
  },
  getGroupActivity: (groupId: string): ActivityLog[] =>
    loadState().activities.filter((a) => a.groupId === groupId),
  getFriends: (): Friend[] => loadState().friends,
  getFriendRequests: (dir: 'incoming' | 'outgoing'): FriendRequest[] =>
    dir === 'incoming' ? loadState().incomingFriendRequests : loadState().outgoingFriendRequests,
  sendFriendRequest: (recipientUserId: string): FriendRequest => {
    const s = loadState();
    const u = s.directory.find((d) => d.id === recipientUserId);
    const req: FriendRequest = {
      id: `fr_${Date.now()}`,
      senderId: 'usr_demo_alice',
      senderName: 'Alice Wonder',
      recipientId: recipientUserId,
      recipientName: u?.name || 'User',
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };
    s.outgoingFriendRequests.unshift(req);
    saveState(s);
    return req;
  },
  acceptFriendRequest: (requestId: string): FriendRequest => {
    const s = loadState();
    const req = s.incomingFriendRequests.find((r) => r.id === requestId);
    if (!req) throw new Error('Request not found');
    req.status = 'ACCEPTED';
    s.incomingFriendRequests = s.incomingFriendRequests.filter((r) => r.id !== requestId);
    if (req.senderId) {
      s.friends.push({
        id: req.senderId,
        userId: req.senderId,
        name: req.senderName,
        displayName: req.senderName,
        initials: req.senderName.slice(0, 2).toUpperCase(),
        friendsSince: localIsoDate(),
      });
    }
    saveState(s);
    return req;
  },
  declineFriendRequest: (requestId: string): FriendRequest => {
    const s = loadState();
    const req = s.incomingFriendRequests.find((r) => r.id === requestId);
    if (!req) throw new Error('Request not found');
    s.incomingFriendRequests = s.incomingFriendRequests.filter((r) => r.id !== requestId);
    saveState(s);
    return { ...req, status: 'DECLINED' };
  },
  cancelFriendRequest: (requestId: string): void => {
    const s = loadState();
    s.outgoingFriendRequests = s.outgoingFriendRequests.filter((r) => r.id !== requestId);
    saveState(s);
  },
  removeFriend: (friendUserId: string): void => {
    const s = loadState();
    s.friends = s.friends.filter((f) => f.id !== friendUserId && f.userId !== friendUserId);
    saveState(s);
  },
  searchUsers: (query: string): DiscoveredUser[] => {
    const q = query.trim().toLowerCase();
    return loadState().directory.filter((d) =>
      (d.name || d.displayName).toLowerCase().includes(q) || (d.maskedUpi || '').toLowerCase().includes(q)
    );
  },
  getProfileQr: (): ProfileQr => loadState().profileQr,
  rotateProfileQr: (): ProfileQr => {
    const s = loadState();
    const token = `setlit_demo_qr_${Math.random().toString(36).slice(2, 10)}`;
    s.profileQr = {
      token,
      qrUrl: `${typeof window !== 'undefined' ? window.location.origin : ''}/friends?tab=qr&token=${token}`,
      generatedAt: new Date().toISOString(),
    };
    saveState(s);
    return s.profileQr;
  },
  resolveProfileToken: (token: string): DiscoveredUser => {
    const u = loadState().directory[0];
    if (!token.trim()) throw new Error('Invalid token');
    return u;
  },
  getGroupInvitations: (groupId: string): GroupInvitation[] =>
    loadState().outgoingGroupInvitations.filter((i) => i.groupId === groupId),
  getUserInvitations: (dir: 'incoming' | 'outgoing'): GroupInvitation[] =>
    dir === 'incoming' ? loadState().incomingGroupInvitations : loadState().outgoingGroupInvitations,
  acceptInvitation: (invId: string): GroupInvitation => {
    const s = loadState();
    const inv = s.incomingGroupInvitations.find((i) => i.id === invId);
    if (!inv) throw new Error('Invitation not found');
    s.incomingGroupInvitations = s.incomingGroupInvitations.filter((i) => i.id !== invId);
    if (!s.groups.some((g) => g.id === inv.groupId)) {
      const grp: Group = {
        id: inv.groupId,
        name: inv.groupName,
        emoji: inv.groupEmoji,
        currentUserRole: 'MEMBER',
        memberCount: 2,
      };
      s.groups.push(grp);
      s.membersByGroup[grp.id] = [
        { id: `mem_${Date.now()}_1`, userId: 'usr_demo_alice', name: 'Alice Wonder', displayName: 'Alice Wonder', role: 'MEMBER', upiId: 'demo@setlit' },
        { id: `mem_${Date.now()}_2`, userId: inv.inviterUserId || 'usr_demo_kabir', name: inv.inviterName, displayName: inv.inviterName, role: 'OWNER', upiId: 'kabir.sharma@ybl' },
      ];
      s.expensesByGroup[grp.id] = [];
      s.settlementsByGroup[grp.id] = [];
    }
    saveState(s);
    return { ...inv, status: 'ACCEPTED' };
  },
  declineInvitation: (invId: string): GroupInvitation => {
    const s = loadState();
    const inv = s.incomingGroupInvitations.find((i) => i.id === invId);
    if (!inv) throw new Error('Invitation not found');
    s.incomingGroupInvitations = s.incomingGroupInvitations.filter((i) => i.id !== invId);
    saveState(s);
    return { ...inv, status: 'DECLINED' };
  },
  cancelInvitation: (invId: string): void => {
    const s = loadState();
    s.outgoingGroupInvitations = s.outgoingGroupInvitations.filter((i) => i.id !== invId);
    saveState(s);
  },
  getPreferences: (): UserPreferences => loadState().preferences,
  updatePreferences: (payload: Partial<UserPreferences>): UserPreferences => {
    const s = loadState();
    s.preferences = { ...s.preferences, ...payload, updatedAt: new Date().toISOString() };
    saveState(s);
    return s.preferences;
  },
  getPrivacy: (): UserPrivacy => loadState().privacy,
  updatePrivacy: (payload: Partial<UserPrivacy>): UserPrivacy => {
    const s = loadState();
    s.privacy = { ...s.privacy, ...payload, updatedAt: new Date().toISOString() };
    saveState(s);
    return s.privacy;
  },
  sendReminder: (payload: { groupId: string; toUserId: string; toName: string; amountPaise: number; message?: string }) => {
    const s = loadState();
    const reminder: DemoReminder = {
      id: `rem_${Date.now()}`,
      groupId: payload.groupId,
      fromUserId: 'usr_demo_alice',
      toUserId: payload.toUserId,
      amountPaise: payload.amountPaise,
      message: payload.message || `Friendly reminder: ₹${(payload.amountPaise / 100).toFixed(2)} pending in ${s.groups.find((g) => g.id === payload.groupId)?.name || 'group'}.`,
      createdAt: new Date().toISOString(),
    };
    s.reminders.unshift(reminder);
    s.activities.unshift({
      id: `act_${Date.now()}`,
      groupId: payload.groupId,
      groupName: s.groups.find((g) => g.id === payload.groupId)?.name,
      actorId: 'usr_demo_alice',
      actorName: 'Alice Wonder',
      eventType: 'REMINDER_SENT',
      description: `Sent payment reminder of ₹${(payload.amountPaise / 100).toFixed(2)} to ${payload.toName}`,
      createdAt: new Date().toISOString(),
    });
    saveState(s);
    return reminder;
  },
};
