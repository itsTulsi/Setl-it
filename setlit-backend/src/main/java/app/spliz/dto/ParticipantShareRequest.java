package app.spliz.dto;

import com.fasterxml.jackson.annotation.JsonAlias;

import java.util.UUID;

public class ParticipantShareRequest {

    @JsonAlias({"userId", "memberId"})
    private UUID memberId;

    private Long sharePaise;

    private Integer percentageBasisPoints;

    private Integer shareUnits;

    public ParticipantShareRequest() {
    }

    public ParticipantShareRequest(UUID memberId) {
        this.memberId = memberId;
    }

    public ParticipantShareRequest(UUID memberId, Long sharePaise) {
        this.memberId = memberId;
        this.sharePaise = sharePaise;
    }

    public ParticipantShareRequest(UUID memberId, Long sharePaise, Integer percentageBasisPoints) {
        this.memberId = memberId;
        this.sharePaise = sharePaise;
        this.percentageBasisPoints = percentageBasisPoints;
    }

    public UUID getMemberId() {
        return memberId;
    }

    public void setMemberId(UUID memberId) {
        this.memberId = memberId;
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
