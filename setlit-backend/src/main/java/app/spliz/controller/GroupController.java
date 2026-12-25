package app.spliz.controller;

import app.spliz.dto.*;
import app.spliz.exception.InvalidCredentialsException;
import app.spliz.security.CustomUserDetails;
import app.spliz.service.ActivityLogService;
import app.spliz.service.CsvExportService;
import app.spliz.service.GroupBudgetService;
import app.spliz.service.GroupInvitationService;
import app.spliz.service.GroupService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/groups")
public class GroupController {

    private final GroupService groupService;
    private final GroupInvitationService groupInvitationService;
    private final GroupBudgetService groupBudgetService;
    private final ActivityLogService activityLogService;
    private final CsvExportService csvExportService;

    public GroupController(
            GroupService groupService,
            GroupInvitationService groupInvitationService,
            GroupBudgetService groupBudgetService,
            ActivityLogService activityLogService,
            CsvExportService csvExportService) {
        this.groupService = groupService;
        this.groupInvitationService = groupInvitationService;
        this.groupBudgetService = groupBudgetService;
        this.activityLogService = activityLogService;
        this.csvExportService = csvExportService;
    }

    private UUID getAuthenticatedUserId(CustomUserDetails userDetails) {
        if (userDetails == null) {
            throw new InvalidCredentialsException("Full authentication is required to access this resource");
        }
        return userDetails.getUserId();
    }

    @PostMapping
    public ResponseEntity<GroupResponse> createGroup(
            @Valid @RequestBody CreateGroupRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        GroupResponse response = groupService.createGroup(request, currentUserId);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public ResponseEntity<List<GroupResponse>> getUserGroups(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        List<GroupResponse> response = groupService.getUserGroups(currentUserId);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/archived")
    public ResponseEntity<List<GroupResponse>> getArchivedGroups(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        return ResponseEntity.ok(groupService.getArchivedGroups(currentUserId));
    }

    @PostMapping("/{groupId}/restore")
    public ResponseEntity<GroupResponse> restoreGroup(
            @PathVariable UUID groupId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        return ResponseEntity.ok(groupService.restoreGroup(groupId, currentUserId));
    }

    @PostMapping("/{groupId}/invite-link")
    public ResponseEntity<GroupInviteLinkResponse> getOrCreateInviteLink(
            @PathVariable UUID groupId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        return ResponseEntity.ok(groupService.getOrCreateInviteLink(groupId, currentUserId));
    }

    @GetMapping("/join/{code}")
    public ResponseEntity<GroupInviteLinkResponse> previewInviteLink(@PathVariable String code) {
        return ResponseEntity.ok(groupService.previewInviteLink(code));
    }

    @PostMapping("/join/{code}")
    public ResponseEntity<GroupResponse> joinByInviteLink(
            @PathVariable String code,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        return ResponseEntity.ok(groupService.joinByInviteLink(code, currentUserId));
    }

    @GetMapping("/{groupId}")
    public ResponseEntity<GroupResponse> getGroupDetails(
            @PathVariable UUID groupId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        GroupResponse response = groupService.getGroupDetails(groupId, currentUserId);
        return ResponseEntity.ok(response);
    }

    @PatchMapping("/{groupId}")
    public ResponseEntity<GroupResponse> updateGroup(
            @PathVariable UUID groupId,
            @Valid @RequestBody UpdateGroupRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        GroupResponse response = groupService.updateGroup(groupId, request, currentUserId);
        return ResponseEntity.ok(response);
    }

    @DeleteMapping("/{groupId}")
    public ResponseEntity<Void> archiveGroup(
            @PathVariable UUID groupId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        groupService.archiveGroup(groupId, currentUserId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{groupId}/members")
    public ResponseEntity<List<GroupMemberResponse>> getGroupMembers(
            @PathVariable UUID groupId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        List<GroupMemberResponse> response = groupService.getGroupMembers(groupId, currentUserId);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/{groupId}/members")
    public ResponseEntity<GroupMemberResponse> addMember(
            @PathVariable UUID groupId,
            @Valid @RequestBody AddMemberRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        GroupMemberResponse response = groupService.addMember(groupId, request, currentUserId);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @DeleteMapping("/{groupId}/members/{memberId}")
    public ResponseEntity<Void> removeMember(
            @PathVariable UUID groupId,
            @PathVariable UUID memberId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        groupService.removeMember(groupId, memberId, currentUserId);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{groupId}/members/{memberId}")
    public ResponseEntity<GroupMemberResponse> updateMemberRole(
            @PathVariable UUID groupId,
            @PathVariable UUID memberId,
            @Valid @RequestBody UpdateMemberRoleRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        GroupMemberResponse response = groupService.updateMemberRole(groupId, memberId, request, currentUserId);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/{groupId}/invitations")
    public ResponseEntity<GroupInvitationResponse> createInvitation(
            @PathVariable UUID groupId,
            @Valid @RequestBody CreateInvitationRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        GroupInvitationResponse response = groupInvitationService.createInvitation(groupId, request, currentUserId);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/{groupId}/invitations")
    public ResponseEntity<List<GroupInvitationResponse>> getGroupInvitations(
            @PathVariable UUID groupId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        List<GroupInvitationResponse> response = groupInvitationService.getGroupInvitations(groupId, currentUserId);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{groupId}/budget")
    public ResponseEntity<GroupBudgetResponse> getBudget(
            @PathVariable UUID groupId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        GroupBudgetResponse response = groupBudgetService.getBudget(groupId, currentUserId);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/{groupId}/budget")
    public ResponseEntity<GroupBudgetResponse> createBudget(
            @PathVariable UUID groupId,
            @Valid @RequestBody CreateBudgetRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        GroupBudgetResponse response = groupBudgetService.createBudget(groupId, request, currentUserId);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PutMapping("/{groupId}/budget")
    public ResponseEntity<GroupBudgetResponse> putBudget(
            @PathVariable UUID groupId,
            @Valid @RequestBody CreateBudgetRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        GroupBudgetResponse response = groupBudgetService.putBudget(groupId, request, currentUserId);
        return ResponseEntity.ok(response);
    }

    @DeleteMapping("/{groupId}/budget")
    public ResponseEntity<Void> deleteBudget(
            @PathVariable UUID groupId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        groupBudgetService.deleteBudget(groupId, currentUserId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{groupId}/activity")
    public ResponseEntity<Page<ActivityLogResponse>> getGroupActivity(
            @PathVariable UUID groupId,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        Page<ActivityLogResponse> response = activityLogService.getGroupActivity(groupId, currentUserId, pageable);
        return ResponseEntity.ok(response);
    }

    @GetMapping(value = "/{groupId}/export.csv", produces = "text/csv; charset=UTF-8")
    public ResponseEntity<String> exportExpensesCsv(
            @PathVariable UUID groupId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        String csv = csvExportService.exportGroupExpensesCsv(groupId, currentUserId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"group-" + groupId + "-expenses.csv\"")
                .body(csv);
    }

    @GetMapping(value = "/{groupId}/settlements/export.csv", produces = "text/csv; charset=UTF-8")
    public ResponseEntity<String> exportSettlementsCsv(
            @PathVariable UUID groupId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UUID currentUserId = getAuthenticatedUserId(userDetails);
        String csv = csvExportService.exportGroupSettlementsCsv(groupId, currentUserId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"group-" + groupId + "-settlements.csv\"")
                .body(csv);
    }
}
