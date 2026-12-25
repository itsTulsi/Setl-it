package app.spliz.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class CreateCommentRequest {
    @NotBlank(message = "Comment body cannot be empty")
    @Size(max = 500, message = "Comment cannot exceed 500 characters")
    private String body;

    public String getBody() { return body; }
    public void setBody(String body) { this.body = body; }
}
