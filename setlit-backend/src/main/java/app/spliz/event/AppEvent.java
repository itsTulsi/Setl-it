package app.spliz.event;

import java.time.Instant;
import java.util.Collections;
import java.util.Map;
import java.util.UUID;

public record AppEvent(
    String type,
    UUID entityId,
    UUID groupId,
    UUID actorId,
    Map<String, Object> payload,
    Instant timestamp
) {
    public static AppEvent of(String type, UUID entityId, UUID groupId, UUID actorId, Map<String, Object> payload) {
        return new AppEvent(type, entityId, groupId, actorId, payload != null ? payload : Collections.emptyMap(), Instant.now());
    }

    public static AppEvent of(String type, UUID entityId, UUID groupId, UUID actorId) {
        return new AppEvent(type, entityId, groupId, actorId, Collections.emptyMap(), Instant.now());
    }
}
