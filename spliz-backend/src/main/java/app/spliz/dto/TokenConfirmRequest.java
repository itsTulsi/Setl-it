package app.spliz.dto;

import jakarta.validation.constraints.NotBlank;

public class TokenConfirmRequest {

    @NotBlank(message = "Verification token is required")
    private String token;

    public TokenConfirmRequest() {
    }

    public TokenConfirmRequest(String token) {
        this.token = token;
    }

    public String getToken() {
        return token;
    }

    public void setToken(String token) {
        this.token = token;
    }
}
