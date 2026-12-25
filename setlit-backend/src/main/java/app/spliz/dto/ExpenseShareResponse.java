package app.spliz.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class ExpenseShareResponse {

    private UUID id;
    private UUID memberId;
    private UUID userId;
    private String displayName;
    private Long sharePaise;
    private Integer percentageBasisPoints;
    private Integer shareUnits;

    public ExpenseShareResponse() {
    }

    public ExpenseShareResponse(UUID id, UUID memberId, UUID userId, String displayName,
                                Long sharePaise, Integer percentageBasisPoints) {
        this(id, memberId, userId, displayName, sharePaise, percentageBasisPoints, null);
    }

    public ExpenseShareResponse(UUID id, UUID memberId, UUID userId, String displayName,
                                Long sharePaise, Integer percentageBasisPoints, Integer shareUnits) {
        this.id = id;
        this.memberId = memberId;
        this.userId = userId;
        this.displayName = displayName;
        this.sharePaise = sharePaise;
        this.percentageBasisPoints = percentageBasisPoints;
        this.shareUnits = shareUnits;
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public UUID getMemberId() {
        return memberId;
    }

    public void setMemberId(UUID memberId) {
        this.memberId = memberId;
    }

    public UUID getUserId() {
        return userId;
    }

    public void setUserId(UUID userId) {
        this.userId = userId;
    }

    public String getDisplayName() {
        return displayName;
    }

    public void setDisplayName(String displayName) {
        this.displayName = displayName;
    }

    public Long getSharePaise() {
        return sharePaise;
    }

    public void setSharePaise(Long sharePaise) {
        this.sharePaise = sharePaise;
    }

    public Integer getPercentageBasisPoints() {
        return percentageBasisPoints;
    }

    public void setPercentageBasisPoints(Integer percentageBasisPoints) {
        this.percentageBasisPoints = percentageBasisPoints;
    }

    public Integer getShareUnits() {
        return shareUnits;
    }

    public void setShareUnits(Integer shareUnits) {
        this.shareUnits = shareUnits;
    }
}
