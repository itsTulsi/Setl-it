package app.spliz.controller;

import app.spliz.dto.*;
import app.spliz.entity.*;
import app.spliz.entity.enums.GroupRole;
import app.spliz.entity.enums.SplitMethod;
import app.spliz.entity.enums.UserStatus;
import app.spliz.repository.*;
import app.spliz.security.JwtTokenProvider;
import com.fasterxml.jackson.databind.JsonNode;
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
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class ExpenseControllerTest {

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
    private ExpenseShareRepository expenseShareRepository;

    @Autowired
    private SettlementRepository settlementRepository;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private static final AtomicLong COUNTER = new AtomicLong(30000);

    private User alice;
    private String aliceToken;

    private User bob;
    private String bobToken;

    private User charlie;
    private String charlieToken;

    private User outsider;
    private String outsiderToken;

    private Group group;
    private GroupMember aliceMember;
    private GroupMember bobMember;
    private GroupMember charlieMember;

    private User createTestUser(String prefix) {
        long id = COUNTER.incrementAndGet();
        User user = new User();
        user.setDisplayName(prefix + " User");
        user.setEmail(prefix.toLowerCase() + "_" + id + "@example.com");
        user.setMobileE164("+9197" + String.format("%08d", id));
        user.setUpiId(prefix.toLowerCase() + "_" + id + "@okhdfc");
        user.setPasswordHash(passwordEncoder.encode("Password123!"));
        user.setStatus(UserStatus.ACTIVE);
        return userRepository.save(user);
    }

    private Group createGroupWithMembers(String name) {
        Group g = new Group(name, "Description for " + name, "🏷️", alice);
        g = groupRepository.save(g);

        aliceMember = groupMemberRepository.save(new GroupMember(g, alice, GroupRole.OWNER));
        bobMember = groupMemberRepository.save(new GroupMember(g, bob, GroupRole.MEMBER));
        charlieMember = groupMemberRepository.save(new GroupMember(g, charlie, GroupRole.MEMBER));

        return g;
    }

    @BeforeEach
    void setUp() {
        alice = createTestUser("AliceExp");
        aliceToken = jwtTokenProvider.generateToken(alice.getId(), alice.getEmail());

        bob = createTestUser("BobExp");
        bobToken = jwtTokenProvider.generateToken(bob.getId(), bob.getEmail());

        charlie = createTestUser("CharlieExp");
        charlieToken = jwtTokenProvider.generateToken(charlie.getId(), charlie.getEmail());

        outsider = createTestUser("OutsiderExp");
        outsiderToken = jwtTokenProvider.generateToken(outsider.getId(), outsider.getEmail());

        group = createGroupWithMembers("Goa Trip 2026");
    }

    // 1. Equal splitting with a divisible total
    @Test
    @DisplayName("Req 1: Equal splitting with a divisible total (3000 paise among 3)")
    void testEqualSplitDivisibleTotal() throws Exception {
        CreateExpenseRequest req = new CreateExpenseRequest(
                "Dinner at Fisherman's Wharf",
                3000L,
                "Food",
                LocalDate.now(),
                SplitMethod.EQUAL,
                aliceMember.getId(),
                List.of(
                        new ParticipantShareRequest(aliceMember.getId(), null, null),
                        new ParticipantShareRequest(bobMember.getId(), null, null),
                        new ParticipantShareRequest(charlieMember.getId(), null, null)
                )
        );

        MvcResult result = mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amountPaise").value(3000))
                .andExpect(jsonPath("$.splitMethod").value("EQUAL"))
                .andExpect(jsonPath("$.shares.length()").value(3))
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        long share0 = json.get("shares").get(0).get("sharePaise").asLong();
        long share1 = json.get("shares").get(1).get("sharePaise").asLong();
        long share2 = json.get("shares").get(2).get("sharePaise").asLong();

        assertEquals(1000L, share0);
        assertEquals(1000L, share1);
        assertEquals(1000L, share2);
        assertEquals(3000L, share0 + share1 + share2);
    }

    // 2. One paise divided among three participants
    @Test
    @DisplayName("Req 2: One paise divided among three participants (1, 0, 0)")
    void testOnePaiseSplitAmongThree() throws Exception {
        CreateExpenseRequest req = new CreateExpenseRequest(
                "Micro payment",
                1L,
                "Other",
                LocalDate.now(),
                SplitMethod.EQUAL,
                aliceMember.getId(),
                List.of(
                        new ParticipantShareRequest(aliceMember.getId(), null, null),
                        new ParticipantShareRequest(bobMember.getId(), null, null),
                        new ParticipantShareRequest(charlieMember.getId(), null, null)
                )
        );

        MvcResult result = mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amountPaise").value(1))
                .andExpect(jsonPath("$.shares.length()").value(3))
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        List<Long> shares = new ArrayList<>();
        for (JsonNode share : json.get("shares")) {
            shares.add(share.get("sharePaise").asLong());
        }

        // Remainder = 1, base = 0 => exactly one participant gets 1, others get 0
        assertEquals(1L, shares.stream().mapToLong(Long::longValue).sum());
        assertTrue(shares.contains(1L));
        assertEquals(2, shares.stream().filter(s -> s == 0L).count());
    }

    // 3. 10001 paise split equally between two participants
    @Test
    @DisplayName("Req 3: 10001 paise split equally between two participants (5001, 5000)")
    void test10001PaiseSplitBetweenTwo() throws Exception {
        CreateExpenseRequest req = new CreateExpenseRequest(
                "Lunch split",
                10001L,
                "Food",
                LocalDate.now(),
                SplitMethod.EQUAL,
                aliceMember.getId(),
                List.of(
                        new ParticipantShareRequest(aliceMember.getId(), null, null),
                        new ParticipantShareRequest(bobMember.getId(), null, null)
                )
        );

        MvcResult result = mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amountPaise").value(10001))
                .andExpect(jsonPath("$.shares.length()").value(2))
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        long s1 = json.get("shares").get(0).get("sharePaise").asLong();
        long s2 = json.get("shares").get(1).get("sharePaise").asLong();

        assertEquals(10001L, s1 + s2);
        assertTrue((s1 == 5001L && s2 == 5000L) || (s1 == 5000L && s2 == 5001L));
    }

    // 4. Equal splitting among many participants
    @Test
    @DisplayName("Req 4: Equal splitting among many participants (10000 paise among 7 members)")
    void testEqualSplitAmongManyParticipants() throws Exception {
        // Add 4 more members to the group
        List<GroupMember> allMembers = new ArrayList<>(List.of(aliceMember, bobMember, charlieMember));
        for (int i = 1; i <= 4; i++) {
            User extra = createTestUser("Extra" + i);
            GroupMember extraMember = groupMemberRepository.save(new GroupMember(group, extra, GroupRole.MEMBER));
            allMembers.add(extraMember);
        }

        List<ParticipantShareRequest> participants = allMembers.stream()
                .map(m -> new ParticipantShareRequest(m.getId(), null, null))
                .toList();

        CreateExpenseRequest req = new CreateExpenseRequest(
                "Resort booking advance",
                10000L,
                "Accommodation",
                LocalDate.now(),
                SplitMethod.EQUAL,
                aliceMember.getId(),
                participants
        );

        MvcResult result = mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amountPaise").value(10000))
                .andExpect(jsonPath("$.shares.length()").value(7))
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        long sum = 0;
        for (JsonNode s : json.get("shares")) {
            long share = s.get("sharePaise").asLong();
            sum += share;
            assertTrue(share == 1428L || share == 1429L);
        }
        assertEquals(10000L, sum);
    }

    // 5. Exact splitting with a correct total
    @Test
    @DisplayName("Req 5: Exact splitting with a correct total (2000, 1500, 1500 = 5000)")
    void testExactSplitCorrectTotal() throws Exception {
        CreateExpenseRequest req = new CreateExpenseRequest(
                "Supermarket grocery run",
                5000L,
                "Groceries",
                LocalDate.now(),
                SplitMethod.EXACT,
                bobMember.getId(),
                List.of(
                        new ParticipantShareRequest(aliceMember.getId(), 2000L, null),
                        new ParticipantShareRequest(bobMember.getId(), 1500L, null),
                        new ParticipantShareRequest(charlieMember.getId(), 1500L, null)
                )
        );

        mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + bobToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amountPaise").value(5000))
                .andExpect(jsonPath("$.splitMethod").value("EXACT"))
                .andExpect(jsonPath("$.shares.length()").value(3));
    }

    // 6. Exact splitting with a mismatched total
    @Test
    @DisplayName("Req 6: Exact splitting with a mismatched total returns 400 Bad Request")
    void testExactSplitMismatchedTotal() throws Exception {
        CreateExpenseRequest req = new CreateExpenseRequest(
                "Mismatched exact split",
                5000L,
                "Groceries",
                LocalDate.now(),
                SplitMethod.EXACT,
                bobMember.getId(),
                List.of(
                        new ParticipantShareRequest(aliceMember.getId(), 2000L, null),
                        new ParticipantShareRequest(bobMember.getId(), 1500L, null),
                        new ParticipantShareRequest(charlieMember.getId(), 1000L, null) // Total 4500 != 5000
                )
        );

        mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + bobToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("does not equal expense amount")));
    }

    // 7. Percentage splitting with valid basis points
    @Test
    @DisplayName("Req 7: Percentage splitting with valid basis points (5000, 3000, 2000 bp = 10000)")
    void testPercentageSplitValidBasisPoints() throws Exception {
        CreateExpenseRequest req = new CreateExpenseRequest(
                "Car rental fuel",
                10000L,
                "Transport",
                LocalDate.now(),
                SplitMethod.PERCENTAGE,
                aliceMember.getId(),
                List.of(
                        new ParticipantShareRequest(aliceMember.getId(), null, 5000), // 50%
                        new ParticipantShareRequest(bobMember.getId(), null, 3000),   // 30%
                        new ParticipantShareRequest(charlieMember.getId(), null, 2000) // 20%
                )
        );

        MvcResult result = mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amountPaise").value(10000))
                .andExpect(jsonPath("$.splitMethod").value("PERCENTAGE"))
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        long sum = 0;
        for (JsonNode share : json.get("shares")) {
            sum += share.get("sharePaise").asLong();
        }
        assertEquals(10000L, sum);
    }

    // 8. Percentage splitting with an invalid total
    @Test
    @DisplayName("Req 8: Percentage splitting with an invalid total bp (9500 != 10000) returns 400 Bad Request")
    void testPercentageSplitInvalidTotal() throws Exception {
        CreateExpenseRequest req = new CreateExpenseRequest(
                "Invalid percentage fuel",
                10000L,
                "Transport",
                LocalDate.now(),
                SplitMethod.PERCENTAGE,
                aliceMember.getId(),
                List.of(
                        new ParticipantShareRequest(aliceMember.getId(), null, 5000),
                        new ParticipantShareRequest(bobMember.getId(), null, 3000),
                        new ParticipantShareRequest(charlieMember.getId(), null, 1500) // Total 9500 != 10000
                )
        );

        mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("must equal 10000")));
    }

    // 9. Negative, zero, or otherwise invalid expense amounts
    @Test
    @DisplayName("Req 9: Zero or negative expense amounts return 400 Bad Request")
    void testInvalidExpenseAmounts() throws Exception {
        CreateExpenseRequest zeroReq = new CreateExpenseRequest(
                "Zero amount",
                0L,
                "Misc",
                LocalDate.now(),
                SplitMethod.EQUAL,
                aliceMember.getId(),
                List.of(new ParticipantShareRequest(aliceMember.getId(), null, null))
        );

        mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(zeroReq)))
                .andExpect(status().isBadRequest());

        CreateExpenseRequest negReq = new CreateExpenseRequest(
                "Negative amount",
                -1000L,
                "Misc",
                LocalDate.now(),
                SplitMethod.EQUAL,
                aliceMember.getId(),
                List.of(new ParticipantShareRequest(aliceMember.getId(), null, null))
        );

        mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(negReq)))
                .andExpect(status().isBadRequest());
    }

    // 10. Missing, duplicate, or invalid participants
    @Test
    @DisplayName("Req 10: Duplicate participants in expense split return 400 Bad Request")
    void testDuplicateParticipantsRejected() throws Exception {
        CreateExpenseRequest req = new CreateExpenseRequest(
                "Duplicate participant expense",
                2000L,
                "Food",
                LocalDate.now(),
                SplitMethod.EQUAL,
                aliceMember.getId(),
                List.of(
                        new ParticipantShareRequest(bobMember.getId(), null, null),
                        new ParticipantShareRequest(bobMember.getId(), null, null) // duplicate
                )
        );

        mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Duplicate participant")));
    }

    // 11. A payer who is not a member of the group
    @Test
    @DisplayName("Req 11: Payer who is not a member of the group returns 400 Bad Request")
    void testPayerNotGroupMemberRejected() throws Exception {
        CreateExpenseRequest req = new CreateExpenseRequest(
                "Outsider payer expense",
                2000L,
                "Food",
                LocalDate.now(),
                SplitMethod.EQUAL,
                outsider.getId(), // outsider is not a member
                List.of(new ParticipantShareRequest(aliceMember.getId(), null, null))
        );

        mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("not an active member")));
    }

    // 12. A participant from another group
    @Test
    @DisplayName("Req 12: Participant from another group returns 400 Bad Request")
    void testParticipantFromAnotherGroupRejected() throws Exception {
        // Create a different group with outsider
        Group otherGroup = groupRepository.save(new Group("Other Group", "Desc", "🔒", outsider));
        GroupMember otherMember = groupMemberRepository.save(new GroupMember(otherGroup, outsider, GroupRole.OWNER));

        CreateExpenseRequest req = new CreateExpenseRequest(
                "Cross-group participant expense",
                2000L,
                "Food",
                LocalDate.now(),
                SplitMethod.EQUAL,
                aliceMember.getId(),
                List.of(
                        new ParticipantShareRequest(aliceMember.getId(), null, null),
                        new ParticipantShareRequest(otherMember.getId(), null, null) // from other group
                )
        );

        mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("not an active member of this group")));
    }

    // 13. Atomic rollback when expense-share persistence fails
    @Test
    @DisplayName("Req 13: Atomic rollback when expense-share calculation/validation fails")
    void testAtomicRollbackOnShareFailure() throws Exception {
        long initialExpenseCount = expenseRepository.count();

        // Send a request where the shares validation fails (exact sum mismatch)
        CreateExpenseRequest invalidReq = new CreateExpenseRequest(
                "Atomic rollback test",
                9999L,
                "Food",
                LocalDate.now(),
                SplitMethod.EXACT,
                aliceMember.getId(),
                List.of(new ParticipantShareRequest(aliceMember.getId(), 5000L, null)) // sum = 5000 != 9999
        );

        mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidReq)))
                .andExpect(status().isBadRequest());

        // Verify that no expense was persisted due to atomic transaction rollback
        assertEquals(initialExpenseCount, expenseRepository.count());
    }

    // 14. Expense creation, editing, and deletion updating calculated balances
    @Test
    @DisplayName("Req 14: Expense creation, editing, and deletion correctly update calculated balances")
    void testExpenseLifecycleUpdatesBalances() throws Exception {
        // Step 1: Alice creates expense of 10000 paise paid by Alice, split equally with Bob
        CreateExpenseRequest createReq = new CreateExpenseRequest(
                "Resort deposit",
                10000L,
                "Stay",
                LocalDate.now(),
                SplitMethod.EQUAL,
                aliceMember.getId(),
                List.of(
                        new ParticipantShareRequest(aliceMember.getId(), null, null),
                        new ParticipantShareRequest(bobMember.getId(), null, null)
                )
        );

        MvcResult createResult = mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isCreated())
                .andReturn();

        UUID expenseId = UUID.fromString(objectMapper.readTree(createResult.getResponse().getContentAsString()).get("id").asText());

        // Check balances: Alice +5000, Bob -5000
        MvcResult balResult1 = mockMvc.perform(get("/api/groups/" + group.getId() + "/balances")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalSpendPaise").value(10000))
                .andReturn();

        JsonNode bal1 = objectMapper.readTree(balResult1.getResponse().getContentAsString());
        for (JsonNode m : bal1.get("memberBalances")) {
            if (m.get("userId").asText().equals(alice.getId().toString())) {
                assertEquals(5000L, m.get("netBalancePaise").asLong());
            } else if (m.get("userId").asText().equals(bob.getId().toString())) {
                assertEquals(-5000L, m.get("netBalancePaise").asLong());
            }
        }

        // Step 2: Update expense amount to 20000 paise
        UpdateExpenseRequest updateReq = new UpdateExpenseRequest();
        updateReq.setAmountPaise(20000L);
        updateReq.setSplitMethod(SplitMethod.EQUAL);
        updateReq.setParticipants(List.of(
                new ParticipantShareRequest(aliceMember.getId(), null, null),
                new ParticipantShareRequest(bobMember.getId(), null, null)
        ));

        mockMvc.perform(patch("/api/groups/" + group.getId() + "/expenses/" + expenseId)
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.amountPaise").value(20000));

        // Check balances after edit: Alice +10000, Bob -10000
        MvcResult balResult2 = mockMvc.perform(get("/api/groups/" + group.getId() + "/balances")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalSpendPaise").value(20000))
                .andReturn();

        JsonNode bal2 = objectMapper.readTree(balResult2.getResponse().getContentAsString());
        for (JsonNode m : bal2.get("memberBalances")) {
            if (m.get("userId").asText().equals(alice.getId().toString())) {
                assertEquals(10000L, m.get("netBalancePaise").asLong());
            } else if (m.get("userId").asText().equals(bob.getId().toString())) {
                assertEquals(-10000L, m.get("netBalancePaise").asLong());
            }
        }

        // Step 3: Delete expense
        mockMvc.perform(delete("/api/groups/" + group.getId() + "/expenses/" + expenseId)
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isNoContent());

        // Check balances after delete: All 0
        MvcResult balResult3 = mockMvc.perform(get("/api/groups/" + group.getId() + "/balances")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalSpendPaise").value(0))
                .andReturn();

        JsonNode bal3 = objectMapper.readTree(balResult3.getResponse().getContentAsString());
        for (JsonNode m : bal3.get("memberBalances")) {
            assertEquals(0L, m.get("netBalancePaise").asLong());
        }
    }

    // 15. Recorded settlements affecting balances correctly
    @Test
    @DisplayName("Req 15: Recorded settlements affect group balances correctly")
    void testRecordedSettlementUpdatesBalances() throws Exception {
        // Alice pays 10000 paise split equally between Alice and Bob => Bob owes 5000
        CreateExpenseRequest createReq = new CreateExpenseRequest(
                "Sightseeing cab",
                10000L,
                "Travel",
                LocalDate.now(),
                SplitMethod.EQUAL,
                aliceMember.getId(),
                List.of(
                        new ParticipantShareRequest(aliceMember.getId(), null, null),
                        new ParticipantShareRequest(bobMember.getId(), null, null)
                )
        );

        mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isCreated());

        // Bob records a settlement of 5000 paise paid to Alice
        CreateSettlementRequest settleReq = new CreateSettlementRequest(
                bobMember.getId(),
                aliceMember.getId(),
                5000L,
                LocalDate.now(),
                "Paid via Google Pay"
        );

        mockMvc.perform(post("/api/groups/" + group.getId() + "/settlements")
                        .header("Authorization", "Bearer " + bobToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(settleReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amountPaise").value(5000))
                .andExpect(jsonPath("$.note").value("Paid via Google Pay"));

        // Check balances: both Alice and Bob should now be at net 0
        MvcResult balResult = mockMvc.perform(get("/api/groups/" + group.getId() + "/balances")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode bal = objectMapper.readTree(balResult.getResponse().getContentAsString());
        for (JsonNode m : bal.get("memberBalances")) {
            assertEquals(0L, m.get("netBalancePaise").asLong());
        }
    }

    // 16. Settlement suggestions not creating settlement records
    @Test
    @DisplayName("Req 16: Settlement suggestions do not create settlement records or alter balances")
    void testSettlementSuggestionsDoNotPersist() throws Exception {
        // Alice pays 6000 paise split between Alice, Bob, and Charlie (2000 each)
        CreateExpenseRequest createReq = new CreateExpenseRequest(
                "Party dinner",
                6000L,
                "Food",
                LocalDate.now(),
                SplitMethod.EQUAL,
                aliceMember.getId(),
                List.of(
                        new ParticipantShareRequest(aliceMember.getId(), null, null),
                        new ParticipantShareRequest(bobMember.getId(), null, null),
                        new ParticipantShareRequest(charlieMember.getId(), null, null)
                )
        );

        mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isCreated());

        long initialSettlementCount = settlementRepository.count();

        // Request settlement suggestions
        MvcResult suggResult = mockMvc.perform(get("/api/groups/" + group.getId() + "/settlement-suggestions")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.suggestions.length()").value(2))
                .andReturn();

        JsonNode suggJson = objectMapper.readTree(suggResult.getResponse().getContentAsString());
        for (JsonNode s : suggJson.get("suggestions")) {
            assertEquals(aliceMember.getId().toString(), s.get("toMemberId").asText());
            assertEquals(2000L, s.get("amountPaise").asLong());
        }

        // Verify that NO settlement record was created in the database
        assertEquals(initialSettlementCount, settlementRepository.count());
    }

    // 17. Group balances summing to zero
    @Test
    @DisplayName("Req 17: Invariant: Sum of all member net balances in a group must equal zero")
    void testGroupBalancesSumToZero() throws Exception {
        // Expense 1: Alice pays 9000, split across Alice, Bob, Charlie (3000 each)
        mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateExpenseRequest(
                                "Hotel", 9000L, "Stay", LocalDate.now(), SplitMethod.EQUAL,
                                aliceMember.getId(),
                                List.of(
                                        new ParticipantShareRequest(aliceMember.getId(), null, null),
                                        new ParticipantShareRequest(bobMember.getId(), null, null),
                                        new ParticipantShareRequest(charlieMember.getId(), null, null)
                                )
                        ))))
                .andExpect(status().isCreated());

        // Expense 2: Bob pays 4500, split between Bob and Charlie (2250 each)
        mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + bobToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateExpenseRequest(
                                "Drinks", 4500L, "Drinks", LocalDate.now(), SplitMethod.EQUAL,
                                bobMember.getId(),
                                List.of(
                                        new ParticipantShareRequest(bobMember.getId(), null, null),
                                        new ParticipantShareRequest(charlieMember.getId(), null, null)
                                )
                        ))))
                .andExpect(status().isCreated());

        // Partial settlement: Charlie pays Alice 1000 paise
        mockMvc.perform(post("/api/groups/" + group.getId() + "/settlements")
                        .header("Authorization", "Bearer " + charlieToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateSettlementRequest(
                                charlieMember.getId(),
                                aliceMember.getId(),
                                1000L,
                                LocalDate.now(),
                                "Part payment"
                        ))))
                .andExpect(status().isCreated());

        // Fetch balances and verify sum == 0
        MvcResult balResult = mockMvc.perform(get("/api/groups/" + group.getId() + "/balances")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode bal = objectMapper.readTree(balResult.getResponse().getContentAsString());
        long netSum = 0;
        for (JsonNode m : bal.get("memberBalances")) {
            netSum += m.get("netBalancePaise").asLong();
        }

        assertEquals(0L, netSum, "Sum of all group member net balances must be zero");
    }

    // 18. Non-members being denied access
    @Test
    @DisplayName("Req 18: Non-members are denied access with 403 Forbidden")
    void testNonMembersDeniedAccess() throws Exception {
        // Outsider tries to list expenses
        mockMvc.perform(get("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + outsiderToken))
                .andExpect(status().isForbidden());

        // Outsider tries to create expense
        CreateExpenseRequest req = new CreateExpenseRequest(
                "Sneaky expense",
                1000L,
                "Food",
                LocalDate.now(),
                SplitMethod.EQUAL,
                aliceMember.getId(),
                List.of(new ParticipantShareRequest(aliceMember.getId(), null, null))
        );

        mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + outsiderToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isForbidden());

        // Outsider tries to view balances
        mockMvc.perform(get("/api/groups/" + group.getId() + "/balances")
                        .header("Authorization", "Bearer " + outsiderToken))
                .andExpect(status().isForbidden());

        // Outsider tries to view suggestions
        mockMvc.perform(get("/api/groups/" + group.getId() + "/settlement-suggestions")
                        .header("Authorization", "Bearer " + outsiderToken))
                .andExpect(status().isForbidden());

        // Outsider tries to record settlement
        CreateSettlementRequest settleReq = new CreateSettlementRequest(
                aliceMember.getId(),
                bobMember.getId(),
                1000L,
                LocalDate.now(),
                "Fake"
        );

        mockMvc.perform(post("/api/groups/" + group.getId() + "/settlements")
                        .header("Authorization", "Bearer " + outsiderToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(settleReq)))
                .andExpect(status().isForbidden());
    }

    // 19. Unauthorized expense edits/deletions being rejected
    @Test
    @DisplayName("Req 19: Unauthorized expense edits/deletions by ordinary member rejected with 403 Forbidden")
    void testUnauthorizedExpenseEditsRejected() throws Exception {
        // Alice creates an expense paid by Bob
        CreateExpenseRequest req = new CreateExpenseRequest(
                "Water sports",
                3000L,
                "Activities",
                LocalDate.now(),
                SplitMethod.EQUAL,
                bobMember.getId(),
                List.of(
                        new ParticipantShareRequest(bobMember.getId(), null, null),
                        new ParticipantShareRequest(charlieMember.getId(), null, null)
                )
        );

        MvcResult res = mockMvc.perform(post("/api/groups/" + group.getId() + "/expenses")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();

        UUID expenseId = UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText());

        // Charlie is neither creator (Alice), payer (Bob), nor group owner/admin.
        // Charlie attempts to edit the expense
        UpdateExpenseRequest updateReq = new UpdateExpenseRequest();
        updateReq.setDescription("Hacked description");

        mockMvc.perform(patch("/api/groups/" + group.getId() + "/expenses/" + expenseId)
                        .header("Authorization", "Bearer " + charlieToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isForbidden());

        // Charlie attempts to delete the expense
        mockMvc.perform(delete("/api/groups/" + group.getId() + "/expenses/" + expenseId)
                        .header("Authorization", "Bearer " + charlieToken))
                .andExpect(status().isForbidden());
    }

    // 20. Invalid settlement amounts and same-member payer/recipient being rejected
    @Test
    @DisplayName("Req 20: Invalid settlement amount or same-member payer/recipient returns 400 Bad Request")
    void testInvalidSettlementRejected() throws Exception {
        // Same member as payer and recipient
        CreateSettlementRequest selfSettleReq = new CreateSettlementRequest(
                aliceMember.getId(),
                aliceMember.getId(),
                5000L,
                LocalDate.now(),
                "Self payment"
        );

        mockMvc.perform(post("/api/groups/" + group.getId() + "/settlements")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(selfSettleReq)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("must be different")));

        // Zero amount settlement
        CreateSettlementRequest zeroSettleReq = new CreateSettlementRequest(
                aliceMember.getId(),
                bobMember.getId(),
                0L,
                LocalDate.now(),
                "Zero amount"
        );

        mockMvc.perform(post("/api/groups/" + group.getId() + "/settlements")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(zeroSettleReq)))
                .andExpect(status().isBadRequest());

        // Negative amount settlement
        CreateSettlementRequest negSettleReq = new CreateSettlementRequest(
                aliceMember.getId(),
                bobMember.getId(),
                -1000L,
                LocalDate.now(),
                "Negative amount"
        );

        mockMvc.perform(post("/api/groups/" + group.getId() + "/settlements")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(negSettleReq)))
                .andExpect(status().isBadRequest());
    }
}
