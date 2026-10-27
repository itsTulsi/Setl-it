package app.spliz.repository;

import app.spliz.entity.ActivityLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ActivityLogRepository extends JpaRepository<ActivityLog, UUID> {
    List<ActivityLog> findByGroup_IdOrderByCreatedAtDesc(UUID groupId);
    Page<ActivityLog> findByGroup_IdOrderByCreatedAtDesc(UUID groupId, Pageable pageable);
    List<ActivityLog> findByActor_IdOrderByCreatedAtDesc(UUID actorId);
}
