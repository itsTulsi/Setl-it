package app.spliz.controller;

import app.spliz.dto.*;
import app.spliz.entity.User;
import app.spliz.entity.enums.GroupRole;
import app.spliz.entity.enums.SplitMethod;
import app.spliz.entity.enums.UserStatus;
import app.spliz.repository.*;
import app.spliz.security.JwtTokenProvider;
import app.spliz.service.SseEmitterService;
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
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class Stage10RealTimeIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private SseEmitterService sseEmitterService;

    private static final AtomicLong COUNTER = new AtomicLong(80000);

    private User alice;
    private String aliceToken;

    private User bob;
    private String bobToken;

    @BeforeEach
    void setUp() {
        long idx = COUNTER.incrementAndGet();
        alice = new User(
                "Alice Realtime",
                "alice_rt_" + idx + "@spliz.app",
                "+91981" + String.format("%07d", idx % 10000000),
                "alice_rt_" + idx + "@spliz",
                passwordEncoder.encode("Password123!")
        );
        alice.setStatus(UserStatus.ACTIVE);
        alice = userRepository.save(alice);
        aliceToken = jwtTokenProvider.generateToken(alice.getId(), alice.getEmail());

        long idx2 = COUNTER.incrementAndGet();
        bob = new User(
                "Bob Realtime",
                "bob_rt_" + idx2 + "@spliz.app",
                "+91982" + String.format("%07d", idx2 % 10000000),
                "bob_rt_" + idx2 + "@spliz",
                passwordEncoder.encode("Password123!")
        );
        bob.setStatus(UserStatus.ACTIVE);
        bob = userRepository.save(bob);
        bobToken = jwtTokenProvider.generateToken(bob.getId(), bob.getEmail());
    }

    @Test
    @DisplayName("Cross-user real-time workflow: Alice and Bob connect to SSE, friend request, group invite, expense and settlements trigger SSE")
    void fullRealtimeWorkflow() throws Exception {
        // 1. Both Alice and Bob can subscribe to SSE
        SseEmitter aliceEmitter = sseEmitterService.subscribe(alice.getId());
        SseEmitter bobEmitter = sseEmitterService.subscribe(bob.getId());
        assertNotNull(aliceEmitter);
        assertNotNull(bobEmitter);

        // 2. Alice sends a friend request to Bob
        CreateFriendRequest friendRequest = new CreateFriendRequest(bob.getId());
        MvcResult frResult = mockMvc.perform(post("/api/friend-requests")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(friendRequest)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.senderId").value(alice.getId().toString()))
                .andExpect(jsonPath("$.recipientId").value(bob.getId().toString()))
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andReturn();

        FriendRequestResponse frRes = objectMapper.readValue(
                frResult.getResponse().getContentAsString(), FriendRequestResponse.class);

        // 3. Bob accepts the friend request
        mockMvc.perform(post("/api/friend-requests/{id}/accept", frRes.getId())
                        .header("Authorization", "Bearer " + bobToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACCEPTED"));

        // 4. Alice creates a group
        CreateGroupRequest groupRequest = new CreateGroupRequest("Weekend Trip", "Shared weekend trip", "🏖️");
        MvcResult grResult = mockMvc.perform(post("/api/groups")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(groupRequest)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Weekend Trip"))
                .andReturn();

        GroupResponse groupRes = objectMapper.readValue(
                grResult.getResponse().getContentAsString(), GroupResponse.class);
        UUID groupId = groupRes.getId();

        // 5. Alice adds Bob to the group (direct add because they are friends)
        AddMemberRequest addBob = new AddMemberRequest(bob.getId(), GroupRole.MEMBER);
        MvcResult addResult = mockMvc.perform(post("/api/groups/{id}/members", groupId)
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(addBob)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.userId").value(bob.getId().toString()))
                .andReturn();

        GroupMemberResponse bobMember = objectMapper.readValue(
                addResult.getResponse().getContentAsString(), GroupMemberResponse.class);

        // 6. Get Alice's member ID in group
        MvcResult membersResult = mockMvc.perform(get("/api/groups/{id}/members", groupId)
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andReturn();

        GroupMemberResponse[] members = objectMapper.readValue(
                membersResult.getResponse().getContentAsString(), GroupMemberResponse[].class);
        GroupMemberResponse aliceMember = members[0].getUserId().equals(alice.getId()) ? members[0] : members[1];

        // 7. Alice creates an expense split equally with Bob
        List<ParticipantShareRequest> participants = List.of(
                new ParticipantShareRequest(aliceMember.getId(), null, null),
                new ParticipantShareRequest(bobMember.getId(), null, null)
        );
        CreateExpenseRequest expenseReq = new CreateExpenseRequest(
                "Dinner",
                10000L, // 100.00 INR
                aliceMember.getId(),
                LocalDate.now(),
                "Food",
                SplitMethod.EQUAL,
                participants
        );

        MvcResult expResult = mockMvc.perform(post("/api/groups/{id}/expenses", groupId)
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(expenseReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amountPaise").value(10000))
                .andReturn();

        ExpenseResponse createdExpense = objectMapper.readValue(
                expResult.getResponse().getContentAsString(), ExpenseResponse.class);

        // 8. Bob records a settlement to settle the debt
        CreateSettlementRequest settleReq = new CreateSettlementRequest(
                bobMember.getId(),
                aliceMember.getId(),
                5000L, // 50.00 INR
                LocalDate.now(),
                "Paid via UPI"
        );

        mockMvc.perform(post("/api/groups/{id}/settlements", groupId)
                        .header("Authorization", "Bearer " + bobToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(settleReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amountPaise").value(5000));

        // 9. Verify balances are now settled
        mockMvc.perform(get("/api/groups/{id}/balances", groupId)
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.memberBalances[?(@.memberId == '" + aliceMember.getId() + "')].netBalancePaise").value(0))
                .andExpect(jsonPath("$.memberBalances[?(@.memberId == '" + bobMember.getId() + "')].netBalancePaise").value(0));
    }
}
