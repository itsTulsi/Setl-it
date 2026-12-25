package app.spliz.controller;

import app.spliz.entity.User;
import app.spliz.entity.UserPreferences;
import app.spliz.entity.UserPrivacy;
import app.spliz.entity.enums.UserStatus;
import app.spliz.repository.FriendRequestRepository;
import app.spliz.repository.UserPreferencesRepository;
import app.spliz.repository.UserPrivacyRepository;
import app.spliz.repository.UserRepository;
import app.spliz.security.JwtTokenProvider;
import app.spliz.service.UserDiscoveryRateLimiter;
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

import java.util.concurrent.atomic.AtomicLong;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class UserDiscoveryControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserPreferencesRepository userPreferencesRepository;

    @Autowired
    private UserPrivacyRepository userPrivacyRepository;

    @Autowired
    private FriendRequestRepository friendRequestRepository;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private UserDiscoveryRateLimiter rateLimiter;

    private static final AtomicLong COUNTER = new AtomicLong(60000);

    private User alice;
    private String aliceToken;

    private User createTestUser(String baseName, boolean nameDisc, boolean mobileDisc, boolean upiDisc) {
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
        priv.setDiscoverableByName(nameDisc);
        priv.setDiscoverableByMobile(mobileDisc);
        priv.setDiscoverableByUpi(upiDisc);
        userPrivacyRepository.save(priv);

        return saved;
    }

    @BeforeEach
    void setUp() {
        rateLimiter.reset();
        alice = createTestUser("AliceSearcher", false, false, false);
        aliceToken = jwtTokenProvider.generateToken(alice.getId(), alice.getEmail());
    }

    @Test
    @DisplayName("1. Partial name search returns only discoverable users")
    void searchUsers_partialName_returnsOnlyDiscoverableUsers() throws Exception {
        User bob = createTestUser("Discoverable Bob", true, false, false);
        createTestUser("Hidden Bob", false, false, false);

        mockMvc.perform(get("/api/users/search")
                        .header("Authorization", "Bearer " + aliceToken)
                        .param("type", "name")
                        .param("q", "Discoverable")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(bob.getId().toString()))
                .andExpect(jsonPath("$[0].displayName").value(bob.getDisplayName()))
                .andExpect(jsonPath("$[0].initials").value("DB"))
                .andExpect(jsonPath("$[0].friendshipStatus").value("NONE"));
    }

    @Test
    @DisplayName("2. Name search excludes users with name discoverability disabled")
    void searchUsers_nameSearch_excludesNonDiscoverableUsers() throws Exception {
        User privateUser = createTestUser("Private User", false, false, false);

        mockMvc.perform(get("/api/users/search")
                        .header("Authorization", "Bearer " + aliceToken)
                        .param("type", "name")
                        .param("q", "Private")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    @DisplayName("3. Exact mobile search respects mobile discoverability")
    void searchUsers_exactMobile_respectsDiscoverability() throws Exception {
        User optInMobileUser = createTestUser("MobileOptIn", false, true, false);
        User optOutMobileUser = createTestUser("MobileOptOut", false, false, false);

        // Search for opt-in mobile user -> found
        mockMvc.perform(get("/api/users/search")
                        .header("Authorization", "Bearer " + aliceToken)
                        .param("type", "mobile")
                        .param("q", optInMobileUser.getMobileE164())
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(optInMobileUser.getId().toString()))
                .andExpect(jsonPath("$[0].maskedMobile").isNotEmpty());

        // Search for opt-out mobile user -> returns empty, does not reveal existence
        mockMvc.perform(get("/api/users/search")
                        .header("Authorization", "Bearer " + aliceToken)
                        .param("type", "mobile")
                        .param("q", optOutMobileUser.getMobileE164())
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    @DisplayName("4. Exact UPI search respects UPI discoverability")
    void searchUsers_exactUpi_respectsDiscoverability() throws Exception {
        User optInUpiUser = createTestUser("UpiOptIn", false, false, true);
        User optOutUpiUser = createTestUser("UpiOptOut", false, false, false);

        // Search for opt-in UPI user -> found
        mockMvc.perform(get("/api/users/search")
                        .header("Authorization", "Bearer " + aliceToken)
                        .param("type", "upi")
                        .param("q", optInUpiUser.getUpiId())
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(optInUpiUser.getId().toString()))
                .andExpect(jsonPath("$[0].maskedUpi").isNotEmpty());

        // Search for opt-out UPI user -> returns empty
        mockMvc.perform(get("/api/users/search")
                        .header("Authorization", "Bearer " + aliceToken)
                        .param("type", "upi")
                        .param("q", optOutUpiUser.getUpiId())
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    @DisplayName("5. Search results do not expose raw mobile or UPI identifiers")
    void searchUsers_resultsDoNotExposeRawMobileOrUpi() throws Exception {
        User user = createTestUser("Masked Contact", true, true, true);

        mockMvc.perform(get("/api/users/search")
                        .header("Authorization", "Bearer " + aliceToken)
                        .param("type", "name")
                        .param("q", "Masked Contact")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].maskedMobile", containsString("****")))
                .andExpect(jsonPath("$[0].maskedUpi", containsString("***")))
                .andExpect(jsonPath("$[0].mobile").doesNotExist())
                .andExpect(jsonPath("$[0].mobileE164").doesNotExist())
                .andExpect(jsonPath("$[0].upiId").doesNotExist())
                .andExpect(content().string(not(containsString(user.getMobileE164()))));
    }

    @Test
    @DisplayName("6. Unauthenticated search is rejected")
    void searchUsers_unauthenticated_rejectedWith401() throws Exception {
        mockMvc.perform(get("/api/users/search")
                        .param("type", "name")
                        .param("q", "Alice")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("21. Discovery throttling returns 429 Too Many Requests")
    void searchUsers_throttling_returns429TooManyRequests() throws Exception {
        rateLimiter.setMaxRequestsPerWindow(3);

        // First 3 requests succeed
        for (int i = 0; i < 3; i++) {
            mockMvc.perform(get("/api/users/search")
                            .header("Authorization", "Bearer " + aliceToken)
                            .param("type", "name")
                            .param("q", "AliceSearcher")
                            .contentType(MediaType.APPLICATION_JSON))
                    .andExpect(status().isOk());
        }

        // 4th request must be throttled with 429
        mockMvc.perform(get("/api/users/search")
                        .header("Authorization", "Bearer " + aliceToken)
                        .param("type", "name")
                        .param("q", "AliceSearcher")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value("TOO_MANY_REQUESTS"));
    }

    @Test
    @DisplayName("Search excludes the caller themselves")
    void searchUsers_excludesCaller() throws Exception {
        // Make Alice discoverable
        UserPrivacy alicePrivacy = userPrivacyRepository.findById(alice.getId()).orElseThrow();
        alicePrivacy.setDiscoverableByName(true);
        userPrivacyRepository.save(alicePrivacy);

        mockMvc.perform(get("/api/users/search")
                        .header("Authorization", "Bearer " + aliceToken)
                        .param("type", "name")
                        .param("q", "AliceSearcher")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    @DisplayName("Validation: Invalid search type returns 400 Bad Request")
    void searchUsers_invalidType_returns400() throws Exception {
        mockMvc.perform(get("/api/users/search")
                        .header("Authorization", "Bearer " + aliceToken)
                        .param("type", "email")
                        .param("q", "test@test.com")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    @DisplayName("Validation: Short name search query (<2 chars) returns 400 Bad Request")
    void searchUsers_shortNameQuery_returns400() throws Exception {
        mockMvc.perform(get("/api/users/search")
                        .header("Authorization", "Bearer " + aliceToken)
                        .param("type", "name")
                        .param("q", "a")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    @DisplayName("Immediate reflection: Changing privacy immediately affects subsequent search")
    void searchUsers_privacyChangeImmediatelyReflected() throws Exception {
        User bob = createTestUser("Dynamic Bob", false, false, false);

        // Initially not discoverable
        mockMvc.perform(get("/api/users/search")
                        .header("Authorization", "Bearer " + aliceToken)
                        .param("type", "name")
                        .param("q", "Dynamic Bob")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        // Bob opts in
        UserPrivacy bobPrivacy = userPrivacyRepository.findById(bob.getId()).orElseThrow();
        bobPrivacy.setDiscoverableByName(true);
        userPrivacyRepository.save(bobPrivacy);

        // Subsequent search finds Bob immediately
        mockMvc.perform(get("/api/users/search")
                        .header("Authorization", "Bearer " + aliceToken)
                        .param("type", "name")
                        .param("q", "Dynamic Bob")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(bob.getId().toString()));
    }
}
