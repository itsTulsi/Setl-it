package app.spliz.repository;

import app.spliz.entity.*;
import app.spliz.entity.enums.*;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class RepositoryIntegrationTest {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserPreferencesRepository userPreferencesRepository;

    @Autowired
    private UserPrivacyRepository userPrivacyRepository;

    @Autowired
    private GroupRepository groupRepository;

    @Autowired
    private GroupMemberRepository groupMemberRepository;

    @Autowired
    private ExpenseRepository expenseRepository;

    @Autowired
    private ExpenseShareRepository expenseShareRepository;

    @Autowired
    private SettlementRepository settlementRepository;

    @Autowired
    private GroupBudgetRepository groupBudgetRepository;

    @Autowired
    private FriendRequestRepository friendRequestRepository;

    @Autowired
    private GroupInvitationRepository groupInvitationRepository;

    @Autowired
    private OtpChallengeRepository otpChallengeRepository;

    @Autowired
    private EmailVerificationTokenRepository emailVerificationTokenRepository;

    @Autowired
    private PasswordResetTokenRepository passwordResetTokenRepository;

    @Autowired
    private ActivityLogRepository activityLogRepository;

    @Test
    @DisplayName("Should persist and retrieve user with 1:1 preferences and privacy")
    void testUserAndSettingsPersistence() {
        String uniqueSuffix = UUID.randomUUID().toString().substring(0, 8);
        User user = new User("Alice Tester", "alice_" + uniqueSuffix + "@example.com",
                "+9198765" + uniqueSuffix.substring(0, 5), "alice_" + uniqueSuffix + "@upi", "hashed_password");
        User savedUser = userRepository.save(user);

        assertNotNull(savedUser.getId());
        assertNotNull(savedUser.getCreatedAt());

        // Preferences
        UserPreferences prefs = new UserPreferences(savedUser);
        prefs.setTheme("dark");
        prefs.setDefaultSplitMethod(SplitMethod.EXACT);
        UserPreferences savedPrefs = userPreferencesRepository.save(prefs);
        assertEquals(savedUser.getId(), savedPrefs.getUserId());

        // Privacy
        UserPrivacy privacy = new UserPrivacy(savedUser);
        privacy.setDiscoverableByName(true);
        UserPrivacy savedPrivacy = userPrivacyRepository.save(privacy);
        assertEquals(savedUser.getId(), savedPrivacy.getUserId());

        // Lookup
        Optional<User> found = userRepository.findByEmail(savedUser.getEmail());
        assertTrue(found.isPresent());
        assertEquals("Alice Tester", found.get().getDisplayName());
    }

    @Test
    @DisplayName("Should persist group, members, expenses and integer paise shares with BigDecimal helpers")
    void testGroupExpenseAndSettlementFlow() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User owner = userRepository.save(new User("Owner", "owner_" + suffix + "@test.com",
                "+9191000" + suffix.substring(0, 5), "owner_" + suffix + "@upi", "hash"));
        User memberUser = userRepository.save(new User("Member", "member_" + suffix + "@test.com",
                "+9192000" + suffix.substring(0, 5), "member_" + suffix + "@upi", "hash"));

        // Create Group
        Group group = new Group("Goa Trip", "Shared expenses", "🏖️", owner);
        Group savedGroup = groupRepository.save(group);
        assertNotNull(savedGroup.getId());

        // Create Group Members
        GroupMember ownerMember = groupMemberRepository.save(new GroupMember(savedGroup, owner, GroupRole.OWNER));
        GroupMember secondMember = groupMemberRepository.save(new GroupMember(savedGroup, memberUser, GroupRole.MEMBER));

        assertEquals(2, groupMemberRepository.findByGroup_Id(savedGroup.getId()).size());

        // Create Expense: ₹900.50 = 90050 paise
        Expense expense = new Expense(savedGroup, owner, ownerMember, "Dinner at beach",
                90050L, LocalDate.now(), SplitMethod.EQUAL);
        Expense savedExpense = expenseRepository.save(expense);
        assertNotNull(savedExpense.getId());

        // Test BigDecimal rupee helper: 90050 paise -> 900.50 rupees
        assertEquals(new BigDecimal("900.50"), savedExpense.getAmountInRupees());

        // Expense Shares
        ExpenseShare share1 = new ExpenseShare(savedExpense, ownerMember, 45025L);
        ExpenseShare share2 = new ExpenseShare(savedExpense, secondMember, 45025L);
        expenseShareRepository.saveAll(List.of(share1, share2));

        assertEquals(new BigDecimal("450.25"), share1.getShareInRupees());
        List<ExpenseShare> shares = expenseShareRepository.findByExpense_Id(savedExpense.getId());
        assertEquals(2, shares.size());
        assertEquals(90050L, shares.stream().mapToLong(ExpenseShare::getSharePaise).sum());

        // Settlement: Member pays Owner ₹450.25
        Settlement settlement = new Settlement(savedGroup, secondMember, ownerMember,
                45025L, LocalDate.now(), owner);
        Settlement savedSettlement = settlementRepository.save(settlement);
        assertNotNull(savedSettlement.getId());
        assertEquals(new BigDecimal("450.25"), savedSettlement.getAmountInRupees());

        // Budget
        GroupBudget budget = new GroupBudget(savedGroup, 5000000L, BudgetPeriod.MONTHLY, owner);
        GroupBudget savedBudget = groupBudgetRepository.save(budget);
        assertEquals(new BigDecimal("50000.00"), savedBudget.getAmountInRupees());

        // Activity Log
        ActivityLog log = new ActivityLog(savedGroup, owner, "EXPENSE_CREATED", "EXPENSE",
                savedExpense.getId(), "Dinner added for ₹900.50");
        ActivityLog savedLog = activityLogRepository.save(log);
        assertNotNull(savedLog.getId());
    }

    @Test
    @DisplayName("Should persist friend requests, group invitations, OTP challenges and security tokens")
    void testSocialAndSecurityEntities() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User userA = userRepository.save(new User("User A", "usera_" + suffix + "@test.com",
                "+9193000" + suffix.substring(0, 5), "usera_" + suffix + "@upi", "hash"));
        User userB = userRepository.save(new User("User B", "userb_" + suffix + "@test.com",
                "+9194000" + suffix.substring(0, 5), "userb_" + suffix + "@upi", "hash"));

        // Friend Request
        FriendRequest request = new FriendRequest(userA, userB);
        FriendRequest savedRequest = friendRequestRepository.save(request);
        assertNotNull(savedRequest.getId());
        assertEquals(FriendRequestStatus.PENDING, savedRequest.getStatus());

        // Group Invitation
        Group group = groupRepository.save(new Group("Weekend", null, null, userA));
        GroupInvitation invite = new GroupInvitation(group, userA, userB, Instant.now().plus(7, ChronoUnit.DAYS));
        GroupInvitation savedInvite = groupInvitationRepository.save(invite);
        assertNotNull(savedInvite.getId());

        // OTP Challenge
        OtpChallenge otp = new OtpChallenge(userA.getMobileE164(), OtpPurpose.LOGIN, "hashed_otp_verifier",
                Instant.now().plus(5, ChronoUnit.MINUTES));
        OtpChallenge savedOtp = otpChallengeRepository.save(otp);
        assertNotNull(savedOtp.getId());
        assertEquals(3, savedOtp.getMaxAttempts());

        // Email Verification Token
        EmailVerificationToken emailToken = new EmailVerificationToken(userA, "email_token_hash",
                Instant.now().plus(24, ChronoUnit.HOURS));
        EmailVerificationToken savedEmailToken = emailVerificationTokenRepository.save(emailToken);
        assertNotNull(savedEmailToken.getId());

        // Password Reset Token
        PasswordResetToken resetToken = new PasswordResetToken(userA, "reset_token_hash",
                Instant.now().plus(1, ChronoUnit.HOURS));
        PasswordResetToken savedResetToken = passwordResetTokenRepository.save(resetToken);
        assertNotNull(savedResetToken.getId());
    }
}
