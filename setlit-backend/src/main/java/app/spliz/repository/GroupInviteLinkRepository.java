package app.spliz.repository;

import app.spliz.entity.GroupInviteLink;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface GroupInviteLinkRepository extends JpaRepository<GroupInviteLink, UUID> {
    Optional<GroupInviteLink> findFirstByGroup_IdAndRevokedAtIsNullOrderByCreatedAtDesc(UUID groupId);
    Optional<GroupInviteLink> findByCodeIgnoreCaseAndRevokedAtIsNull(String code);
}
