package app.spliz.controller;

import app.spliz.dto.*;
import app.spliz.entity.Group;
import app.spliz.entity.GroupMember;
import app.spliz.entity.User;
import app.spliz.entity.UserPreferences;
import app.spliz.entity.UserPrivacy;
import app.spliz.entity.enums.GroupRole;
import app.spliz.entity.enums.SplitMethod;
import app.spliz.entity.enums.UserStatus;
import app.spliz.repository.GroupMemberRepository;
import app.spliz.repository.GroupRepository;
import app.spliz.repository.UserPreferencesRepository;
import app.spliz.repository.UserPrivacyRepository;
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
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class UserControllerTest {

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
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private static final AtomicLong COUNTER = new AtomicLong(30000);

    private User alice;
    private String aliceToken;

    private User bob;
    private String bobToken;

    @BeforeEach
    void setUp() {
        alice = createTestUser("Alice");
        aliceToken = jwtTokenProvider.generateToken(alice.getId(), alice.getEmail());

        bob = createTestUser("Bob");
        bobToken = jwtTokenProvider.generateToken(bob.getId(), bob.getEmail());
    }

    private User createTestUser(String baseName) {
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
        userPrivacyRepository.save(priv);

        return saved;
    }

    // ==========================================
    // 1. Profile: GET /api/users/me
    // ==========================================

    @Test
    @DisplayName("GET /api/users/me returns authenticated user's profile without sensitive tokens or password hashes")
    void getMyProfile_authenticated_returnsProfile() throws Exception {
        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(alice.getId().toString()))
                .andExpect(jsonPath("$.displayName").value(alice.getDisplayName()))
                .andExpect(jsonPath("$.name").value(alice.getDisplayName()))
                .andExpect(jsonPath("$.email").value(alice.getEmail()))
                .andExpect(jsonPath("$.mobile").value(alice.getMobileE164()))
                .andExpect(jsonPath("$.mobileMasked").isNotEmpty())
                .andExpect(jsonPath("$.upiId").value(alice.getUpiId()))
                .andExpect(jsonPath("$.emailVerified").value(true))
                .andExpect(jsonPath("$.mobileVerified").value(true))
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist())
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.token").doesNotExist());
    }

    @Test
    @DisplayName("GET /api/users/me without token returns 401 UNAUTHORIZED")
    void getMyProfile_unauthenticated_returns401() throws Exception {
        mockMvc.perform(get("/api/users/me"))
                .andExpect(status().isUnauthorized());
    }

    // ==========================================
    // 2. Profile: PATCH /api/users/me
    // ==========================================

    @Test
    @DisplayName("PATCH /api/users/me successfully updates displayName")
    void updateMyProfile_displayName_success() throws Exception {
        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setDisplayName("Alice Wonder");

        mockMvc.perform(patch("/api/users/me")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Alice Wonder"))
                .andExpect(jsonPath("$.name").value("Alice Wonder"));

        User updated = userRepository.findById(alice.getId()).orElseThrow();
        assertEquals("Alice Wonder", updated.getDisplayName());
    }

    @Test
    @DisplayName("PATCH /api/users/me successfully updates mobile and resets mobileVerified to false")
    void updateMyProfile_mobile_resetsVerification() throws Exception {
        long idx = COUNTER.incrementAndGet();
        String newMobile = "+9199" + String.format("%08d", idx % 100000000L);

        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setMobile(newMobile);

        mockMvc.perform(patch("/api/users/me")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mobile").value(newMobile))
                .andExpect(jsonPath("$.mobileVerified").value(false));

        User updated = userRepository.findById(alice.getId()).orElseThrow();
        assertEquals(newMobile, updated.getMobileE164());
        assertFalse(updated.isMobileVerified());
    }

    @Test
    @DisplayName("PATCH /api/users/me with existing other user's mobile returns 409 CONFLICT")
    void updateMyProfile_mobileConflict_returns409() throws Exception {
        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setMobile(bob.getMobileE164());

        mockMvc.perform(patch("/api/users/me")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"))
                .andExpect(jsonPath("$.fieldErrors.mobile").value("Already registered"));
    }

    @Test
    @DisplayName("PATCH /api/users/me with invalid mobile format returns 400 VALIDATION_ERROR")
    void updateMyProfile_invalidMobile_returns400() throws Exception {
        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setMobile("9876543210"); // Missing + and country code

        mockMvc.perform(patch("/api/users/me")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    @DisplayName("PATCH /api/users/me with existing other user's UPI returns 409 CONFLICT")
    void updateMyProfile_upiConflict_returns409() throws Exception {
        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setUpiId(bob.getUpiId());

        mockMvc.perform(patch("/api/users/me")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"))
                .andExpect(jsonPath("$.fieldErrors.upiId").value("Already registered"));
    }

    // ==========================================
    // 3. Preferences: GET /api/users/me/preferences
    // ==========================================

    @Test
    @DisplayName("GET /api/users/me/preferences returns default user preferences")
    void getMyPreferences_defaultValues_returns200() throws Exception {
        mockMvc.perform(get("/api/users/me/preferences")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.theme").value("system"))
                .andExpect(jsonPath("$.dateFormat").value("YYYY-MM-DD"))
                .andExpect(jsonPath("$.defaultSplitMethod").value("EQUAL"))
                .andExpect(jsonPath("$.notifyExpenseChanges").value(true))
                .andExpect(jsonPath("$.notifySettlements").value(true))
                .andExpect(jsonPath("$.notifyFriendRequests").value(true))
                .andExpect(jsonPath("$.notifyGroupInvitations").value(true))
                .andExpect(jsonPath("$.notifyBudgetAlerts").value(true))
                .andExpect(jsonPath("$.notifyEmailDigest").value(false));
    }

    // ==========================================
    // 4. Preferences: PUT /api/users/me/preferences
    // ==========================================

    @Test
    @DisplayName("PUT /api/users/me/preferences updates preferences and notifications")
    void updateMyPreferences_validFields_success() throws Exception {
        UpdatePreferencesRequest request = new UpdatePreferencesRequest();
        request.setTheme("dark");
        request.setDateFormat("DD MMM YYYY");
        request.setDefaultSplitMethod(SplitMethod.PERCENTAGE);
        request.setDefaultCategory("Groceries");
        request.setNotifyEmailDigest(true);
        request.setNotifyBudgetAlerts(false);

        mockMvc.perform(put("/api/users/me/preferences")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.theme").value("dark"))
                .andExpect(jsonPath("$.dateFormat").value("DD MMM YYYY"))
                .andExpect(jsonPath("$.defaultSplitMethod").value("PERCENTAGE"))
                .andExpect(jsonPath("$.defaultCategory").value("Groceries"))
                .andExpect(jsonPath("$.notifyEmailDigest").value(true))
                .andExpect(jsonPath("$.notifyBudgetAlerts").value(false));

        UserPreferences updated = userPreferencesRepository.findById(alice.getId()).orElseThrow();
        assertEquals("dark", updated.getTheme());
        assertEquals("DD MMM YYYY", updated.getDateFormat());
        assertEquals(SplitMethod.PERCENTAGE, updated.getDefaultSplitMethod());
        assertEquals("Groceries", updated.getDefaultCategory());
        assertTrue(updated.isNotifyEmailDigest());
        assertFalse(updated.isNotifyBudgetAlerts());
    }

    @Test
    @DisplayName("PUT /api/users/me/preferences rejects defaultGroupId if user is not an active member")
    void updateMyPreferences_invalidGroup_returns400() throws Exception {
        UUID nonMemberGroupId = UUID.randomUUID();

        UpdatePreferencesRequest request = new UpdatePreferencesRequest();
        request.setDefaultGroupId(nonMemberGroupId);

        mockMvc.perform(put("/api/users/me/preferences")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors.defaultGroupId").value("Invalid group membership"));
    }

    @Test
    @DisplayName("PUT /api/users/me/preferences allows defaultGroupId when user is an active member")
    void updateMyPreferences_validGroup_success() throws Exception {
        Group group = new Group("Goa Trip 2026", "Beach holiday", "🌴", alice);
        Group savedGroup = groupRepository.save(group);

        GroupMember membership = new GroupMember(savedGroup, alice, GroupRole.OWNER);
        groupMemberRepository.save(membership);

        UpdatePreferencesRequest request = new UpdatePreferencesRequest();
        request.setDefaultGroupId(savedGroup.getId());

        mockMvc.perform(put("/api/users/me/preferences")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.defaultGroupId").value(savedGroup.getId().toString()));

        UserPreferences updated = userPreferencesRepository.findById(alice.getId()).orElseThrow();
        assertEquals(savedGroup.getId(), updated.getDefaultGroupId());
    }

    // ==========================================
    // 5. Privacy: GET /api/users/me/privacy
    // ==========================================

    @Test
    @DisplayName("GET /api/users/me/privacy returns default privacy with all discoverability flags false")
    void getMyPrivacy_defaultValues_allFalse() throws Exception {
        mockMvc.perform(get("/api/users/me/privacy")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.discoverableByName").value(false))
                .andExpect(jsonPath("$.discoverableByMobile").value(false))
                .andExpect(jsonPath("$.discoverableByUpi").value(false))
                .andExpect(jsonPath("$.friendsCanSeeEmail").value(false));
    }

    // ==========================================
    // 6. Privacy: PUT /api/users/me/privacy
    // ==========================================

    @Test
    @DisplayName("PUT /api/users/me/privacy updates discoverability and email visibility flags")
    void updateMyPrivacy_updatesFlags_success() throws Exception {
        UpdatePrivacyRequest request = new UpdatePrivacyRequest();
        request.setDiscoverableByName(true);
        request.setDiscoverableByMobile(true);
        request.setDiscoverableByUpi(true);
        request.setFriendsCanSeeEmail(true);

        mockMvc.perform(put("/api/users/me/privacy")
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.discoverableByName").value(true))
                .andExpect(jsonPath("$.discoverableByMobile").value(true))
                .andExpect(jsonPath("$.discoverableByUpi").value(true))
                .andExpect(jsonPath("$.friendsCanSeeEmail").value(true));

        UserPrivacy updated = userPrivacyRepository.findById(alice.getId()).orElseThrow();
        assertTrue(updated.isDiscoverableByName());
        assertTrue(updated.isDiscoverableByMobile());
        assertTrue(updated.isDiscoverableByUpi());
        assertTrue(updated.isFriendsCanSeeEmail());
    }

    // ==========================================
    // 7. Security: Unauthenticated access
    // ==========================================

    @Test
    @DisplayName("All profile/preferences/privacy routes reject unauthenticated requests with 401")
    void unauthenticatedAccess_rejectedWith401() throws Exception {
        mockMvc.perform(get("/api/users/me")).andExpect(status().isUnauthorized());
        mockMvc.perform(patch("/api/users/me")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/users/me/preferences")).andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/users/me/preferences")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/users/me/privacy")).andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/users/me/privacy")).andExpect(status().isUnauthorized());
    }
}
