package app.spliz.controller;

import app.spliz.dto.*;
import app.spliz.entity.Group;
import app.spliz.entity.GroupMember;
import app.spliz.entity.User;
import app.spliz.entity.enums.GroupRole;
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

import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class GroupControllerTest {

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
    private app.spliz.repository.FriendRequestRepository friendRequestRepository;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private static final AtomicLong COUNTER = new AtomicLong(20000);

    private User testUser1;
    private String token1;

    private User testUser2;
    private String token2;

    private User testUser3;
    private String token3;

    private User createTestUser(String prefix) {
        long id = COUNTER.incrementAndGet();
        User user = new User();
        user.setDisplayName(prefix + " User");
        user.setEmail(prefix.toLowerCase() + "_" + id + "@example.com");
        user.setMobileE164("+9198" + String.format("%08d", id));
        user.setUpiId(prefix.toLowerCase() + "_" + id + "@okhdfc");
        user.setPasswordHash(passwordEncoder.encode("Password123!"));
        user.setStatus(UserStatus.ACTIVE);
        return userRepository.save(user);
    }

    @BeforeEach
    void setUp() {
        testUser1 = createTestUser("Alice");
        token1 = jwtTokenProvider.generateToken(testUser1.getId(), testUser1.getEmail());

        testUser2 = createTestUser("Bob");
        token2 = jwtTokenProvider.generateToken(testUser2.getId(), testUser2.getEmail());

        testUser3 = createTestUser("Charlie");
        token3 = jwtTokenProvider.generateToken(testUser3.getId(), testUser3.getEmail());

        // Establish friendships so direct add works for existing tests
        app.spliz.entity.FriendRequest fr1 = new app.spliz.entity.FriendRequest(testUser1, testUser2);
        fr1.setStatus(app.spliz.entity.enums.FriendRequestStatus.ACCEPTED);
        friendRequestRepository.save(fr1);

        app.spliz.entity.FriendRequest fr2 = new app.spliz.entity.FriendRequest(testUser1, testUser3);
        fr2.setStatus(app.spliz.entity.enums.FriendRequestStatus.ACCEPTED);
        friendRequestRepository.save(fr2);
    }

    @Test
    @DisplayName("Should successfully create a group with the caller as OWNER member")
    void testCreateGroup() throws Exception {
        CreateGroupRequest request = new CreateGroupRequest("Trip to Goa", "Beach and party expenses", "🏖️");

        MvcResult result = mockMvc.perform(post("/api/groups")
                        .header("Authorization", "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNotEmpty())
                .andExpect(jsonPath("$.name").value("Trip to Goa"))
                .andExpect(jsonPath("$.description").value("Beach and party expenses"))
                .andExpect(jsonPath("$.emoji").value("🏖️"))
                .andExpect(jsonPath("$.ownerId").value(testUser1.getId().toString()))
                .andExpect(jsonPath("$.ownerName").value(testUser1.getDisplayName()))
                .andExpect(jsonPath("$.currentUserRole").value("OWNER"))
                .andExpect(jsonPath("$.memberCount").value(1))
                .andExpect(jsonPath("$.members[0].userId").value(testUser1.getId().toString()))
                .andExpect(jsonPath("$.members[0].role").value("OWNER"))
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        UUID groupId = UUID.fromString(json.get("id").asText());

        // Verify database persistence
        Group persistedGroup = groupRepository.findById(groupId).orElseThrow();
        assertEquals("Trip to Goa", persistedGroup.getName());
        assertEquals(testUser1.getId(), persistedGroup.getOwner().getId());

        GroupMember ownerMember = groupMemberRepository.findByGroup_IdAndUser_Id(groupId, testUser1.getId()).orElseThrow();
        assertEquals(GroupRole.OWNER, ownerMember.getRole());
        assertNull(ownerMember.getLeftAt());
    }

    @Test
    @DisplayName("Should reject group creation with blank name and return 400 VALIDATION_ERROR")
    void testCreateGroupValidationFailure() throws Exception {
        CreateGroupRequest invalidRequest = new CreateGroupRequest("", "Some description", "👥");

        mockMvc.perform(post("/api/groups")
                        .header("Authorization", "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidRequest)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors.name").isNotEmpty());
    }

    @Test
    @DisplayName("Should list only groups accessible to the authenticated user")
    void testListUserGroups() throws Exception {
        // Alice creates Group 1
        CreateGroupRequest req1 = new CreateGroupRequest("Alice Group", null, "🎨");
        MvcResult res1 = mockMvc.perform(post("/api/groups")
                        .header("Authorization", "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req1)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID group1Id = UUID.fromString(objectMapper.readTree(res1.getResponse().getContentAsString()).get("id").asText());

        // Bob creates Group 2
        CreateGroupRequest req2 = new CreateGroupRequest("Bob Group", null, "⚽");
        mockMvc.perform(post("/api/groups")
                        .header("Authorization", "Bearer " + token2)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req2)))
                .andExpect(status().isCreated());

        // Alice lists her groups: should only see Group 1
        mockMvc.perform(get("/api/groups")
                        .header("Authorization", "Bearer " + token1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(group1Id.toString()))
                .andExpect(jsonPath("$[0].name").value("Alice Group"));

        // Alice adds Bob to Group 1
        mockMvc.perform(post("/api/groups/" + group1Id + "/members")
                        .header("Authorization", "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddMemberRequest(testUser2.getId(), GroupRole.MEMBER))))
                .andExpect(status().isCreated());

        // Now Bob lists his groups: should see both Group 2 (owner) and Group 1 (member)
        mockMvc.perform(get("/api/groups")
                        .header("Authorization", "Bearer " + token2))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));
    }

    @Test
    @DisplayName("Should retrieve group details and member list for authorized member")
    void testGetGroupDetails() throws Exception {
        CreateGroupRequest req = new CreateGroupRequest("Road Trip", "Fun trip", "🚗");
        MvcResult res = mockMvc.perform(post("/api/groups")
                        .header("Authorization", "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID groupId = UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText());

        // Add Bob as MEMBER
        mockMvc.perform(post("/api/groups/" + groupId + "/members")
                        .header("Authorization", "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddMemberRequest(testUser2.getId(), GroupRole.MEMBER))))
                .andExpect(status().isCreated());

        // Bob retrieves group details
        mockMvc.perform(get("/api/groups/" + groupId)
                        .header("Authorization", "Bearer " + token2))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(groupId.toString()))
                .andExpect(jsonPath("$.name").value("Road Trip"))
                .andExpect(jsonPath("$.currentUserRole").value("MEMBER"))
                .andExpect(jsonPath("$.memberCount").value(2))
                .andExpect(jsonPath("$.members.length()").value(2));
    }

    @Test
    @DisplayName("Should reject retrieval of group details by non-member and return 403 FORBIDDEN")
    void testGetGroupDetailsUnauthorized() throws Exception {
        CreateGroupRequest req = new CreateGroupRequest("Private Clan", "Secret", "🔒");
        MvcResult res = mockMvc.perform(post("/api/groups")
                        .header("Authorization", "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID groupId = UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText());

        // Charlie (not in group) attempts to access
        mockMvc.perform(get("/api/groups/" + groupId)
                        .header("Authorization", "Bearer " + token3))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    @DisplayName("Should allow OWNER and ADMIN to update group details, but forbid regular MEMBER")
    void testUpdateGroupDetails() throws Exception {
        CreateGroupRequest req = new CreateGroupRequest("Initial Name", "Initial Desc", "🚀");
        MvcResult res = mockMvc.perform(post("/api/groups")
                        .header("Authorization", "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID groupId = UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText());

        // Add Bob as ADMIN and Charlie as MEMBER
        mockMvc.perform(post("/api/groups/" + groupId + "/members")
                        .header("Authorization", "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddMemberRequest(testUser2.getId(), GroupRole.ADMIN))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/groups/" + groupId + "/members")
                        .header("Authorization", "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddMemberRequest(testUser3.getId(), GroupRole.MEMBER))))
                .andExpect(status().isCreated());

        // Bob (ADMIN) updates group
        UpdateGroupRequest updateReq = new UpdateGroupRequest("Updated by Admin", "New desc", "🌟");
        mockMvc.perform(patch("/api/groups/" + groupId)
                        .header("Authorization", "Bearer " + token2)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Updated by Admin"))
                .andExpect(jsonPath("$.emoji").value("🌟"));

        // Charlie (MEMBER) attempts update -> 403 FORBIDDEN
        UpdateGroupRequest forbiddenReq = new UpdateGroupRequest("Hacked by Member", null, null);
        mockMvc.perform(patch("/api/groups/" + groupId)
                        .header("Authorization", "Bearer " + token3)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(forbiddenReq)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    @DisplayName("Should add member by email or userId, and reject duplicate membership with 409 CONFLICT")
    void testAddMemberAndRejectDuplicate() throws Exception {
        CreateGroupRequest req = new CreateGroupRequest("Team Spliz", null, "💻");
        MvcResult res = mockMvc.perform(post("/api/groups")
                        .header("Authorization", "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID groupId = UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText());

        // Add Bob by Email
        AddMemberRequest addByEmail = new AddMemberRequest(testUser2.getEmail(), GroupRole.MEMBER);
        mockMvc.perform(post("/api/groups/" + groupId + "/members")
                        .header("Authorization", "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(addByEmail)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.userId").value(testUser2.getId().toString()))
                .andExpect(jsonPath("$.role").value("MEMBER"));

        // Attempt duplicate add -> 409 CONFLICT
        mockMvc.perform(post("/api/groups/" + groupId + "/members")
                        .header("Authorization", "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(addByEmail)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"));
    }

    @Test
    @DisplayName("Should allow member to leave and allow owner to remove members, preserving history")
    void testRemoveMember() throws Exception {
        CreateGroupRequest req = new CreateGroupRequest("Colleagues", null, "☕");
        MvcResult res = mockMvc.perform(post("/api/groups")
                        .header("Authorization", "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID groupId = UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText());

        // Add Bob and Charlie
        mockMvc.perform(post("/api/groups/" + groupId + "/members")
                        .header("Authorization", "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddMemberRequest(testUser2.getId(), GroupRole.MEMBER))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/groups/" + groupId + "/members")
                        .header("Authorization", "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddMemberRequest(testUser3.getId(), GroupRole.MEMBER))))
                .andExpect(status().isCreated());

        // Bob leaves voluntarily
        mockMvc.perform(delete("/api/groups/" + groupId + "/members/" + testUser2.getId())
                        .header("Authorization", "Bearer " + token2))
                .andExpect(status().isNoContent());

        // Verify Bob's left_at timestamp was set
        GroupMember bobMembership = groupMemberRepository.findByGroup_IdAndUser_Id(groupId, testUser2.getId()).orElseThrow();
        assertNotNull(bobMembership.getLeftAt());

        // Alice (owner) removes Charlie
        mockMvc.perform(delete("/api/groups/" + groupId + "/members/" + testUser3.getId())
                        .header("Authorization", "Bearer " + token1))
                .andExpect(status().isNoContent());

        // Active member count is now 1 (only Alice remains)
        assertEquals(1, groupMemberRepository.countByGroup_IdAndLeftAtIsNull(groupId));
    }

    @Test
    @DisplayName("Should reject owner leaving when other active members remain")
    void testOwnerCannotLeaveWithActiveMembers() throws Exception {
        CreateGroupRequest req = new CreateGroupRequest("Family Budget", null, "🏡");
        MvcResult res = mockMvc.perform(post("/api/groups")
                        .header("Authorization", "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID groupId = UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText());

        // Add Bob
        mockMvc.perform(post("/api/groups/" + groupId + "/members")
                        .header("Authorization", "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddMemberRequest(testUser2.getId(), GroupRole.MEMBER))))
                .andExpect(status().isCreated());

        // Alice (OWNER) tries to leave -> 400 BAD_REQUEST
        mockMvc.perform(delete("/api/groups/" + groupId + "/members/" + testUser1.getId())
                        .header("Authorization", "Bearer " + token1))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("BAD_REQUEST"));
    }

    @Test
    @DisplayName("Should allow owner to archive group, making it inaccessible to subsequent requests")
    void testArchiveGroup() throws Exception {
        CreateGroupRequest req = new CreateGroupRequest("Old Trip", null, "📦");
        MvcResult res = mockMvc.perform(post("/api/groups")
                        .header("Authorization", "Bearer " + token1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID groupId = UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText());

        // Alice (OWNER) archives group
        mockMvc.perform(delete("/api/groups/" + groupId)
                        .header("Authorization", "Bearer " + token1))
                .andExpect(status().isNoContent());

        // Subsequent lookup returns 404 NOT_FOUND
        mockMvc.perform(get("/api/groups/" + groupId)
                        .header("Authorization", "Bearer " + token1))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    @DisplayName("Should reject unauthenticated requests to group endpoints with 401 UNAUTHENTICATED")
    void testUnauthenticatedAccess() throws Exception {
        mockMvc.perform(get("/api/groups"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));

        mockMvc.perform(post("/api/groups")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Test\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
    }

    @Test
    @DisplayName("Should return 404 NOT_FOUND for nonexistent group ID")
    void testNonExistentGroup() throws Exception {
        UUID randomId = UUID.randomUUID();
        mockMvc.perform(get("/api/groups/" + randomId)
                        .header("Authorization", "Bearer " + token1))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }
}
