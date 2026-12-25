package app.spliz.controller;

import app.spliz.dto.*;
import app.spliz.entity.Group;
import app.spliz.entity.GroupMember;
import app.spliz.entity.User;
import app.spliz.entity.enums.GroupRole;
import app.spliz.entity.enums.SplitMethod;
import app.spliz.entity.enums.UserStatus;
import app.spliz.repository.GroupMemberRepository;
import app.spliz.repository.GroupRepository;
import app.spliz.repository.UserRepository;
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
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AuditEnhancementsIntegrationTest {

    private static final AtomicLong COUNTER = new AtomicLong(95000);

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
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private User alice;
    private String aliceToken;
    private User bob;
    private String bobToken;
    private User charlie;
    private String charlieToken;

    private Group group;
    private GroupMember aliceMember;
    private GroupMember bobMember;

    private User createUser(String prefix, String upiId) {
        long id = COUNTER.incrementAndGet();
        User user = new User();
        user.setDisplayName(prefix + " " + id);
        user.setEmail(prefix.toLowerCase() + "_" + id + "@example.com");
        user.setMobileE164("+9197" + String.format("%08d", id));
        user.setUpiId(upiId);
        user.setPasswordHash(passwordEncoder.encode("Password123!"));
        user.setStatus(UserStatus.ACTIVE);
        return userRepository.save(user);
    }

    @BeforeEach
    void setUp() {
        alice = createUser("Alice", "alice" + COUNTER.get() + "@okicici");
        bob = createUser("Bob", "bob" + COUNTER.get() + "@okhdfcbank");
        charlie = createUser("Charlie", "charlie" + COUNTER.get() + "@ybl");

        aliceToken = jwtTokenProvider.generateToken(alice.getId(), alice.getEmail());
        bobToken = jwtTokenProvider.generateToken(bob.getId(), bob.getEmail());
        charlieToken = jwtTokenProvider.generateToken(charlie.getId(), charlie.getEmail());

        group = new Group("Audit Trip", "Testing audit features", "🏖️", alice);
        group = groupRepository.save(group);
        aliceMember = groupMemberRepository.save(new GroupMember(group, alice, GroupRole.OWNER));
        bobMember = groupMemberRepository.save(new GroupMember(group, bob, GroupRole.MEMBER));
    }

    @Test
    @DisplayName("Users can register without providing a UPI ID upfront")
    void optionalUpiIdRegistrationWorks() throws Exception {
        long id = COUNTER.incrementAndGet();
        RegisterRequest req = new RegisterRequest(
                "No UPI User",
                "noupi_" + id + "@example.com",
                "+9196" + String.format("%08d", id),
                null,
                "Password123!"
        );

        mockMvc.perform(post("/api/auth/register")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("noupi_" + id + "@example.com"));
    }

    @Test
    @DisplayName("BY_SHARES split calculates weighted shares, comments work, and suggestions include payee upiId")
    void bySharesCommentsAndSuggestionUpiWork() throws Exception {
        ParticipantShareRequest p1 = new ParticipantShareRequest(aliceMember.getId());
        p1.setShareUnits(1);
        ParticipantShareRequest p2 = new ParticipantShareRequest(bobMember.getId());
        p2.setShareUnits(2);

        CreateExpenseRequest expenseReq = new CreateExpenseRequest(
                "Weighted Dinner",
                30000L,
                aliceMember.getId(),
                LocalDate.now(),
                "Food",
                SplitMethod.BY_SHARES,
                List.of(p1, p2)
        );
        expenseReq.setBillNote("Includes dessert");

        MvcResult expResult = mockMvc.perform(post("/api/groups/{groupId}/expenses", group.getId())
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(expenseReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.splitMethod").value("BY_SHARES"))
                .andExpect(jsonPath("$.billNote").value("Includes dessert"))
                .andReturn();

        JsonNode expNode = objectMapper.readTree(expResult.getResponse().getContentAsString());
        String expenseId = expNode.get("id").asText();

        mockMvc.perform(post("/api/groups/{groupId}/expenses/{expenseId}/comments", group.getId(), expenseId)
                        .header("Authorization", "Bearer " + bobToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"body\":\"Paid 2 shares for drinks!\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.body").value("Paid 2 shares for drinks!"));

        mockMvc.perform(get("/api/groups/{groupId}/settlement-suggestions", group.getId())
                        .header("Authorization", "Bearer " + bobToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.suggestions[0].amountPaise").value(20000))
                .andExpect(jsonPath("$.suggestions[0].toUpiId").value(alice.getUpiId()));

        CreateSettlementRequest settleReq = new CreateSettlementRequest(
                bobMember.getId(),
                aliceMember.getId(),
                20000L,
                LocalDate.now(),
                "Paid via GPay"
        );
        settleReq.setPaymentMethod("UPI");

        MvcResult stlResult = mockMvc.perform(post("/api/groups/{groupId}/settlements", group.getId())
                        .header("Authorization", "Bearer " + bobToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(settleReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.confirmedByReceiver").value(false))
                .andReturn();

        String settlementId = objectMapper.readTree(stlResult.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/groups/{groupId}/settlements/{settlementId}/confirm", group.getId(), settlementId)
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.confirmedByReceiver").value(true));
    }

    @Test
    @DisplayName("Group invite link lets another user join and archive/restore group works")
    void inviteLinkAndArchiveRestoreWork() throws Exception {
        MvcResult linkRes = mockMvc.perform(post("/api/groups/{groupId}/invite-link", group.getId())
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").isNotEmpty())
                .andReturn();

        String code = objectMapper.readTree(linkRes.getResponse().getContentAsString()).get("code").asText();

        mockMvc.perform(post("/api/groups/join/{code}", code)
                        .header("Authorization", "Bearer " + charlieToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(group.getId().toString()))
                .andExpect(jsonPath("$.memberCount").value(3));

        mockMvc.perform(delete("/api/groups/{groupId}", group.getId())
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/groups/archived")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(group.getId().toString()));

        mockMvc.perform(post("/api/groups/{groupId}/restore", group.getId())
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.archivedAt").doesNotExist());
    }
}
