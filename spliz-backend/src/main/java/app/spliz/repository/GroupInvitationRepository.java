package app.spliz.repository;

import app.spliz.entity.GroupInvitation;
import app.spliz.entity.enums.InvitationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface GroupInvitationRepository extends JpaRepository<GroupInvitation, UUID> {
    List<GroupInvitation> findByInvitee_IdAndStatusOrderByCreatedAtDesc(UUID inviteeId, InvitationStatus status);
    List<GroupInvitation> findByInviter_IdAndStatusOrderByCreatedAtDesc(UUID inviterId, InvitationStatus status);
    List<GroupInvitation> findByGroup_IdAndStatusOrderByCreatedAtDesc(UUID groupId, InvitationStatus status);
    Optional<GroupInvitation> findByGroup_IdAndInvitee_IdAndStatus(UUID groupId, UUID inviteeId, InvitationStatus status);
    boolean existsByGroup_IdAndInvitee_IdAndStatus(UUID groupId, UUID inviteeId, InvitationStatus status);
}
