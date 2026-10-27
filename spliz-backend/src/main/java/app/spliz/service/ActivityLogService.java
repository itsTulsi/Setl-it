package app.spliz.service;

import app.spliz.dto.ActivityLogResponse;
import app.spliz.entity.Group;
import app.spliz.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

public interface ActivityLogService {

    void log(Group group, User actor, String eventType, String entityType, UUID entityId, String safeSummary);

    Page<ActivityLogResponse> getGroupActivity(UUID groupId, UUID currentUserId, Pageable pageable);
}
