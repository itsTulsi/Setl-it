package app.spliz.service.impl;

import app.spliz.service.EmailDeliveryService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

import java.net.URI;

/**
 * Production SMTP email adapter placeholder configured exclusively via environment variables.
 * Fails closed when SMTP transport settings are not provided so delivery errors are never faked.
 */
@Service
@ConditionalOnProperty(name = "SPLIZ_EMAIL_MODE", havingValue = "smtp")
public class SmtpEmailDeliveryService implements EmailDeliveryService {

    private final String mailHost;
    private final String mailPort;
    private final String mailFrom;

    public SmtpEmailDeliveryService(
            @Value("${MAIL_HOST:}") String mailHost,
            @Value("${MAIL_PORT:587}") String mailPort,
            @Value("${MAIL_FROM:}") String mailFrom) {
        this.mailHost = mailHost;
        this.mailPort = mailPort;
        this.mailFrom = mailFrom;
    }

    @Override
    public void sendVerificationEmail(String email, URI verificationLink) {
        ensureConfigured();
        throw new IllegalStateException("SMTP mail sender transport is not wired in this build (configured host: " + mailHost + ":" + mailPort + ")");
    }

    @Override
    public void sendPasswordResetEmail(String email, URI resetLink) {
        ensureConfigured();
        throw new IllegalStateException("SMTP mail sender transport is not wired in this build (configured host: " + mailHost + ":" + mailPort + ")");
    }

    private void ensureConfigured() {
        if (mailHost == null || mailHost.isBlank() || mailFrom == null || mailFrom.isBlank()) {
            throw new IllegalStateException("SMTP email mode requires MAIL_HOST and MAIL_FROM environment variables");
        }
    }
}
