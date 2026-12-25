package app.spliz.service.impl;

import app.spliz.dto.ActivityLogResponse;
import app.spliz.entity.ActivityLog;
import app.spliz.entity.Group;
import app.spliz.entity.User;
import app.spliz.exception.ForbiddenException;
import app.spliz.exception.ResourceNotFoundException;
import app.spliz.repository.ActivityLogRepository;
import app.spliz.repository.GroupMemberRepository;
import app.spliz.repository.GroupRepository;
import app.spliz.service.ActivityLogService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@Transactional
public class ActivityLogServiceImpl implements ActivityLogService {

    private final ActivityLogRepository activityLogRepository;
    private final GroupRepository groupRepository;
    private final GroupMemberRepository groupMemberRepository;

    public ActivityLogServiceImpl(
            ActivityLogRepository activityLogRepository,
            GroupRepository groupRepository,
            GroupMemberRepository groupMemberRepository) {
        this.activityLogRepository = activityLogRepository;
        this.groupRepository = groupRepository;
        this.groupMemberRepository = groupMemberRepository;
    }

    @Override
    public void log(Group group, User actor, String eventType, String entityType, UUID entityId, String safeSummary) {
        String cleanSummary = safeSummary;
        if (cleanSummary != null && cleanSummary.length() > 300) {
            cleanSummary = cleanSummary.substring(0, 297) + "...";
        }

        ActivityLog log = new ActivityLog(group, actor, eventType, entityType, entityId, cleanSummary);
        activityLogRepository.save(log);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ActivityLogResponse> getGroupActivity(UUID groupId, UUID currentUserId, Pageable pageable) {
        groupRepository.findByIdAndArchivedAtIsNull(groupId)
                .orElseThrow(() -> new ResourceNotFoundException("Group not found with id: " + groupId));

        groupMemberRepository.findByGroup_IdAndUser_IdAndLeftAtIsNull(groupId, currentUserId)
                .orElseThrow(() -> new ForbiddenException("You are not an authorized member of this group"));

        return activityLogRepository.findByGroup_IdOrderByCreatedAtDesc(groupId, pageable)
                .map(this::mapToResponse);
    }

    private ActivityLogResponse mapToResponse(ActivityLog log) {
        UUID actorId = log.getActor() != null ? log.getActor().getId() : null;
        String actorName = log.getActor() != null ? log.getActor().getDisplayName() : "System";
        UUID groupId = log.getGroup() != null ? log.getGroup().getId() : null;

        return new ActivityLogResponse(
                log.getId(),
                groupId,
                actorId,
                actorName,
                log.getEventType(),
                log.getEntityType(),
                log.getEntityId(),
                log.getSafeSummary(),
                log.getCreatedAt()
        );
    }
}
