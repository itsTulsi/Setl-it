package app.spliz.exception;

import org.springframework.http.HttpStatus;

import java.util.Map;

public class DuplicateResourceException extends ApiException {

    public DuplicateResourceException(String message) {
        super(HttpStatus.CONFLICT, "CONFLICT", message);
    }

    public DuplicateResourceException(String message, String field, String errorDetail) {
        super(HttpStatus.CONFLICT, "CONFLICT", message, Map.of(field, errorDetail));
    }
}
