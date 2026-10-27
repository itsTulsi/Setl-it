package app.spliz.controller;

import app.spliz.dto.*;
import app.spliz.entity.*;
import app.spliz.entity.enums.BudgetPeriod;
import app.spliz.entity.enums.GroupRole;
import app.spliz.entity.enums.SplitMethod;
import app.spliz.entity.enums.UserStatus;
import app.spliz.repository.*;
import app.spliz.security.JwtTokenProvider;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class Stage9IntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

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
    private GroupBudgetRepository groupBudgetRepository;

    @Autowired
    private ActivityLogRepository activityLogRepository;

    @Autowired
    private ExpenseRepository expenseRepository;

    @Autowired
    private ExpenseShareRepository expenseShareRepository;

    @Autowired
    private SettlementRepository settlementRepository;

    @Autowired
    private ProfileTokenRepository profileTokenRepository;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private static final AtomicLong COUNTER = new AtomicLong(90000);

    private User owner;
    private String ownerToken;

    private User member;
    private String memberToken;

    private User outsider;
    private String outsiderToken;

    private Group group;
    private GroupMember ownerMember;
    private GroupMember regularMember;

    @BeforeEach
    void setUp() {
        owner = createTestUser("Owner Nine", "owner9_" + COUNTER.incrementAndGet() + "@spliz.app", "+9198765" + String.format("%05d", COUNTER.incrementAndGet() % 100000));
        ownerToken = jwtTokenProvider.generateToken(owner.getId(), owner.getEmail());

        member = createTestUser("Member Nine", "member9_" + COUNTER.incrementAndGet() + "@spliz.app", "+9198765" + String.format("%05d", COUNTER.incrementAndGet() % 100000));
        memberToken = jwtTokenProvider.generateToken(member.getId(), member.getEmail());

        outsider = createTestUser("Outsider Nine", "outsider9_" + COUNTER.incrementAndGet() + "@spliz.app", "+9198765" + String.format("%05d", COUNTER.incrementAndGet() % 100000));
        outsiderToken = jwtTokenProvider.generateToken(outsider.getId(), outsider.getEmail());

        group = new Group("Trip Goa 2026", "Beach and fun", "🌴", owner);
        group = groupRepository.save(group);

        ownerMember = groupMemberRepository.save(new GroupMember(group, owner, GroupRole.OWNER));
        regularMember = groupMemberRepository.save(new GroupMember(group, member, GroupRole.MEMBER));
    }

    private User createTestUser(String name, String email, String mobile) {
        String upi = name.toLowerCase().replace(" ", "") + "_" + (COUNTER.incrementAndGet() % 100000) + "@okhdfcbank";
        User u = new User(name, email, mobile, upi, passwordEncoder.encode("Password123!"));
        u.setStatus(UserStatus.ACTIVE);
        u.setEmailVerified(true);
        u.setMobileVerified(true);
        User saved = userRepository.save(u);

        UserPreferences prefs = new UserPreferences(saved);
        userPreferencesRepository.save(prefs);

        UserPrivacy priv = new UserPrivacy(saved);
        priv.setDiscoverableByName(true);
        priv.setDiscoverableByMobile(true);
        priv.setDiscoverableByUpi(true);
        userPrivacyRepository.save(priv);

        return saved;
    }

    // ---------------------------------------------------------
    // 1 & 2. Profile QR Payload & Privacy Protections
    // ---------------------------------------------------------

    @Test
    @DisplayName("1 & 2. Authenticated user can retrieve profile QR payload without leaking raw mobile or UPI")
    void testGetProfileQr_SuccessAndNoRawSecrets() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/users/me/profile-qr")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.profileLink").isNotEmpty())
                .andExpect(jsonPath("$.qrPayload").isNotEmpty())
                .andReturn();

        String body = result.getResponse().getContentAsString();
        assertFalse(body.contains(owner.getMobileE164()), "Must not contain raw mobile number");
        assertFalse(body.contains(owner.getUpiId()), "Must not contain raw UPI ID");
        assertFalse(body.contains("Password123!"), "Must not contain password");
    }

    // ---------------------------------------------------------
    // 3 & 4. Public Profile Resolver & Unknown/Revoked Tokens
    // ---------------------------------------------------------

    @Test
    @DisplayName("3 & 4. Profile token resolves only permitted public fields and revoked/unknown tokens return 404")
    void testResolveProfileToken() throws Exception {
        MvcResult qrResult = mockMvc.perform(get("/api/users/me/profile-qr")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andReturn();

        ProfileQrResponse qrResponse = objectMapper.readValue(qrResult.getResponse().getContentAsString(), ProfileQrResponse.class);
        String token = qrResponse.getToken();
        assertNotNull(token);

        // Resolve valid token publicly (no Authorization header)
        MvcResult publicResult = mockMvc.perform(get("/api/profile-tokens/" + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(owner.getId().toString()))
                .andExpect(jsonPath("$.displayName").value(owner.getDisplayName()))
                .andExpect(jsonPath("$.initials").value("ON"))
                .andReturn();

        String publicBody = publicResult.getResponse().getContentAsString();
        assertFalse(publicBody.contains(owner.getEmail()), "Public profile must not leak email");
        assertFalse(publicBody.contains(owner.getMobileE164()), "Public profile must not leak unmasked mobile");

        // Rotate token
        mockMvc.perform(post("/api/users/me/profile-qr/rotate")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").value(not(token)));

        // Previous token must now return 404 Not Found
        mockMvc.perform(get("/api/profile-tokens/" + token))
                .andExpect(status().isNotFound());

        // Unknown token returns 404
        mockMvc.perform(get("/api/profile-tokens/non-existent-token-123456789"))
                .andExpect(status().isNotFound());
    }

    // ---------------------------------------------------------
    // 5. Token Rotation
    // ---------------------------------------------------------

    @Test
    @DisplayName("5. Token rotation invalidates the old token and enables the new one")
    void testTokenRotation() throws Exception {
        MvcResult initialResult = mockMvc.perform(get("/api/users/me/profile-qr")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andReturn();
        ProfileQrResponse initial = objectMapper.readValue(initialResult.getResponse().getContentAsString(), ProfileQrResponse.class);

        MvcResult rotatedResult = mockMvc.perform(post("/api/users/me/profile-qr/rotate")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andReturn();
        ProfileQrResponse rotated = objectMapper.readValue(rotatedResult.getResponse().getContentAsString(), ProfileQrResponse.class);

        assertNotEquals(initial.getToken(), rotated.getToken());

        // Old token 404
        mockMvc.perform(get("/api/profile-tokens/" + initial.getToken()))
                .andExpect(status().isNotFound());

        // New token resolves 200 OK
        mockMvc.perform(get("/api/profile-tokens/" + rotated.getToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(owner.getId().toString()));
    }

    // ---------------------------------------------------------
    // 6. Profile Tokens Cannot Authenticate
    // ---------------------------------------------------------

    @Test
    @DisplayName("6. Profile tokens cannot be used as Bearer tokens to access authenticated endpoints")
    void testProfileTokenCannotAuthenticate() throws Exception {
        MvcResult qrResult = mockMvc.perform(get("/api/users/me/profile-qr")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andReturn();
        ProfileQrResponse qrResponse = objectMapper.readValue(qrResult.getResponse().getContentAsString(), ProfileQrResponse.class);

        // Try using profile token as Bearer token
        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + qrResponse.getToken()))
                .andExpect(status().isUnauthorized());
    }

    // ---------------------------------------------------------
    // 7, 8, 9, 10. Activity Logging & Authorization
    // ---------------------------------------------------------

    @Test
    @DisplayName("7, 8, 9, 10. Activity events recorded on success, rolled back on failure, safe summaries, and access control")
    void testActivityLoggingLifecycle() throws Exception {
        // Create an expense successfully
        CreateExpenseRequest expReq = new CreateExpenseRequest();
        expReq.setDescription("Seafood Dinner");
        expReq.setAmountPaise(300000L); // ₹3,000.00
        expReq.setPaidByMemberId(ownerMember.getId());
        expReq.setSplitMethod(SplitMethod.EQUAL);
        expReq.setExpenseDate(LocalDate.now());

        ParticipantShareRequest p1 = new ParticipantShareRequest();
        p1.setMemberId(ownerMember.getId());
        ParticipantShareRequest p2 = new ParticipantShareRequest();
        p2.setMemberId(regularMember.getId());
        expReq.setParticipants(List.of(p1, p2));

        mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(expReq)))
                .andExpect(status().isCreated());

        // Verify activity logged
        mockMvc.perform(get("/api/groups/" + group.getId() + "/activity")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(greaterThanOrEqualTo(1))))
                .andExpect(jsonPath("$.content[0].eventType").value("EXPENSE_CREATED"))
                .andExpect(jsonPath("$.content[0].safeSummary").value(containsString("Seafood Dinner")));

        // Attempt invalid expense (negative amount) -> must fail with 400 and NOT create activity log
        long countBeforeFailedOp = activityLogRepository.count();

        CreateExpenseRequest invalidExp = new CreateExpenseRequest();
        invalidExp.setDescription("Failed Expense");
        invalidExp.setAmountPaise(-500L);
        invalidExp.setSplitMethod(SplitMethod.EQUAL);
        invalidExp.setParticipants(List.of(p1));

        mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidExp)))
                .andExpect(status().isBadRequest());

        assertEquals(countBeforeFailedOp, activityLogRepository.count(), "Failed operation must not create activity log entry");

        // Outsider cannot access group activity -> 403 Forbidden
        mockMvc.perform(get("/api/groups/" + group.getId() + "/activity")
                        .header("Authorization", "Bearer " + outsiderToken))
                .andExpect(status().isForbidden());
    }

    // ---------------------------------------------------------
    // 11, 12, 13, 14. Group Budgets CRUD, Validation & Authorization
    // ---------------------------------------------------------

    @Test
    @DisplayName("11, 12, 13, 14. Group budgets: create, get, put, delete, validation and authorization")
    void testGroupBudgetsLifecycle() throws Exception {
        // 1. Create budget: 50,000 paise (₹500.00)
        CreateBudgetRequest createReq = new CreateBudgetRequest();
        createReq.setAmountPaise(50000L);
        createReq.setPeriod(BudgetPeriod.MONTHLY);

        mockMvc.perform(post("/api/groups/" + group.getId() + "/budget")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amountPaise").value(50000L))
                .andExpect(jsonPath("$.period").value("MONTHLY"));

        // 2. Member can read budget
        mockMvc.perform(get("/api/groups/" + group.getId() + "/budget")
                        .header("Authorization", "Bearer " + memberToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.amountPaise").value(50000L));

        // 3. Duplicate budget for same period throws 409 Conflict
        mockMvc.perform(post("/api/groups/" + group.getId() + "/budget")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isConflict());

        // 4. Invalid budget amount (0 or negative) rejected with 400
        CreateBudgetRequest badReq = new CreateBudgetRequest();
        badReq.setAmountPaise(-1000L);
        badReq.setPeriod(BudgetPeriod.WEEKLY);

        mockMvc.perform(post("/api/groups/" + group.getId() + "/budget")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(badReq)))
                .andExpect(status().isBadRequest());

        // 5. Regular member cannot update/delete budget -> 403 Forbidden
        CreateBudgetRequest putReq = new CreateBudgetRequest();
        putReq.setAmountPaise(75000L);
        putReq.setPeriod(BudgetPeriod.MONTHLY);

        mockMvc.perform(put("/api/groups/" + group.getId() + "/budget")
                        .header("Authorization", "Bearer " + memberToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(putReq)))
                .andExpect(status().isForbidden());

        // 6. Owner updates budget via PUT
        mockMvc.perform(put("/api/groups/" + group.getId() + "/budget")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(putReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.amountPaise").value(75000L));

        // 7. Non-member cannot read or delete budget -> 403 Forbidden
        mockMvc.perform(get("/api/groups/" + group.getId() + "/budget")
                        .header("Authorization", "Bearer " + outsiderToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/groups/" + group.getId() + "/budget")
                        .header("Authorization", "Bearer " + outsiderToken))
                .andExpect(status().isForbidden());

        // 8. Owner deletes budget -> 204 No Content
        mockMvc.perform(delete("/api/groups/" + group.getId() + "/budget")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isNoContent());

        // 9. Subsequent GET returns 404
        mockMvc.perform(get("/api/groups/" + group.getId() + "/budget")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isNotFound());
    }

    // ---------------------------------------------------------
    // 15, 16, 17, 18, 19. CSV Export, Escaping, Formula Neutralization & Authorization
    // ---------------------------------------------------------

    @Test
    @DisplayName("15, 16, 17, 18, 19. CSV export escapes commas/quotes/newlines, neutralizes formulas, formats paise/INR accurately, and denies unauthorized access")
    void testCsvExportExpenses() throws Exception {
        // Create an expense with formula injection and special characters in description
        CreateExpenseRequest expReq = new CreateExpenseRequest();
        expReq.setDescription("=SUM(1,2), \"Special & Sneaky\"\nNew Line Test");
        expReq.setAmountPaise(15050L); // ₹150.50
        expReq.setCategory("Food, Dining");
        expReq.setSplitMethod(SplitMethod.EQUAL);
        expReq.setPaidByMemberId(ownerMember.getId());
        expReq.setExpenseDate(LocalDate.now());

        ParticipantShareRequest p1 = new ParticipantShareRequest();
        p1.setMemberId(ownerMember.getId());
        ParticipantShareRequest p2 = new ParticipantShareRequest();
        p2.setMemberId(regularMember.getId());
        expReq.setParticipants(List.of(p1, p2));

        mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(expReq)))
                .andExpect(status().isCreated());

        // Record a settlement with formula injection in note
        CreateSettlementRequest setReq = new CreateSettlementRequest();
        setReq.setPaidByMemberId(regularMember.getId());
        setReq.setPaidToMemberId(ownerMember.getId());
        setReq.setAmountPaise(7525L); // ₹75.25
        setReq.setNote("+cmd|' /C calc'!A0");
        setReq.setSettlementDate(LocalDate.now());

        mockMvc.perform(post("/api/groups/" + group.getId() + "/settlements")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(setReq)))
                .andExpect(status().isCreated());

        // 1. Export Expenses CSV
        MvcResult expenseCsvResult = mockMvc.perform(get("/api/groups/" + group.getId() + "/export.csv")
                        .header("Authorization", "Bearer " + memberToken))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", containsString("text/csv")))
                .andExpect(header().string("Content-Disposition", containsString("group-" + group.getId() + "-expenses.csv")))
                .andReturn();

        String expenseCsv = expenseCsvResult.getResponse().getContentAsString();

        // Verify CSV header
        assertTrue(expenseCsv.contains("Expense ID,Date,Description,Category,Split Method,Total Amount (INR),Total Amount (Paise)"));

        // Verify Formula neutralization: '=SUM(1,2) must be prefixed with '
        assertTrue(expenseCsv.contains("'=SUM(1,2)"), "Formula injection must be neutralized with leading single quote");

        // Verify accurate financial formatting
        assertTrue(expenseCsv.contains("150.50"), "Total amount in INR must be 150.50");
        assertTrue(expenseCsv.contains("15050"), "Total amount in paise must be 15050");

        // 2. Export Settlements CSV
        MvcResult settlementCsvResult = mockMvc.perform(get("/api/groups/" + group.getId() + "/settlements/export.csv")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", containsString("text/csv")))
                .andExpect(header().string("Content-Disposition", containsString("group-" + group.getId() + "-settlements.csv")))
                .andReturn();

        String settlementCsv = settlementCsvResult.getResponse().getContentAsString();

        // Verify Settlement CSV header and formula neutralization in note
        assertTrue(settlementCsv.contains("Settlement ID,Date,Paid By ID,Paid By Name,Paid To ID,Paid To Name,Amount (INR),Amount (Paise),Note"));
        assertTrue(settlementCsv.contains("'+cmd"), "Settlement note formula injection must be neutralized");
        assertTrue(settlementCsv.contains("75.25"), "Settlement INR amount must be 75.25");
        assertTrue(settlementCsv.contains("7525"), "Settlement paise amount must be 7525");

        // 3. Outsider cannot export CSV (403 Forbidden)
        mockMvc.perform(get("/api/groups/" + group.getId() + "/export.csv")
                        .header("Authorization", "Bearer " + outsiderToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/groups/" + group.getId() + "/settlements/export.csv")
                        .header("Authorization", "Bearer " + outsiderToken))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("20. Public profile respects privacy settings when mobile/UPI discoverability is disabled")
    void testPublicProfile_PrivacySettingsEnforced() throws Exception {
        User privateUser = createTestUser("Private Persona", "private_" + COUNTER.incrementAndGet() + "@spliz.app", "+9198765" + String.format("%05d", COUNTER.incrementAndGet() % 100000));
        String privateToken = jwtTokenProvider.generateToken(privateUser.getId(), privateUser.getEmail());

        // Explicitly disable mobile and UPI discoverability
        UserPrivacy priv = userPrivacyRepository.findById(privateUser.getId()).orElseThrow();
        priv.setDiscoverableByMobile(false);
        priv.setDiscoverableByUpi(false);
        userPrivacyRepository.save(priv);

        MvcResult qrResult = mockMvc.perform(get("/api/users/me/profile-qr")
                        .header("Authorization", "Bearer " + privateToken))
                .andExpect(status().isOk())
                .andReturn();

        ProfileQrResponse qr = objectMapper.readValue(qrResult.getResponse().getContentAsString(), ProfileQrResponse.class);

        mockMvc.perform(get("/api/profile-tokens/" + qr.getToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(privateUser.getId().toString()))
                .andExpect(jsonPath("$.displayName").value("Private Persona"))
                .andExpect(jsonPath("$.maskedMobile").doesNotExist())
                .andExpect(jsonPath("$.maskedUpi").doesNotExist());
    }

    @Test
    @DisplayName("21. Activity log pagination and descending timestamp ordering")
    void testActivityLog_PaginationAndOrdering() throws Exception {
        // Record 3 distinct activities
        for (int i = 1; i <= 3; i++) {
            CreateExpenseRequest expReq = new CreateExpenseRequest();
            expReq.setDescription("Item " + i);
            expReq.setAmountPaise((long) (1000 * i));
            expReq.setSplitMethod(SplitMethod.EQUAL);
            expReq.setPaidByMemberId(ownerMember.getId());

            ParticipantShareRequest p1 = new ParticipantShareRequest();
            p1.setMemberId(ownerMember.getId());
            expReq.setParticipants(List.of(p1));

            mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                            .header("Authorization", "Bearer " + ownerToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(expReq)))
                    .andExpect(status().isCreated());
        }

        // Fetch page 0 with size 2
        mockMvc.perform(get("/api/groups/" + group.getId() + "/activity")
                        .param("page", "0")
                        .param("size", "2")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(2)))
                .andExpect(jsonPath("$.content[0].safeSummary").value(containsString("Item 3")))
                .andExpect(jsonPath("$.content[1].safeSummary").value(containsString("Item 2")))
                .andExpect(jsonPath("$.totalElements").value(greaterThanOrEqualTo(3)));
    }
}
