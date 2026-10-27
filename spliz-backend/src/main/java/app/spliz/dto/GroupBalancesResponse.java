package app.spliz.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;
import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class GroupBalancesResponse {

    private UUID groupId;
    private String currency = "INR";
    private List<MemberBalanceResponse> members;
    private Long totalGroupSpendPaise;

    public GroupBalancesResponse() {
    }

    public GroupBalancesResponse(UUID groupId, String currency, List<MemberBalanceResponse> members, Long totalGroupSpendPaise) {
        this.groupId = groupId;
        this.currency = currency;
        this.members = members;
        this.totalGroupSpendPaise = totalGroupSpendPaise;
    }

    public UUID getGroupId() {
        return groupId;
    }

    public void setGroupId(UUID groupId) {
        this.groupId = groupId;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public List<MemberBalanceResponse> getMembers() {
        return members;
    }

    public List<MemberBalanceResponse> getMemberBalances() {
        return members;
    }

    public void setMembers(List<MemberBalanceResponse> members) {
        this.members = members;
    }

    public Long getTotalGroupSpendPaise() {
        return totalGroupSpendPaise;
    }

    public Long getTotalSpendPaise() {
        return totalGroupSpendPaise;
    }

    public void setTotalGroupSpendPaise(Long totalGroupSpendPaise) {
        this.totalGroupSpendPaise = totalGroupSpendPaise;
    }
}
