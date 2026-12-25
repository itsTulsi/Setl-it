package app.spliz.dto;

import app.spliz.entity.enums.GroupRole;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public class GroupResponse {

    private UUID id;
    private String name;
    private String description;
    private String emoji;
    private UUID ownerId;
    private String ownerName;
    private GroupRole currentUserRole;
    private int memberCount;
    private List<GroupMemberResponse> members;
    private Instant createdAt;
    private Instant updatedAt;
    private Instant archivedAt;

    public GroupResponse() {
    }

    public GroupResponse(
            UUID id,
            String name,
            String description,
            String emoji,
            UUID ownerId,
            String ownerName,
            GroupRole currentUserRole,
            int memberCount,
            List<GroupMemberResponse> members,
            Instant createdAt,
            Instant updatedAt,
            Instant archivedAt) {
        this.id = id;
        this.name = name;
        this.description = description;
        this.emoji = emoji;
        this.ownerId = ownerId;
        this.ownerName = ownerName;
        this.currentUserRole = currentUserRole;
        this.memberCount = memberCount;
        this.members = members;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
        this.archivedAt = archivedAt;
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getEmoji() {
        return emoji;
    }

    public void setEmoji(String emoji) {
        this.emoji = emoji;
    }

    public UUID getOwnerId() {
        return ownerId;
    }

    public void setOwnerId(UUID ownerId) {
        this.ownerId = ownerId;
    }

    public String getOwnerName() {
        return ownerName;
    }

    public void setOwnerName(String ownerName) {
        this.ownerName = ownerName;
    }

    public GroupRole getCurrentUserRole() {
        return currentUserRole;
    }

    public void setCurrentUserRole(GroupRole currentUserRole) {
        this.currentUserRole = currentUserRole;
    }

    public int getMemberCount() {
        return memberCount;
    }

    public void setMemberCount(int memberCount) {
        this.memberCount = memberCount;
    }

    public List<GroupMemberResponse> getMembers() {
        return members;
    }

    public void setMembers(List<GroupMemberResponse> members) {
        this.members = members;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }

    public Instant getArchivedAt() {
        return archivedAt;
    }

    public void setArchivedAt(Instant archivedAt) {
        this.archivedAt = archivedAt;
    }
}
