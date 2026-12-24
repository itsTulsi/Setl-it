package app.spliz.service;

import java.net.URI;

public interface EmailDeliveryService {

    void sendVerificationEmail(String email, URI verificationLink);

    void sendPasswordResetEmail(String email, URI resetLink);
}
