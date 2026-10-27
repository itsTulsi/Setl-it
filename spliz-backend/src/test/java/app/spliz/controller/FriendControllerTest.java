package app.spliz.controller;

import app.spliz.dto.CreateFriendRequest;
import app.spliz.dto.CreateGroupRequest;
import app.spliz.dto.CreateInvitationRequest;
import app.spliz.entity.*;
import app.spliz.entity.enums.FriendRequestStatus;
import app.spliz.entity.enums.GroupRole;
import app.spliz.entity.enums.InvitationStatus;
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
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class FriendControllerTest {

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
    private FriendRequestRepository friendRequestRepository;

    @Autowired
    private GroupRepository groupRepository;

    @Autowired
    private GroupMemberRepository groupMemberRepository;

    @Autowired
    private GroupInvitationRepository groupInvitationRepository;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private static final AtomicLong COUNTER = new AtomicLong(70000);

    private User alice;
    private String aliceToken;

    private User bob;
    private String bobToken;

    private User charlie;
    private String charlieToken;

    private User david;
    private String davidToken;

    private User createTestUser(String baseName, boolean friendsCanSeeEmail) {
        long idx = COUNTER.incrementAndGet();
        User user = new User(
                baseName + " " + idx,
                baseName.toLowerCase() + "_" + idx + "@test.com",
                "+9198" + String.format("%08d", idx % 100000000L),
                baseName.toLowerCase() + "_" + idx + "@upi",
                passwordEncoder.encode("Password123!")
        );
        user.setStatus(UserStatus.ACTIVE);
        user.setEmailVerified(true);
        user.setMobileVerified(true);
        User saved = userRepository.save(user);

        UserPreferences prefs = new UserPreferences(saved);
        userPreferencesRepository.save(prefs);

        UserPrivacy priv = new UserPrivacy(saved);
        priv.setFriendsCanSeeEmail(friendsCanSeeEmail);
        userPrivacyRepository.save(priv);

        return saved;
    }

    private Group createTestGroup(User owner, String name) {
        Group group = new Group(name, "Trip expenses", "🌴", owner);
        Group savedGroup = groupRepository.save(group);
        GroupMember member = new GroupMember(savedGroup, owner, GroupRole.OWNER);
        groupMemberRepository.save(member);
        return savedGroup;
    }

    @BeforeEach
    void setUp() {
        alice = createTestUser("Alice", false);
        aliceToken = jwtTokenProvider.generateToken(alice.getId(), alice.getEmail());

        bob = createTestUser("Bob", true); // Bob allows friends to see email
        bobToken = jwtTokenProvider.generateToken(bob.getId(), bob.getEmail());

        charlie = createTestUser("Charlie", false);
        charlieToken = jwtTokenProvider.generateToken(charlie.getId(), charlie.getEmail());

        david = createTestUser("David", false);
        davidToken = jwtTokenProvider.generateToken(david.getId(), david.getEmail());
    }

    @Test
    @DisplayName("7. Sending a friend request creates a pending request, not an accepted friendship")
    void sendFriendRequest_createsPendingRequest() throws Exception {
        CreateFriendRequest request = new CreateFriendRequest(bob.getId());

        mockMvc.perform(post("/api/friend-requests")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.senderId").value(alice.getId().toString()))
                .andExpect(jsonPath("$.recipientId").value(bob.getId().toString()))
                .andExpect(jsonPath("$.status").value("PENDING"));

        // Verify NOT accepted friends yet
        assertFalse(friendRequestRepository.areFriends(alice.getId(), bob.getId()));
    }

    @Test
    @DisplayName("8. Self-requests are rejected")
    void sendFriendRequest_selfRequest_rejected() throws Exception {
        CreateFriendRequest request = new CreateFriendRequest(alice.getId());

        mockMvc.perform(post("/api/friend-requests")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    @DisplayName("9. Duplicate pending requests are prevented")
    void sendFriendRequest_duplicatePending_rejectedWith409() throws Exception {
        // Send first request
        FriendRequest fr = new FriendRequest(alice, bob);
        fr.setStatus(FriendRequestStatus.PENDING);
        friendRequestRepository.save(fr);

        CreateFriendRequest request = new CreateFriendRequest(bob.getId());

        // Attempting to send again in the same direction -> 409 Conflict
        mockMvc.perform(post("/api/friend-requests")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"));
    }

    @Test
    @DisplayName("10. Reverse-direction requests follow documented behavior (prevent duplicate pending)")
    void sendFriendRequest_reverseDirection_rejectedWith409() throws Exception {
        // Alice sent pending request to Bob
        FriendRequest fr = new FriendRequest(alice, bob);
        fr.setStatus(FriendRequestStatus.PENDING);
        friendRequestRepository.save(fr);

        // Bob now tries to send friend request to Alice -> 409 Conflict
        CreateFriendRequest request = new CreateFriendRequest(alice.getId());

        mockMvc.perform(post("/api/friend-requests")
                        .header("Authorization", "Bearer " + bobToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"));
    }

    @Test
    @DisplayName("11. Only the recipient can accept or decline a request")
    void acceptAndDecline_authorizationEnforced() throws Exception {
        // Alice sent request to Bob
        FriendRequest fr = new FriendRequest(alice, bob);
        fr.setStatus(FriendRequestStatus.PENDING);
        FriendRequest saved = friendRequestRepository.save(fr);

        // Alice (sender) tries to accept -> 403 Forbidden
        mockMvc.perform(post("/api/friend-requests/" + saved.getId() + "/accept")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isForbidden());

        // Charlie (stranger) tries to accept -> 403 Forbidden
        mockMvc.perform(post("/api/friend-requests/" + saved.getId() + "/accept")
                        .header("Authorization", "Bearer " + charlieToken))
                .andExpect(status().isForbidden());

        // Charlie (stranger) tries to decline -> 403 Forbidden
        mockMvc.perform(post("/api/friend-requests/" + saved.getId() + "/decline")
                        .header("Authorization", "Bearer " + charlieToken))
                .andExpect(status().isForbidden());

        // Bob (recipient) accepts -> 200 OK
        mockMvc.perform(post("/api/friend-requests/" + saved.getId() + "/accept")
                        .header("Authorization", "Bearer " + bobToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACCEPTED"));
    }

    @Test
    @DisplayName("12. Only the sender can cancel an outgoing request")
    void cancelFriendRequest_authorizationEnforced() throws Exception {
        // Alice sent request to Bob
        FriendRequest fr = new FriendRequest(alice, bob);
        fr.setStatus(FriendRequestStatus.PENDING);
        FriendRequest saved = friendRequestRepository.save(fr);

        // Bob (recipient) tries to cancel -> 403 Forbidden
        mockMvc.perform(delete("/api/friend-requests/" + saved.getId())
                        .header("Authorization", "Bearer " + bobToken))
                .andExpect(status().isForbidden());

        // Charlie (stranger) tries to cancel -> 403 Forbidden
        mockMvc.perform(delete("/api/friend-requests/" + saved.getId())
                        .header("Authorization", "Bearer " + charlieToken))
                .andExpect(status().isForbidden());

        // Alice (sender) cancels -> 204 No Content
        mockMvc.perform(delete("/api/friend-requests/" + saved.getId())
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isNoContent());

        // Verify status is CANCELLED
        FriendRequest updated = friendRequestRepository.findById(saved.getId()).orElseThrow();
        assertEquals(FriendRequestStatus.CANCELLED, updated.getStatus());
    }

    @Test
    @DisplayName("13. Declined or cancelled requests do not establish friendship")
    void declinedOrCancelled_doesNotEstablishFriendship() throws Exception {
        // Declined case
        FriendRequest fr1 = new FriendRequest(alice, bob);
        fr1.setStatus(FriendRequestStatus.PENDING);
        FriendRequest saved1 = friendRequestRepository.save(fr1);

        mockMvc.perform(post("/api/friend-requests/" + saved1.getId() + "/decline")
                        .header("Authorization", "Bearer " + bobToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DECLINED"));

        assertFalse(friendRequestRepository.areFriends(alice.getId(), bob.getId()));

        // Cancelled case
        FriendRequest fr2 = new FriendRequest(alice, charlie);
        fr2.setStatus(FriendRequestStatus.PENDING);
        FriendRequest saved2 = friendRequestRepository.save(fr2);

        mockMvc.perform(delete("/api/friend-requests/" + saved2.getId())
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isNoContent());

        assertFalse(friendRequestRepository.areFriends(alice.getId(), charlie.getId()));
    }

    @Test
    @DisplayName("14. Accepted requests establish friendship correctly")
    void acceptFriendRequest_establishesFriendship() throws Exception {
        FriendRequest fr = new FriendRequest(alice, bob);
        fr.setStatus(FriendRequestStatus.PENDING);
        FriendRequest saved = friendRequestRepository.save(fr);

        mockMvc.perform(post("/api/friend-requests/" + saved.getId() + "/accept")
                        .header("Authorization", "Bearer " + bobToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACCEPTED"));

        // Both Alice and Bob recognize each other as friends
        assertTrue(friendRequestRepository.areFriends(alice.getId(), bob.getId()));
        assertTrue(friendRequestRepository.areFriends(bob.getId(), alice.getId()));

        // Alice sees Bob in GET /api/friends
        mockMvc.perform(get("/api/friends")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].userId").value(bob.getId().toString()))
                .andExpect(jsonPath("$[0].displayName").value(bob.getDisplayName()))
                .andExpect(jsonPath("$[0].email").value(bob.getEmail())); // Bob opted into friendsCanSeeEmail

        // Bob sees Alice in GET /api/friends
        mockMvc.perform(get("/api/friends")
                        .header("Authorization", "Bearer " + bobToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].userId").value(alice.getId().toString()))
                .andExpect(jsonPath("$[0].email").doesNotExist()); // Alice opted out of friendsCanSeeEmail
    }

    @Test
    @DisplayName("15. Removing a friendship works and does not affect unrelated relationships")
    void removeFriend_unrelatedRelationshipsUnaffected() throws Exception {
        // Alice is friends with Bob
        FriendRequest fr1 = new FriendRequest(alice, bob);
        fr1.setStatus(FriendRequestStatus.ACCEPTED);
        friendRequestRepository.save(fr1);

        // Alice is also friends with Charlie
        FriendRequest fr2 = new FriendRequest(alice, charlie);
        fr2.setStatus(FriendRequestStatus.ACCEPTED);
        friendRequestRepository.save(fr2);

        // Alice removes Bob
        mockMvc.perform(delete("/api/friends/" + bob.getId())
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isNoContent());

        // Alice and Bob are no longer friends
        assertFalse(friendRequestRepository.areFriends(alice.getId(), bob.getId()));

        // Alice and Charlie are STILL friends!
        assertTrue(friendRequestRepository.areFriends(alice.getId(), charlie.getId()));

        // Alice's friends list now contains only Charlie
        mockMvc.perform(get("/api/friends")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].userId").value(charlie.getId().toString()));
    }

    @Test
    @DisplayName("16. Users cannot manipulate another user's request IDs")
    void requestManipulation_rejected() throws Exception {
        // Alice sent request to Bob
        FriendRequest fr = new FriendRequest(alice, bob);
        fr.setStatus(FriendRequestStatus.PENDING);
        FriendRequest saved = friendRequestRepository.save(fr);

        // Charlie (unauthorized third-party) tries to accept -> 403
        mockMvc.perform(post("/api/friend-requests/" + saved.getId() + "/accept")
                        .header("Authorization", "Bearer " + charlieToken))
                .andExpect(status().isForbidden());

        // Charlie tries to delete -> 403
        mockMvc.perform(delete("/api/friend-requests/" + saved.getId())
                        .header("Authorization", "Bearer " + charlieToken))
                .andExpect(status().isForbidden());

        // Non-existent request ID -> 404
        mockMvc.perform(post("/api/friend-requests/" + UUID.randomUUID() + "/accept")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("17. A pending group invitation does not grant membership")
    void pendingGroupInvitation_doesNotGrantMembership() throws Exception {
        Group group = createTestGroup(alice, "Goa Vacation");

        // Alice invites Charlie (pending)
        GroupInvitation invite = new GroupInvitation(
                group,
                alice,
                charlie,
                Instant.now().plus(7, ChronoUnit.DAYS)
        );
        groupInvitationRepository.save(invite);

        // Charlie is NOT an active member
        assertFalse(groupMemberRepository.existsByGroup_IdAndUser_IdAndLeftAtIsNull(group.getId(), charlie.getId()));

        // Charlie cannot read members or group details -> 403 Forbidden
        mockMvc.perform(get("/api/groups/" + group.getId() + "/members")
                        .header("Authorization", "Bearer " + charlieToken))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("18. Accepting a valid group invitation creates membership atomically")
    void acceptGroupInvitation_createsMembershipAtomically() throws Exception {
        Group group = createTestGroup(alice, "Road Trip");

        // Alice invites Charlie
        GroupInvitation invite = new GroupInvitation(
                group,
                alice,
                charlie,
                Instant.now().plus(7, ChronoUnit.DAYS)
        );
        GroupInvitation savedInvite = groupInvitationRepository.save(invite);

        // Charlie accepts
        mockMvc.perform(post("/api/group-invitations/" + savedInvite.getId() + "/accept")
                        .header("Authorization", "Bearer " + charlieToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACCEPTED"));

        // Charlie is now an active member
        assertTrue(groupMemberRepository.existsByGroup_IdAndUser_IdAndLeftAtIsNull(group.getId(), charlie.getId()));

        // Charlie can now access group members
        mockMvc.perform(get("/api/groups/" + group.getId() + "/members")
                        .header("Authorization", "Bearer " + charlieToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)));
    }

    @Test
    @DisplayName("19. Duplicate pending group invitations are prevented")
    void duplicateGroupInvitation_prevented() throws Exception {
        Group group = createTestGroup(alice, "Tech Meet");
        CreateInvitationRequest request = new CreateInvitationRequest(david.getId());

        // First invite succeeds
        mockMvc.perform(post("/api/groups/" + group.getId() + "/invitations")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated());

        // Second invite to same user while pending -> 409 Conflict
        mockMvc.perform(post("/api/groups/" + group.getId() + "/invitations")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"));
    }

    @Test
    @DisplayName("20. Unauthorized group invitations are rejected")
    void unauthorizedGroupInvitation_rejected() throws Exception {
        Group group = createTestGroup(alice, "Secret Group");
        CreateInvitationRequest request = new CreateInvitationRequest(david.getId());

        // Charlie is a non-member trying to invite David -> 403 Forbidden
        mockMvc.perform(post("/api/groups/" + group.getId() + "/invitations")
                        .header("Authorization", "Bearer " + charlieToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Incoming and outgoing friend requests listing")
    void listFriendRequests_incomingAndOutgoing() throws Exception {
        // Alice sent to Bob
        FriendRequest fr1 = new FriendRequest(alice, bob);
        fr1.setStatus(FriendRequestStatus.PENDING);
        friendRequestRepository.save(fr1);

        // Charlie sent to Bob
        FriendRequest fr2 = new FriendRequest(charlie, bob);
        fr2.setStatus(FriendRequestStatus.PENDING);
        friendRequestRepository.save(fr2);

        // Bob checks incoming requests -> sees 2 requests
        mockMvc.perform(get("/api/friend-requests?direction=incoming")
                        .header("Authorization", "Bearer " + bobToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)));

        // Alice checks outgoing requests -> sees 1 request
        mockMvc.perform(get("/api/friend-requests?direction=outgoing")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].recipientId").value(bob.getId().toString()));
    }
}
