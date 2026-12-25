package app.spliz.dto;

import java.time.Instant;
import java.util.UUID;

public class GroupInviteLinkResponse {
    private String code;
    private UUID groupId;
    private String groupName;
    private String groupEmoji;
    private int memberCount;
    private Instant createdAt;

    public GroupInviteLinkResponse() {
    }

    public GroupInviteLinkResponse(String code, UUID groupId, String groupName, String groupEmoji, int memberCount, Instant createdAt) {
        this.code = code;
        this.groupId = groupId;
        this.groupName = groupName;
        this.groupEmoji = groupEmoji;
        this.memberCount = memberCount;
        this.createdAt = createdAt;
    }

    public String getCode() { return code; }
    public UUID getGroupId() { return groupId; }
    public String getGroupName() { return groupName; }
    public String getGroupEmoji() { return groupEmoji; }
    public int getMemberCount() { return memberCount; }
    public Instant getCreatedAt() { return createdAt; }
}
