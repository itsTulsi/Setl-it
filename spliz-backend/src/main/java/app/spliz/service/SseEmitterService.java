package app.spliz.service;

import app.spliz.event.AppEvent;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.Collection;
import java.util.UUID;

public interface SseEmitterService {

    SseEmitter subscribe(UUID userId);

    void sendToUser(UUID userId, AppEvent event);

    void sendToUsers(Collection<UUID> userIds, AppEvent event);

    void sendToGroup(UUID groupId, AppEvent event);
}
