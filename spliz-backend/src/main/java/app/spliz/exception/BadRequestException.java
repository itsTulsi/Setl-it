package app.spliz.exception;

import org.springframework.http.HttpStatus;

import java.util.Map;

public class BadRequestException extends ApiException {

    public BadRequestException(String message) {
        super(HttpStatus.BAD_REQUEST, "BAD_REQUEST", message);
    }

    public BadRequestException(String message, String field, String errorDetail) {
        super(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", message, Map.of(field, errorDetail));
    }
}
