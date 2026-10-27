package app.spliz.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;
import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class GroupSettlementSuggestionsResponse {

    private UUID groupId;
    private String currency = "INR";
    private List<SettlementSuggestionResponse> suggestions;

    public GroupSettlementSuggestionsResponse() {
    }

    public GroupSettlementSuggestionsResponse(UUID groupId, String currency, List<SettlementSuggestionResponse> suggestions) {
        this.groupId = groupId;
        this.currency = currency;
        this.suggestions = suggestions;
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

    public List<SettlementSuggestionResponse> getSuggestions() {
        return suggestions;
    }

    public void setSuggestions(List<SettlementSuggestionResponse> suggestions) {
        this.suggestions = suggestions;
    }
}
