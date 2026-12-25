package app.spliz.controller;

import app.spliz.dto.AddMemberRequest;
import app.spliz.dto.CreateGroupRequest;
import app.spliz.dto.CreateInvitationRequest;
import app.spliz.entity.FriendRequest;
import app.spliz.entity.Group;
import app.spliz.entity.GroupInvitation;
import app.spliz.entity.GroupMember;
import app.spliz.entity.User;
import app.spliz.entity.enums.FriendRequestStatus;
import app.spliz.entity.enums.GroupRole;
import app.spliz.entity.enums.InvitationStatus;
import app.spliz.entity.enums.UserStatus;
import app.spliz.repository.FriendRequestRepository;
import app.spliz.repository.GroupInvitationRepository;
import app.spliz.repository.GroupMemberRepository;
import app.spliz.repository.GroupRepository;
import app.spliz.repository.UserRepository;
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

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class GroupInvitationControllerTest {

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
    private GroupInvitationRepository groupInvitationRepository;

    @Autowired
    private FriendRequestRepository friendRequestRepository;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private static final AtomicLong COUNTER = new AtomicLong(40000);

    private User alice;
    private String aliceToken;

    private User bob;
    private String bobToken;

    private User charlie;
    private String charlieToken;

    private User david;
    private String davidToken;

    private User createTestUser(String prefix) {
        long id = COUNTER.incrementAndGet();
        User user = new User();
        user.setDisplayName(prefix + " User");
        user.setEmail(prefix.toLowerCase() + "_" + id + "@example.com");
        user.setMobileE164("+9197" + String.format("%08d", id % 100000000L));
        user.setUpiId(prefix.toLowerCase() + "_" + id + "@spliz");
        user.setPasswordHash(passwordEncoder.encode("Password123!"));
        user.setStatus(UserStatus.ACTIVE);
        return userRepository.save(user);
    }

    private Group createTestGroup(User owner, String name) {
        Group group = new Group(name, "Test description", "🎉", owner);
        Group savedGroup = groupRepository.save(group);
        GroupMember ownerMember = new GroupMember(savedGroup, owner, GroupRole.OWNER);
        groupMemberRepository.save(ownerMember);
        return savedGroup;
    }

    @BeforeEach
    void setUp() {
        alice = createTestUser("Alice");
        aliceToken = jwtTokenProvider.generateToken(alice.getId(), alice.getEmail());

        bob = createTestUser("Bob");
        bobToken = jwtTokenProvider.generateToken(bob.getId(), bob.getEmail());

        charlie = createTestUser("Charlie");
        charlieToken = jwtTokenProvider.generateToken(charlie.getId(), charlie.getEmail());

        david = createTestUser("David");
        davidToken = jwtTokenProvider.generateToken(david.getId(), david.getEmail());
    }

    // =========================================================
    // 1. Direct Add for Accepted Friend vs Pending Invite for Non-Friend
    // =========================================================

    @Test
    @DisplayName("Direct add: An accepted friend can be added directly by owner, creating immediate membership")
    void addMember_acceptedFriend_directAdd() throws Exception {
        Group group = createTestGroup(alice, "Goa Trip");

        // Make Alice and Bob accepted friends
        FriendRequest fr = new FriendRequest(alice, bob);
        fr.setStatus(FriendRequestStatus.ACCEPTED);
        friendRequestRepository.save(fr);

        AddMemberRequest request = new AddMemberRequest(bob.getId(), GroupRole.MEMBER);

        mockMvc.perform(post("/api/groups/" + group.getId() + "/members")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.userId").value(bob.getId().toString()))
                .andExpect(jsonPath("$.role").value("MEMBER"))
                .andExpect(jsonPath("$.pendingInvite").value(false))
                .andExpect(jsonPath("$.joinedAt").isNotEmpty());

        // Verify Bob is now an active member
        assertTrue(groupMemberRepository.existsByGroup_IdAndUser_IdAndLeftAtIsNull(group.getId(), bob.getId()));
    }

    @Test
    @DisplayName("Non-friend add: When target is not a friend, creates a pending invitation and no immediate membership")
    void addMember_nonFriend_createsPendingInvitation() throws Exception {
        Group group = createTestGroup(alice, "Himalayas Trek");

        // Alice and Charlie are NOT friends
        AddMemberRequest request = new AddMemberRequest(charlie.getId(), GroupRole.MEMBER);

        mockMvc.perform(post("/api/groups/" + group.getId() + "/members")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.userId").value(charlie.getId().toString()))
                .andExpect(jsonPath("$.pendingInvite").value(true))
                .andExpect(jsonPath("$.invitationId").isNotEmpty())
                .andExpect(jsonPath("$.invitationStatus").value("PENDING"))
                .andExpect(jsonPath("$.joinedAt").doesNotExist());

        // Verify Charlie is NOT an active member
        assertFalse(groupMemberRepository.existsByGroup_IdAndUser_IdAndLeftAtIsNull(group.getId(), charlie.getId()));

        // Verify a pending invitation exists
        assertTrue(groupInvitationRepository.existsByGroup_IdAndInvitee_IdAndStatus(
                group.getId(), charlie.getId(), InvitationStatus.PENDING));
    }

    // =========================================================
    // 2. Explicit Group Invitation Endpoint: POST /api/groups/{id}/invitations
    // =========================================================

    @Test
    @DisplayName("Owner can create a pending invitation via POST /api/groups/{id}/invitations")
    void createInvitation_asOwner_success() throws Exception {
        Group group = createTestGroup(alice, "Tech Conference");
        CreateInvitationRequest request = new CreateInvitationRequest(david.getId());

        mockMvc.perform(post("/api/groups/" + group.getId() + "/invitations")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.groupId").value(group.getId().toString()))
                .andExpect(jsonPath("$.groupName").value("Tech Conference"))
                .andExpect(jsonPath("$.inviterId").value(alice.getId().toString()))
                .andExpect(jsonPath("$.inviteeId").value(david.getId().toString()))
                .andExpect(jsonPath("$.status").value("PENDING"));

        assertFalse(groupMemberRepository.existsByGroup_IdAndUser_IdAndLeftAtIsNull(group.getId(), david.getId()));
    }

    @Test
    @DisplayName("Regular member cannot invite others -> 403 FORBIDDEN")
    void createInvitation_asRegularMember_returns403() throws Exception {
        Group group = createTestGroup(alice, "Cooking Club");
        // Add Bob as regular member
        GroupMember bobMember = new GroupMember(group, bob, GroupRole.MEMBER);
        groupMemberRepository.save(bobMember);

        CreateInvitationRequest request = new CreateInvitationRequest(david.getId());

        mockMvc.perform(post("/api/groups/" + group.getId() + "/invitations")
                        .header("Authorization", "Bearer " + bobToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    @DisplayName("Non-member cannot invite others -> 403 FORBIDDEN")
    void createInvitation_asNonMember_returns403() throws Exception {
        Group group = createTestGroup(alice, "Secret Society");
        CreateInvitationRequest request = new CreateInvitationRequest(david.getId());

        mockMvc.perform(post("/api/groups/" + group.getId() + "/invitations")
                        .header("Authorization", "Bearer " + charlieToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    @DisplayName("Self invitation is rejected with 400 BAD_REQUEST")
    void createInvitation_selfInvite_returns400() throws Exception {
        Group group = createTestGroup(alice, "Solo Group");
        CreateInvitationRequest request = new CreateInvitationRequest(alice.getId());

        mockMvc.perform(post("/api/groups/" + group.getId() + "/invitations")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    @DisplayName("Inviting an already active member returns 409 CONFLICT")
    void createInvitation_alreadyActiveMember_returns409() throws Exception {
        Group group = createTestGroup(alice, "Gaming Squad");
        GroupMember bobMember = new GroupMember(group, bob, GroupRole.MEMBER);
        groupMemberRepository.save(bobMember);

        CreateInvitationRequest request = new CreateInvitationRequest(bob.getId());

        mockMvc.perform(post("/api/groups/" + group.getId() + "/invitations")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"));
    }

    @Test
    @DisplayName("Duplicate pending invitations are prevented with 409 CONFLICT")
    void createInvitation_duplicatePending_returns409() throws Exception {
        Group group = createTestGroup(alice, "Book Club");
        CreateInvitationRequest request = new CreateInvitationRequest(david.getId());

        // First invite succeeds
        mockMvc.perform(post("/api/groups/" + group.getId() + "/invitations")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated());

        // Duplicate invite fails with 409
        mockMvc.perform(post("/api/groups/" + group.getId() + "/invitations")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"));
    }

    // =========================================================
    // 3. Invitation Listing: GET /api/group-invitations & GET /api/groups/{id}/invitations
    // =========================================================

    @Test
    @DisplayName("GET /api/group-invitations?direction=incoming returns pending invitations for invitee")
    void getUserInvitations_incoming_success() throws Exception {
        Group group = createTestGroup(alice, "Music Jam");
        GroupInvitation invitation = new GroupInvitation(group, alice, bob, Instant.now().plus(7, ChronoUnit.DAYS));
        invitation.setStatus(InvitationStatus.PENDING);
        groupInvitationRepository.save(invitation);

        mockMvc.perform(get("/api/group-invitations?direction=incoming")
                        .header("Authorization", "Bearer " + bobToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].groupName").value("Music Jam"))
                .andExpect(jsonPath("$[0].inviterName").value(alice.getDisplayName()))
                .andExpect(jsonPath("$[0].status").value("PENDING"));
    }

    @Test
    @DisplayName("GET /api/groups/{groupId}/invitations allows owner to see pending invitations")
    void getGroupInvitations_asOwner_success() throws Exception {
        Group group = createTestGroup(alice, "Yoga Retreat");
        GroupInvitation invitation = new GroupInvitation(group, alice, bob, Instant.now().plus(7, ChronoUnit.DAYS));
        invitation.setStatus(InvitationStatus.PENDING);
        groupInvitationRepository.save(invitation);

        mockMvc.perform(get("/api/groups/" + group.getId() + "/invitations")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].inviteeName").value(bob.getDisplayName()));
    }

    // =========================================================
    // 4. Invitation Acceptance (Atomic member creation + status update)
    // =========================================================

    @Test
    @DisplayName("Accepting invitation creates membership and marks invitation ACCEPTED atomically")
    void acceptInvitation_atomicSuccess() throws Exception {
        Group group = createTestGroup(alice, "Hackathon Team");
        GroupInvitation invitation = new GroupInvitation(group, alice, bob, Instant.now().plus(7, ChronoUnit.DAYS));
        invitation.setStatus(InvitationStatus.PENDING);
        GroupInvitation savedInv = groupInvitationRepository.save(invitation);

        mockMvc.perform(post("/api/group-invitations/" + savedInv.getId() + "/accept")
                        .header("Authorization", "Bearer " + bobToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACCEPTED"))
                .andExpect(jsonPath("$.respondedAt").isNotEmpty());

        // Verify Bob is now an active member
        assertTrue(groupMemberRepository.existsByGroup_IdAndUser_IdAndLeftAtIsNull(group.getId(), bob.getId()));
        GroupMember member = groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(group.getId(), bob.getId()).orElseThrow();
        assertEquals(GroupRole.MEMBER, member.getRole());

        // Verify invitation status is persisted as ACCEPTED
        GroupInvitation updatedInv = groupInvitationRepository.findById(savedInv.getId()).orElseThrow();
        assertEquals(InvitationStatus.ACCEPTED, updatedInv.getStatus());
    }

    @Test
    @DisplayName("Unauthorized user cannot accept someone else's invitation -> 403 FORBIDDEN")
    void acceptInvitation_notInvitee_returns403() throws Exception {
        Group group = createTestGroup(alice, "Startup Project");
        GroupInvitation invitation = new GroupInvitation(group, alice, bob, Instant.now().plus(7, ChronoUnit.DAYS));
        invitation.setStatus(InvitationStatus.PENDING);
        GroupInvitation savedInv = groupInvitationRepository.save(invitation);

        // Charlie tries to accept Bob's invitation
        mockMvc.perform(post("/api/group-invitations/" + savedInv.getId() + "/accept")
                        .header("Authorization", "Bearer " + charlieToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    @DisplayName("Accepting expired invitation returns 400 BAD_REQUEST")
    void acceptInvitation_expired_returns400() throws Exception {
        Group group = createTestGroup(alice, "Expired Event");
        GroupInvitation invitation = new GroupInvitation(group, alice, bob, Instant.now().minus(1, ChronoUnit.DAYS));
        invitation.setStatus(InvitationStatus.PENDING);
        GroupInvitation savedInv = groupInvitationRepository.save(invitation);

        mockMvc.perform(post("/api/group-invitations/" + savedInv.getId() + "/accept")
                        .header("Authorization", "Bearer " + bobToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invitation has expired"));
    }

    // =========================================================
    // 5. Invitation Decline and Cancel
    // =========================================================

    @Test
    @DisplayName("Declining an invitation marks status as DECLINED and does not create membership")
    void declineInvitation_success() throws Exception {
        Group group = createTestGroup(alice, "Skiing Holiday");
        GroupInvitation invitation = new GroupInvitation(group, alice, bob, Instant.now().plus(7, ChronoUnit.DAYS));
        invitation.setStatus(InvitationStatus.PENDING);
        GroupInvitation savedInv = groupInvitationRepository.save(invitation);

        mockMvc.perform(post("/api/group-invitations/" + savedInv.getId() + "/decline")
                        .header("Authorization", "Bearer " + bobToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DECLINED"));

        assertFalse(groupMemberRepository.existsByGroup_IdAndUser_IdAndLeftAtIsNull(group.getId(), bob.getId()));
    }

    @Test
    @DisplayName("Inviter can cancel pending invitation via DELETE /api/group-invitations/{id}")
    void cancelInvitation_byInviter_success() throws Exception {
        Group group = createTestGroup(alice, "Cycling Club");
        GroupInvitation invitation = new GroupInvitation(group, alice, bob, Instant.now().plus(7, ChronoUnit.DAYS));
        invitation.setStatus(InvitationStatus.PENDING);
        GroupInvitation savedInv = groupInvitationRepository.save(invitation);

        mockMvc.perform(delete("/api/group-invitations/" + savedInv.getId())
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isNoContent());

        GroupInvitation updated = groupInvitationRepository.findById(savedInv.getId()).orElseThrow();
        assertEquals(InvitationStatus.CANCELLED, updated.getStatus());
    }

    @Test
    @DisplayName("Unauthenticated requests to invitation endpoints return 401 UNAUTHORIZED")
    void unauthenticatedAccess_returns401() throws Exception {
        mockMvc.perform(get("/api/group-invitations")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/group-invitations/" + UUID.randomUUID() + "/accept")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/group-invitations/" + UUID.randomUUID() + "/decline")).andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/api/group-invitations/" + UUID.randomUUID())).andExpect(status().isUnauthorized());
    }
}
