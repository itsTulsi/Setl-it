package app.spliz.controller;

import app.spliz.dto.DiscoverabilityDto;
import app.spliz.dto.LoginRequest;
import app.spliz.dto.RegisterRequest;
import app.spliz.entity.User;
import app.spliz.repository.UserPreferencesRepository;
import app.spliz.repository.UserPrivacyRepository;
import app.spliz.repository.UserRepository;
import app.spliz.security.JwtTokenProvider;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AuthControllerTest {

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
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    private static final java.util.concurrent.atomic.AtomicLong COUNTER = new java.util.concurrent.atomic.AtomicLong(10000);

    private String generateUniqueSuffix() {
        return UUID.randomUUID().toString().substring(0, 8);
    }

    private String generateUniqueMobile() {
        return "+9198" + String.format("%08d", COUNTER.incrementAndGet());
    }

    @Test
    @DisplayName("Should successfully register a new user, hash password, and set defaults")
    void testSuccessfulRegistration() throws Exception {
        String suffix = generateUniqueSuffix();
        RegisterRequest request = new RegisterRequest(
                "Jane Doe",
                "jane_" + suffix + "@example.com",
                generateUniqueMobile(),
                "jane_" + suffix + "@upi",
                "SecurePassword123!"
        );
        request.setDiscoverability(new DiscoverabilityDto(true, false, false));

        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.id").isNotEmpty())
                .andExpect(jsonPath("$.name").value("Jane Doe"))
                .andExpect(jsonPath("$.email").value("jane_" + suffix + "@example.com"))
                .andExpect(jsonPath("$.mobileMasked").isNotEmpty())
                .andExpect(jsonPath("$.upiMasked").isNotEmpty())
                .andExpect(jsonPath("$.emailVerified").value(false))
                .andExpect(jsonPath("$.mobileVerified").value(false))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist())
                .andReturn();

        JsonNode responseJson = objectMapper.readTree(result.getResponse().getContentAsString());
        UUID userId = UUID.fromString(responseJson.get("id").asText());

        // Verify database persistence
        User persistedUser = userRepository.findById(userId).orElseThrow();
        assertEquals("Jane Doe", persistedUser.getDisplayName());
        assertNotEquals("SecurePassword123!", persistedUser.getPasswordHash());
        assertTrue(passwordEncoder.matches("SecurePassword123!", persistedUser.getPasswordHash()));

        // Verify Preferences & Privacy
        assertTrue(userPreferencesRepository.findById(userId).isPresent());
        assertTrue(userPrivacyRepository.findById(userId).isPresent());
        assertTrue(userPrivacyRepository.findById(userId).get().isDiscoverableByName());
        assertFalse(userPrivacyRepository.findById(userId).get().isDiscoverableByMobile());
    }

    @Test
    @DisplayName("Should reject registration with invalid fields and return VALIDATION_ERROR")
    void testRegistrationValidationFailure() throws Exception {
        RegisterRequest invalidRequest = new RegisterRequest(
                "", // Blank name
                "not-an-email", // Invalid email
                "12345", // Non-E.164 mobile
                "a".repeat(101), // Exceeds max 100 characters
                "short" // Too short password (<8)
        );

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidRequest)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors.name").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.email").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.mobile").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.upiId").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.password").isNotEmpty());
    }

    @Test
    @DisplayName("Should reject registration with duplicate email and return 409 CONFLICT")
    void testRegistrationDuplicateEmail() throws Exception {
        String suffix = generateUniqueSuffix();
        String email = "duplicate_" + suffix + "@example.com";

        RegisterRequest first = new RegisterRequest(
                "First User", email, generateUniqueMobile(), "first_" + suffix + "@upi", "Pass12345!"
        );
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(first)))
                .andExpect(status().isCreated());

        // Attempt second registration with same email (different case to verify normalization)
        RegisterRequest duplicate = new RegisterRequest(
                "Second User", email.toUpperCase(), generateUniqueMobile(), "second_" + suffix + "@upi", "Pass12345!"
        );
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(duplicate)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"))
                .andExpect(jsonPath("$.fieldErrors.email").value("Already registered"));
    }

    @Test
    @DisplayName("Should reject registration with duplicate mobile or UPI ID and return 409 CONFLICT")
    void testRegistrationDuplicateMobileAndUpi() throws Exception {
        String suffix = generateUniqueSuffix();
        String mobile = generateUniqueMobile();
        String upi = "unique_" + suffix + "@upi";

        RegisterRequest first = new RegisterRequest(
                "User 1", "u1_" + suffix + "@example.com", mobile, upi, "Pass12345!"
        );
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(first)))
                .andExpect(status().isCreated());

        // Duplicate mobile
        RegisterRequest duplicateMobile = new RegisterRequest(
                "User 2", "u2_" + suffix + "@example.com", mobile, "other_" + suffix + "@upi", "Pass12345!"
        );
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(duplicateMobile)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.fieldErrors.mobile").value("Already registered"));

        // Duplicate UPI
        RegisterRequest duplicateUpi = new RegisterRequest(
                "User 3", "u3_" + suffix + "@example.com", generateUniqueMobile(), upi, "Pass12345!"
        );
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(duplicateUpi)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.fieldErrors.upiId").value("Already registered"));
    }

    @Test
    @DisplayName("Should successfully login with valid credentials, establish session, and return JWT token")
    void testSuccessfulLogin() throws Exception {
        String suffix = generateUniqueSuffix();
        String email = "login_" + suffix + "@example.com";
        String password = "CorrectPassword123!";

        // Register user
        RegisterRequest registerReq = new RegisterRequest("Login User", email, generateUniqueMobile(), "login_" + suffix + "@upi", password);
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerReq)))
                .andExpect(status().isCreated());

        // Login
        LoginRequest loginReq = new LoginRequest(email.toUpperCase(), password);
        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(loginReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").isNotEmpty())
                .andExpect(jsonPath("$.email").value(email.toLowerCase()))
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn();

        // Verify session was created
        assertNotNull(loginResult.getRequest().getSession(false));

        // Verify JWT token is valid
        JsonNode json = objectMapper.readTree(loginResult.getResponse().getContentAsString());
        String token = json.get("token").asText();
        assertTrue(jwtTokenProvider.validateToken(token));
        assertEquals(email.toLowerCase(), jwtTokenProvider.getEmailFromToken(token));
    }

    @Test
    @DisplayName("Should reject login with incorrect password and return 401 INVALID_CREDENTIALS")
    void testLoginWithWrongPassword() throws Exception {
        String suffix = generateUniqueSuffix();
        String email = "wrongpass_" + suffix + "@example.com";

        RegisterRequest registerReq = new RegisterRequest("Wrong Pass User", email, generateUniqueMobile(), "wp_" + suffix + "@upi", "Correct123!");
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerReq)))
                .andExpect(status().isCreated());

        LoginRequest badLogin = new LoginRequest(email, "WrongPassword!");
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(badLogin)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"))
                .andExpect(jsonPath("$.message").value("Invalid email or password"));
    }

    @Test
    @DisplayName("Should reject login for non-existent email and return 401 INVALID_CREDENTIALS")
    void testLoginNonExistentEmail() throws Exception {
        LoginRequest nonExistent = new LoginRequest("ghost@example.com", "SomePassword123!");
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(nonExistent)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
    }

    @Test
    @DisplayName("Should reject GET /api/auth/me without authentication and return 401 UNAUTHENTICATED")
    void testGetCurrentUserUnauthenticated() throws Exception {
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
    }

    @Test
    @DisplayName("Should access GET /api/auth/me with valid JWT token in Authorization header")
    void testGetCurrentUserWithJwt() throws Exception {
        String suffix = generateUniqueSuffix();
        String email = "me_jwt_" + suffix + "@example.com";
        String password = "MePassword123!";

        RegisterRequest registerReq = new RegisterRequest("JWT User", email, generateUniqueMobile(), "me_jwt_" + suffix + "@upi", password);
        MvcResult regResult = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerReq)))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode regJson = objectMapper.readTree(regResult.getResponse().getContentAsString());
        UUID userId = UUID.fromString(regJson.get("id").asText());
        String token = jwtTokenProvider.generateToken(userId, email);

        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(userId.toString()))
                .andExpect(jsonPath("$.name").value("JWT User"))
                .andExpect(jsonPath("$.email").value(email));
    }

    @Test
    @DisplayName("Should access GET /api/auth/me with valid session cookie")
    void testGetCurrentUserWithSession() throws Exception {
        String suffix = generateUniqueSuffix();
        String email = "me_session_" + suffix + "@example.com";
        String password = "SessionPassword123!";

        RegisterRequest registerReq = new RegisterRequest("Session User", email, generateUniqueMobile(), "me_session_" + suffix + "@upi", password);
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerReq)))
                .andExpect(status().isCreated());

        // Login to get session
        MockHttpSession session = new MockHttpSession();
        LoginRequest loginReq = new LoginRequest(email, password);
        mockMvc.perform(post("/api/auth/login")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(loginReq)))
                .andExpect(status().isOk());

        // Access /api/auth/me using the authenticated session
        mockMvc.perform(get("/api/auth/me")
                        .session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Session User"))
                .andExpect(jsonPath("$.email").value(email));
    }

    @Test
    @DisplayName("Should reject GET /api/auth/me with invalid or malformed JWT token")
    void testGetCurrentUserWithInvalidJwt() throws Exception {
        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer invalid-tampered-token-xyz"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
    }

    @Test
    @DisplayName("Should logout and invalidate session successfully")
    void testLogout() throws Exception {
        String suffix = generateUniqueSuffix();
        String email = "logout_" + suffix + "@example.com";
        String password = "LogoutPass123!";

        // Register and login to create a real session
        RegisterRequest registerReq = new RegisterRequest("Logout User", email, generateUniqueMobile(), "lo_" + suffix + "@upi", password);
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerReq)))
                .andExpect(status().isCreated());

        MockHttpSession session = new MockHttpSession();
        LoginRequest loginReq = new LoginRequest(email, password);
        mockMvc.perform(post("/api/auth/login")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(loginReq)))
                .andExpect(status().isOk());

        // Perform logout (session-based POST requires CSRF token)
        mockMvc.perform(post("/api/auth/logout")
                        .session(session)
                        .with(csrf()))
                .andExpect(status().isNoContent());

        assertTrue(session.isInvalid());

        // Verify subsequent call to /api/auth/me with the invalidated session is rejected
        mockMvc.perform(get("/api/auth/me")
                        .session(session))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
    }

    @Test
    @DisplayName("Public health endpoint should remain accessible without authentication")
    void testHealthEndpointRemainsPublic() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.application").value("Setl-it"));
    }
}
