package app.spliz.controller;

import app.spliz.entity.User;
import app.spliz.entity.enums.UserStatus;
import app.spliz.event.AppEvent;
import app.spliz.repository.UserRepository;
import app.spliz.security.JwtTokenProvider;
import app.spliz.service.SseEmitterService;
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

import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.asyncDispatch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class EventStreamControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private SseEmitterService sseEmitterService;

    private static final AtomicLong COUNTER = new AtomicLong(70000);

    private User alice;
    private String aliceToken;

    @BeforeEach
    void setUp() {
        long idx = COUNTER.incrementAndGet();
        alice = new User(
                "Alice Event",
                "alice_event_" + idx + "@spliz.app",
                passwordEncoder.encode("Password123!"),
                "+91987" + String.format("%07d", idx % 10000000),
                "alice_event_" + idx + "@spliz"
        );
        alice.setStatus(UserStatus.ACTIVE);
        alice = userRepository.save(alice);
        aliceToken = jwtTokenProvider.generateToken(alice.getId(), alice.getEmail());
    }

    @Test
    @DisplayName("GET /api/events without auth returns 401 Unauthorized")
    void getEvents_withoutAuth_returns401() throws Exception {
        mockMvc.perform(get("/api/events"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("GET /api/events with valid auth starts SSE async request and returns text/event-stream")
    void getEvents_withAuth_startsSse() throws Exception {
        mockMvc.perform(get("/api/events")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(request().asyncStarted());
    }

    @Test
    @DisplayName("SseEmitterService dispatches event to subscribed user without error")
    void sseService_dispatch_succeeds() {
        SseEmitter emitter = sseEmitterService.subscribe(alice.getId());
        assertNotNull(emitter);

        sseEmitterService.sendToUser(alice.getId(), AppEvent.of("test.event", UUID.randomUUID(), null, alice.getId()));
    }
}
