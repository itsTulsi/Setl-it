package app.spliz.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class MemberBalanceResponse {

    private UUID memberId;
    private UUID userId;
    private String displayName;
    private Long netBalancePaise;

    public MemberBalanceResponse() {
    }

    public MemberBalanceResponse(UUID memberId, UUID userId, String displayName, Long netBalancePaise) {
        this.memberId = memberId;
        this.userId = userId;
        this.displayName = displayName;
        this.netBalancePaise = netBalancePaise;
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

    public Long getNetBalancePaise() {
        return netBalancePaise;
    }

    public void setNetBalancePaise(Long netBalancePaise) {
        this.netBalancePaise = netBalancePaise;
    }
}
