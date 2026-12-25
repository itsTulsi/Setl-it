package app.spliz.service.impl;

import app.spliz.entity.GroupMember;
import app.spliz.event.AppEvent;
import app.spliz.repository.GroupMemberRepository;
import app.spliz.service.SseEmitterService;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.*;
import java.util.concurrent.*;

@Service
public class SseEmitterServiceImpl implements SseEmitterService {

    private static final Logger log = LoggerFactory.getLogger(SseEmitterServiceImpl.class);
    private static final Long EMITTER_TIMEOUT = 30 * 60 * 1000L; // 30 minutes

    private final GroupMemberRepository groupMemberRepository;
    private final ConcurrentHashMap<UUID, CopyOnWriteArrayList<SseEmitter>> userEmitters = new ConcurrentHashMap<>();
    private final ScheduledExecutorService heartbeatScheduler;

    public SseEmitterServiceImpl(GroupMemberRepository groupMemberRepository) {
        this.groupMemberRepository = groupMemberRepository;
        this.heartbeatScheduler = Executors.newSingleThreadScheduledExecutor(r -> {
            Thread thread = new Thread(r, "sse-heartbeat");
            thread.setDaemon(true);
            return thread;
        });

        // Send a keepalive ping every 25 seconds
        this.heartbeatScheduler.scheduleAtFixedRate(this::sendHeartbeats, 25, 25, TimeUnit.SECONDS);
    }

    @Override
    public SseEmitter subscribe(UUID userId) {
        SseEmitter emitter = new SseEmitter(EMITTER_TIMEOUT);

        userEmitters.computeIfAbsent(userId, k -> new CopyOnWriteArrayList<>()).add(emitter);

        Runnable cleanup = () -> removeEmitter(userId, emitter);
        emitter.onCompletion(cleanup);
        emitter.onTimeout(cleanup);
        emitter.onError(e -> cleanup.run());

        try {
            // Send initial connection acknowledgement event
            emitter.send(SseEmitter.event()
                    .name("connected")
                    .data(Map.of("status", "connected", "userId", userId.toString())));
        } catch (IOException e) {
            log.debug("Failed to send initial SSE connect event to user {}: {}", userId, e.getMessage());
            removeEmitter(userId, emitter);
        }

        return emitter;
    }

    @Override
    public void sendToUser(UUID userId, AppEvent event) {
        List<SseEmitter> emitters = userEmitters.get(userId);
        if (emitters == null || emitters.isEmpty()) {
            return;
        }

        List<SseEmitter> deadEmitters = new ArrayList<>();
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event()
                        .id(UUID.randomUUID().toString())
                        .name(event.type())
                        .data(event));
            } catch (Exception e) {
                deadEmitters.add(emitter);
            }
        }

        if (!deadEmitters.isEmpty()) {
            emitters.removeAll(deadEmitters);
            if (emitters.isEmpty()) {
                userEmitters.remove(userId, emitters);
            }
        }
    }

    @Override
    public void sendToUsers(Collection<UUID> userIds, AppEvent event) {
        if (userIds == null || userIds.isEmpty()) {
            return;
        }
        for (UUID userId : userIds) {
            sendToUser(userId, event);
        }
    }

    @Override
    public void sendToGroup(UUID groupId, AppEvent event) {
        if (groupId == null) {
            return;
        }
        try {
            List<GroupMember> activeMembers = groupMemberRepository.findByGroup_IdAndLeftAtIsNullOrderByJoinedAtAsc(groupId);
            Set<UUID> memberUserIds = new HashSet<>();
            for (GroupMember member : activeMembers) {
                if (member.getUser() != null) {
                    memberUserIds.add(member.getUser().getId());
                }
            }
            sendToUsers(memberUserIds, event);
        } catch (Exception e) {
            log.warn("Failed to dispatch SSE event to group {}: {}", groupId, e.getMessage());
        }
    }

    private void removeEmitter(UUID userId, SseEmitter emitter) {
        List<SseEmitter> emitters = userEmitters.get(userId);
        if (emitters != null) {
            emitters.remove(emitter);
            if (emitters.isEmpty()) {
                userEmitters.remove(userId, emitters);
            }
        }
    }

    private void sendHeartbeats() {
        if (userEmitters.isEmpty()) {
            return;
        }

        for (Map.Entry<UUID, CopyOnWriteArrayList<SseEmitter>> entry : userEmitters.entrySet()) {
            UUID userId = entry.getKey();
            List<SseEmitter> emitters = entry.getValue();
            List<SseEmitter> deadEmitters = new ArrayList<>();

            for (SseEmitter emitter : emitters) {
                try {
                    emitter.send(SseEmitter.event()
                            .comment("keepalive"));
                } catch (Exception e) {
                    deadEmitters.add(emitter);
                }
            }

            if (!deadEmitters.isEmpty()) {
                emitters.removeAll(deadEmitters);
                if (emitters.isEmpty()) {
                    userEmitters.remove(userId, emitters);
                }
            }
        }
    }

    @PreDestroy
    public void shutdown() {
        heartbeatScheduler.shutdownNow();
        userEmitters.clear();
    }
}
