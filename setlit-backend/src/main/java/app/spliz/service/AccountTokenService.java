package app.spliz.service;

import java.util.UUID;

public interface AccountTokenService {

    void requestEmailVerification(UUID userId);

    void confirmEmailVerification(String rawToken);

    void requestPasswordReset(String email);

    void resetPassword(String rawToken, String newPassword);
}
