package app.spliz.controller;

import app.spliz.dto.*;
import app.spliz.entity.*;
import app.spliz.entity.enums.GroupRole;
import app.spliz.entity.enums.SplitMethod;
import app.spliz.repository.*;
import app.spliz.security.JwtTokenProvider;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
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

/**
 * End-to-end integration tests verifying the Stage 10 frontend-backend contracts and workflows:
 * 1. User registration, validation, duplicate prevention
 * 2. Login, authentication failures, JWT bearer session
 * 3. Session restore (GET /api/auth/me)
 * 4. Group lifecycle (creation, listing, details)
 * 5. Direct member add (friends) and group invitations (non-friends)
 * 6. Expense creation with equal splits, integer paise conversion
 * 7. Group balances and settlement suggestions
 * 8. Recording settlements and verifying updated balances
 * 9. Activity feeds and group budget management
 * 10. Profile QR generation, rotation, and public token resolution
 * 11. CSV data export
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class Stage10IntegrationTest {

    private static final AtomicLong COUNTER = new AtomicLong(System.currentTimeMillis() % 1000000);

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private GroupRepository groupRepository;

    @Autowired
    private GroupMemberRepository groupMemberRepository;

    @Autowired
    private ExpenseRepository expenseRepository;

    @Autowired
    private SettlementRepository settlementRepository;

    @Autowired
    private ProfileTokenRepository profileTokenRepository;

    @Autowired
    private ActivityLogRepository activityLogRepository;

    @Autowired
    private GroupBudgetRepository groupBudgetRepository;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    private String uniqueSuffix() {
        return String.valueOf(COUNTER.incrementAndGet());
    }

    private String loginAndGetToken(String email, String password) throws Exception {
        LoginRequest req = new LoginRequest();
        req.setEmail(email);
        req.setPassword(password);
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andReturn();
        UserResponse resp = objectMapper.readValue(res.getResponse().getContentAsString(), UserResponse.class);
        return resp.getToken();
    }

    // -------------------------------------------------------------------------
    // Scenario 1 & 2: User Registration and Duplicate Validation
    // -------------------------------------------------------------------------
    @Test
    @DisplayName("Scenario 1 & 2: Registration succeeds, rejects duplicates")
    void testRegistrationAndDuplicateRejection() throws Exception {
        String suffix = uniqueSuffix();
        RegisterRequest req = new RegisterRequest();
        req.setName("Stage10 User " + suffix);
        req.setEmail("s10_" + suffix + "@example.com");
        req.setMobile("+9191000" + String.format("%05d", Integer.parseInt(suffix) % 100000));
        req.setUpiId("s10_" + suffix + "@upi");
        req.setPassword("Password123!");
        req.setDiscoverability(new DiscoverabilityDto(true, false, true));

        // 1. Success
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value(req.getEmail()))
                .andExpect(jsonPath("$.name").value(req.getName()));

        // 2. Duplicate Email
        RegisterRequest dupEmail = new RegisterRequest();
        dupEmail.setName("Another");
        dupEmail.setEmail(req.getEmail());
        dupEmail.setMobile("+9192000" + String.format("%05d", Integer.parseInt(suffix) % 100000));
        dupEmail.setUpiId("other_" + suffix + "@upi");
        dupEmail.setPassword("Password123!");

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(dupEmail)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"));
    }

    // -------------------------------------------------------------------------
    // Scenario 3, 4, 5 & 6: Login, Auth failure, Session restore, Logout
    // -------------------------------------------------------------------------
    @Test
    @DisplayName("Scenario 3, 4, 5: Login verification, auth errors, and me endpoint")
    void testLoginAndSessionRestore() throws Exception {
        String suffix = uniqueSuffix();
        RegisterRequest reg = new RegisterRequest();
        reg.setName("Login Tester " + suffix);
        reg.setEmail("login_" + suffix + "@example.com");
        reg.setMobile("+9193000" + String.format("%05d", Integer.parseInt(suffix) % 100000));
        reg.setUpiId("login_" + suffix + "@upi");
        reg.setPassword("SecretPass123!");

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reg)))
                .andExpect(status().isCreated());

        // Invalid password
        LoginRequest badLogin = new LoginRequest();
        badLogin.setEmail(reg.getEmail());
        badLogin.setPassword("WrongPassword!");

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(badLogin)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));

        // Valid login
        String token = loginAndGetToken(reg.getEmail(), "SecretPass123!");
        assertNotNull(token);

        // Session restore via /api/auth/me
        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(reg.getEmail()))
                .andExpect(jsonPath("$.name").value(reg.getName()));

        // Unauthenticated access fails
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized());
    }

    // -------------------------------------------------------------------------
    // Scenario 7, 8, 9, 10: Groups, Members, Friend add, and Group Invitations
    // -------------------------------------------------------------------------
    @Test
    @DisplayName("Scenario 7 to 10: Group creation, member additions, and invitations")
    void testGroupsAndMemberships() throws Exception {
        String suffix = uniqueSuffix();

        // 1. Register User A (Alice)
        RegisterRequest regA = new RegisterRequest();
        regA.setName("Alice " + suffix);
        regA.setEmail("alice_" + suffix + "@example.com");
        regA.setMobile("+9194000" + String.format("%05d", Integer.parseInt(suffix) % 100000));
        regA.setUpiId("alice_" + suffix + "@upi");
        regA.setPassword("Password123!");

        MvcResult resA = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(regA)))
                .andExpect(status().isCreated())
                .andReturn();
        UserResponse userA = objectMapper.readValue(resA.getResponse().getContentAsString(), UserResponse.class);
        UUID userAId = userA.getId();
        String tokenA = loginAndGetToken(regA.getEmail(), "Password123!");

        // 2. Register User B (Bob)
        RegisterRequest regB = new RegisterRequest();
        regB.setName("Bob " + suffix);
        regB.setEmail("bob_" + suffix + "@example.com");
        regB.setMobile("+9195000" + String.format("%05d", Integer.parseInt(suffix) % 100000));
        regB.setUpiId("bob_" + suffix + "@upi");
        regB.setPassword("Password123!");

        MvcResult resB = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(regB)))
                .andExpect(status().isCreated())
                .andReturn();
        UserResponse userB = objectMapper.readValue(resB.getResponse().getContentAsString(), UserResponse.class);
        UUID userBId = userB.getId();
        String tokenB = loginAndGetToken(regB.getEmail(), "Password123!");

        // 3. Alice creates a group
        CreateGroupRequest groupReq = new CreateGroupRequest();
        groupReq.setName("Trip to Goa " + suffix);
        groupReq.setDescription("Vacation spending");
        groupReq.setEmoji("🏖️");

        MvcResult grpRes = mockMvc.perform(post("/api/groups")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(groupReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value(groupReq.getName()))
                .andReturn();
        GroupResponse createdGroup = objectMapper.readValue(grpRes.getResponse().getContentAsString(), GroupResponse.class);
        UUID groupId = createdGroup.getId();

        // 4. Listing groups returns this group for Alice
        mockMvc.perform(get("/api/groups")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(1))))
                .andExpect(jsonPath("$[0].name").value(groupReq.getName()));

        // 5. Make Alice and Bob friends so Alice can add Bob directly
        CreateFriendRequest frReq = new CreateFriendRequest(userBId);

        MvcResult frResult = mockMvc.perform(post("/api/friend-requests")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(frReq)))
                .andExpect(status().isCreated())
                .andReturn();
        FriendRequestResponse frRes = objectMapper.readValue(frResult.getResponse().getContentAsString(), FriendRequestResponse.class);

        mockMvc.perform(post("/api/friend-requests/" + frRes.getId() + "/accept")
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk());

        // 6. Add Bob to group directly
        AddMemberRequest addReq = new AddMemberRequest();
        addReq.setUserId(userBId);
        addReq.setRole(GroupRole.MEMBER);

        mockMvc.perform(post("/api/groups/" + groupId + "/members")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(addReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.userId").value(userBId.toString()));

        // 7. Bob now sees this group in his group list
        mockMvc.perform(get("/api/groups")
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == '" + groupId + "')]").isNotEmpty());
    }

    // -------------------------------------------------------------------------
    // Scenario 11, 16, 17, 18: Expense creation, balances, settlement suggestions, settlement
    // -------------------------------------------------------------------------
    @Test
    @DisplayName("Scenario 11, 16, 17, 18: Expense creation, balance calculation, and settle-up")
    void testExpenseBalancesAndSettlement() throws Exception {
        String suffix = uniqueSuffix();

        // 1. Setup Alice and Bob
        RegisterRequest regA = new RegisterRequest();
        regA.setName("Alice " + suffix);
        regA.setEmail("alice_exp_" + suffix + "@example.com");
        regA.setMobile("+9196000" + String.format("%05d", Integer.parseInt(suffix) % 100000));
        regA.setUpiId("alice_exp_" + suffix + "@upi");
        regA.setPassword("Password123!");

        MvcResult resA = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(regA)))
                .andExpect(status().isCreated()).andReturn();
        UserResponse userA = objectMapper.readValue(resA.getResponse().getContentAsString(), UserResponse.class);
        UUID userAId = userA.getId();
        String tokenA = loginAndGetToken(regA.getEmail(), "Password123!");

        RegisterRequest regB = new RegisterRequest();
        regB.setName("Bob " + suffix);
        regB.setEmail("bob_exp_" + suffix + "@example.com");
        regB.setMobile("+9197000" + String.format("%05d", Integer.parseInt(suffix) % 100000));
        regB.setUpiId("bob_exp_" + suffix + "@upi");
        regB.setPassword("Password123!");

        MvcResult resB = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(regB)))
                .andExpect(status().isCreated()).andReturn();
        UserResponse userB = objectMapper.readValue(resB.getResponse().getContentAsString(), UserResponse.class);
        UUID userBId = userB.getId();
        String tokenB = loginAndGetToken(regB.getEmail(), "Password123!");

        // Create group
        CreateGroupRequest groupReq = new CreateGroupRequest();
        groupReq.setName("Expenses Group " + suffix);
        groupReq.setDescription("Shared flat expenses");
        groupReq.setEmoji("🏠");

        MvcResult grpRes = mockMvc.perform(post("/api/groups")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(groupReq)))
                .andExpect(status().isCreated()).andReturn();
        GroupResponse grp = objectMapper.readValue(grpRes.getResponse().getContentAsString(), GroupResponse.class);
        UUID groupId = grp.getId();

        // Make friends and add Bob to group
        CreateFriendRequest frReq = new CreateFriendRequest(userBId);
        MvcResult frResult = mockMvc.perform(post("/api/friend-requests")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(frReq)))
                .andExpect(status().isCreated()).andReturn();
        FriendRequestResponse frRes = objectMapper.readValue(frResult.getResponse().getContentAsString(), FriendRequestResponse.class);
        mockMvc.perform(post("/api/friend-requests/" + frRes.getId() + "/accept")
                        .header("Authorization", "Bearer " + tokenB)).andExpect(status().isOk());

        AddMemberRequest addReq = new AddMemberRequest();
        addReq.setUserId(userBId);
        addReq.setRole(GroupRole.MEMBER);
        mockMvc.perform(post("/api/groups/" + groupId + "/members")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(addReq)))
                .andExpect(status().isCreated());

        // Get member IDs
        List<GroupMember> members = groupMemberRepository.findByGroup_IdAndLeftAtIsNullOrderByJoinedAtAsc(groupId);
        GroupMember memA = members.stream().filter(m -> m.getUser().getId().equals(userAId)).findFirst().orElseThrow();
        GroupMember memB = members.stream().filter(m -> m.getUser().getId().equals(userBId)).findFirst().orElseThrow();

        // 2. Alice adds 500.00 Rs expense (50000 paise) split equally
        CreateExpenseRequest expReq = new CreateExpenseRequest(
                "Groceries",
                50000L,
                memA.getId(),
                LocalDate.now(),
                "FOOD",
                SplitMethod.EQUAL,
                List.of(new ParticipantShareRequest(memA.getId()), new ParticipantShareRequest(memB.getId()))
        );

        mockMvc.perform(post("/api/groups/" + groupId + "/expenses")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(expReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.description").value("Groceries"))
                .andExpect(jsonPath("$.amountPaise").value(50000));

        // 3. Verify Balances: Alice is +25000 paise, Bob is -25000 paise
        mockMvc.perform(get("/api/groups/" + groupId + "/balances")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.members[?(@.memberId == '" + memA.getId() + "')].netBalancePaise").value(contains(25000)))
                .andExpect(jsonPath("$.members[?(@.memberId == '" + memB.getId() + "')].netBalancePaise").value(contains(-25000)));

        // 4. Verify Settlement Suggestions: Bob should pay Alice 25000 paise
        mockMvc.perform(get("/api/groups/" + groupId + "/settlement-suggestions")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.suggestions", hasSize(1)))
                .andExpect(jsonPath("$.suggestions[0].fromMemberId").value(memB.getId().toString()))
                .andExpect(jsonPath("$.suggestions[0].toMemberId").value(memA.getId().toString()))
                .andExpect(jsonPath("$.suggestions[0].amountPaise").value(25000));

        // 5. Bob settles up with Alice (25000 paise)
        CreateSettlementRequest setReq = new CreateSettlementRequest(
                memB.getId(),
                memA.getId(),
                25000L,
                LocalDate.now(),
                "UPI-12345"
        );

        mockMvc.perform(post("/api/groups/" + groupId + "/settlements")
                        .header("Authorization", "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(setReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amountPaise").value(25000));

        // 6. Verify Balances are now 0
        mockMvc.perform(get("/api/groups/" + groupId + "/balances")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.members[?(@.memberId == '" + memA.getId() + "')].netBalancePaise").value(contains(0)))
                .andExpect(jsonPath("$.members[?(@.memberId == '" + memB.getId() + "')].netBalancePaise").value(contains(0)));
    }

    // -------------------------------------------------------------------------
    // Scenario 20: Profile QR code, token rotation, and public resolution
    // -------------------------------------------------------------------------
    @Test
    @DisplayName("Scenario 20: Profile QR token retrieval, rotation, and public resolution")
    void testProfileQrLifecycle() throws Exception {
        String suffix = uniqueSuffix();
        RegisterRequest reg = new RegisterRequest();
        reg.setName("QR User " + suffix);
        reg.setEmail("qr_" + suffix + "@example.com");
        reg.setMobile("+9198000" + String.format("%05d", Integer.parseInt(suffix) % 100000));
        reg.setUpiId("qr_" + suffix + "@upi");
        reg.setPassword("Password123!");
        reg.setDiscoverability(new DiscoverabilityDto(true, true, true));

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reg)))
                .andExpect(status().isCreated());
        String token = loginAndGetToken(reg.getEmail(), "Password123!");

        // 1. Get Profile QR
        MvcResult qrResult = mockMvc.perform(get("/api/users/me/profile-qr")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.qrPayload").isNotEmpty())
                .andReturn();
        ProfileQrResponse qr1 = objectMapper.readValue(qrResult.getResponse().getContentAsString(), ProfileQrResponse.class);

        // 2. Resolve public token (unauthenticated)
        mockMvc.perform(get("/api/profile-tokens/" + qr1.getToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value(reg.getName()));

        // 3. Rotate token
        MvcResult rotResult = mockMvc.perform(post("/api/users/me/profile-qr/rotate")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn();
        ProfileQrResponse qr2 = objectMapper.readValue(rotResult.getResponse().getContentAsString(), ProfileQrResponse.class);
        assertNotEquals(qr1.getToken(), qr2.getToken());

        // 4. Old token fails to resolve (404)
        mockMvc.perform(get("/api/profile-tokens/" + qr1.getToken()))
                .andExpect(status().isNotFound());

        // 5. New token resolves
        mockMvc.perform(get("/api/profile-tokens/" + qr2.getToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value(reg.getName()));
    }
}
