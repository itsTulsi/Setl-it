export type SplitMethod = 'EQUAL' | 'EXACT' | 'PERCENTAGE' | 'BY_SHARES';
export type GroupRole = 'OWNER' | 'ADMIN' | 'MEMBER';
export type UserStatus = 'ACTIVE' | 'INVITED' | 'DISABLED';
export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED' | 'EXPIRED';
export type FriendRequestStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';
export type BudgetPeriod = 'MONTHLY' | 'WEEKLY' | 'TOTAL';

export interface User {
  id: string;
  name: string;
  displayName?: string;
  email: string;
  mobile?: string;
  mobileE164?: string;
  mobileMasked?: string;
  upiId?: string;
  upiMasked?: string;
  emailVerified?: boolean;
  mobileVerified?: boolean;
  status?: UserStatus;
  initials?: string;
  token?: string;
}

export interface UserPreferences {
  theme?: string;
  dateFormat?: string;
  defaultSplitMethod?: SplitMethod;
  defaultCategory?: string;
  defaultGroupId?: string | null;
  notifyExpenseChanges?: boolean;
  notifySettlements?: boolean;
  notifyFriendRequests?: boolean;
  notifyGroupInvitations?: boolean;
  notifyBudgetAlerts?: boolean;
  notifyEmailDigest?: boolean;
  updatedAt?: string;
}

export interface UserPrivacy {
  discoverableByName?: boolean;
  discoverableByMobile?: boolean;
  discoverableByUpi?: boolean;
  friendsCanSeeEmail?: boolean;
  showEmailToFriends?: boolean;
  updatedAt?: string;
}

export interface GroupMember {
  id: string;
  userId: string;
  name: string;
  displayName?: string;
  email?: string;
  role: GroupRole;
  joinedAt?: string;
  leftAt?: string | null;
  pendingInvite?: boolean;
  invitationId?: string;
  invitationStatus?: InvitationStatus;
}

export interface Group {
  id: string;
  name: string;
  description?: string;
  emoji: string;
  currentUserRole?: GroupRole;
  memberCount?: number;
  members?: GroupMember[];
  createdAt?: string;
  updatedAt?: string;
  archivedAt?: string | null;
}

export interface ExpenseShare {
  id?: string;
  memberId: string;
  userId?: string;
  displayName?: string;
  sharePaise: number;
  percentageBasisPoints?: number | null;
  basisPoints?: number | null;
}

export interface Expense {
  id: string;
  groupId: string;
  description: string;
  category: string;
  amountPaise: number;
  splitMethod: SplitMethod;
  paidByMemberId: string;
  paidByUserId?: string;
  paidByName?: string;
  createdById?: string;
  createdByName?: string;
  expenseDate: string;
  createdAt?: string;
  updatedAt?: string;
  shares?: ExpenseShare[];
  participants?: ExpenseShare[];
}

export interface Balance {
  memberId: string;
  userId?: string;
  memberName?: string;
  displayName?: string;
  netBalancePaise: number;
}

export interface SettlementSuggestion {
  fromMemberId: string;
  fromUserId?: string;
  fromName: string;
  fromDisplayName?: string;
  toMemberId: string;
  toUserId?: string;
  toName: string;
  toDisplayName?: string;
  amountPaise: number;
  toUpiId?: string;
}

export interface Settlement {
  id: string;
  groupId: string;
  paidByMemberId: string;
  paidToMemberId: string;
  paidByName?: string;
  paidToName?: string;
  amountPaise: number;
  settlementDate: string;
  note?: string;
  recordedByUserId?: string;
  createdAt?: string;
}

export interface Friend {
  id: string;
  userId?: string;
  name: string;
  displayName?: string;
  initials: string;
  avatarUrl?: string | null;
  email?: string | null;
  mobile?: string;
  maskedMobile?: string;
  upiId?: string;
  maskedUpi?: string;
  friendsSince?: string;
  since?: string;
}

export interface FriendRequest {
  id: string;
  senderId?: string;
  senderUserId?: string;
  senderName: string;
  recipientId?: string;
  recipientUserId?: string;
  recipientName: string;
  status: FriendRequestStatus;
  createdAt: string;
  respondedAt?: string | null;
}

export interface GroupInvitation {
  id: string;
  groupId: string;
  groupName: string;
  groupEmoji: string;
  inviterId?: string;
  inviterUserId?: string;
  inviterName: string;
  inviteeId?: string;
  inviteeUserId?: string;
  inviteeName: string;
  status: InvitationStatus;
  createdAt: string;
  expiresAt: string;
  respondedAt?: string | null;
}

export interface ActivityLog {
  id: string;
  groupId?: string;
  groupName?: string;
  actorId?: string;
  actorName?: string;
  actorDisplayName?: string;
  eventType: string;
  entityType?: string;
  entityId?: string;
  description: string;
  safeSummary?: string;
  createdAt: string;
}

export interface GroupBudget {
  groupId: string;
  amountPaise: number;
  period: BudgetPeriod;
  updatedAt?: string;
}

export interface ProfileQr {
  token: string;
  qrPayload: string;
  profileLink?: string;
  publicProfileUrl?: string;
  createdAt?: string;
  expiresAt?: string;
}

export interface DiscoveredUser {
  id: string;
  displayName: string;
  initials: string;
  avatarUrl?: string;
  email?: string;
  maskedMobile?: string;
  maskedUpi?: string;
  friendshipStatus?: 'NONE' | 'PENDING_SENT' | 'PENDING_RECEIVED' | 'FRIENDS' | string;
  isFriend?: boolean;
  hasPendingRequest?: boolean;
}
