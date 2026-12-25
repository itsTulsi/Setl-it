package app.spliz.service.impl;

import app.spliz.service.EmailDeliveryService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Local development email adapter. Logs labelled links locally and records them
 * in an in-memory test outbox without sending real emails.
 */
@Service
@Profile("!prod")
@ConditionalOnProperty(name = "SPLIZ_EMAIL_MODE", havingValue = "development", matchIfMissing = true)
public class DevelopmentEmailDeliveryService implements EmailDeliveryService {

    private static final Logger log = LoggerFactory.getLogger(DevelopmentEmailDeliveryService.class);

    private final Map<String, URI> verificationOutbox = new ConcurrentHashMap<>();
    private final Map<String, URI> resetOutbox = new ConcurrentHashMap<>();

    @Override
    public void sendVerificationEmail(String email, URI verificationLink) {
        String normalized = email.trim().toLowerCase();
        verificationOutbox.put(normalized, verificationLink);
        log.info("[DEV EMAIL VERIFICATION - NOT SENT] to={} link={}", normalized, verificationLink);
    }

    @Override
    public void sendPasswordResetEmail(String email, URI resetLink) {
        String normalized = email.trim().toLowerCase();
        resetOutbox.put(normalized, resetLink);
        log.info("[DEV PASSWORD RESET - NOT SENT] to={} link={}", normalized, resetLink);
    }

    public Optional<URI> getLastVerificationLink(String email) {
        return Optional.ofNullable(verificationOutbox.get(email.trim().toLowerCase()));
    }

    public Optional<URI> getLastPasswordResetLink(String email) {
        return Optional.ofNullable(resetOutbox.get(email.trim().toLowerCase()));
    }

    public void clearOutbox() {
        verificationOutbox.clear();
        resetOutbox.clear();
    }
}
