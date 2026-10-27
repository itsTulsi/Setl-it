package app.spliz.repository;

import app.spliz.entity.GroupMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface GroupMemberRepository extends JpaRepository<GroupMember, UUID> {

    List<GroupMember> findByGroup_IdAndLeftAtIsNullOrderByJoinedAtAsc(UUID groupId);

    List<GroupMember> findByGroup_Id(UUID groupId);

    List<GroupMember> findByUser_IdAndLeftAtIsNull(UUID userId);

    Optional<GroupMember> findByGroup_IdAndUser_Id(UUID groupId, UUID userId);

    Optional<GroupMember> findByGroup_IdAndUser_IdAndLeftAtIsNull(UUID groupId, UUID userId);

    boolean existsByGroup_IdAndUser_IdAndLeftAtIsNull(UUID groupId, UUID userId);

    int countByGroup_IdAndLeftAtIsNull(UUID groupId);
}
