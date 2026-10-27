package app.spliz.dto;

import java.time.Instant;
import java.util.UUID;

public class ActivityLogResponse {

    private UUID id;
    private UUID groupId;
    private UUID actorId;
    private String actorName;
    private String eventType;
    private String entityType;
    private UUID entityId;
    private String safeSummary;
    private Instant createdAt;

    public ActivityLogResponse() {
    }

    public ActivityLogResponse(UUID id, UUID groupId, UUID actorId, String actorName,
                               String eventType, String entityType, UUID entityId,
                               String safeSummary, Instant createdAt) {
        this.id = id;
        this.groupId = groupId;
        this.actorId = actorId;
        this.actorName = actorName;
        this.eventType = eventType;
        this.entityType = entityType;
        this.entityId = entityId;
        this.safeSummary = safeSummary;
        this.createdAt = createdAt;
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public UUID getGroupId() {
        return groupId;
    }

    public void setGroupId(UUID groupId) {
        this.groupId = groupId;
    }

    public UUID getActorId() {
        return actorId;
    }

    public void setActorId(UUID actorId) {
        this.actorId = actorId;
    }

    public String getActorName() {
        return actorName;
    }

    public void setActorName(String actorName) {
        this.actorName = actorName;
    }

    public String getEventType() {
        return eventType;
    }

    public void setEventType(String eventType) {
        this.eventType = eventType;
    }

    public String getEntityType() {
        return entityType;
    }

    public void setEntityType(String entityType) {
        this.entityType = entityType;
    }

    public UUID getEntityId() {
        return entityId;
    }

    public void setEntityId(UUID entityId) {
        this.entityId = entityId;
    }

    public String getSafeSummary() {
        return safeSummary;
    }

    public void setSafeSummary(String safeSummary) {
        this.safeSummary = safeSummary;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
