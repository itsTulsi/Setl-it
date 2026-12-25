package app.spliz.repository;

import app.spliz.entity.Group;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface GroupRepository extends JpaRepository<Group, UUID> {

    Optional<Group> findByIdAndArchivedAtIsNull(UUID id);

    List<Group> findByOwner_IdAndArchivedAtIsNull(UUID ownerId);

    @Query("SELECT g FROM Group g JOIN GroupMember gm ON g.id = gm.group.id WHERE gm.user.id = :userId AND gm.leftAt IS NULL AND g.archivedAt IS NULL ORDER BY g.createdAt DESC")
    List<Group> findActiveGroupsByUserId(@Param("userId") UUID userId);

    @Query("SELECT g FROM Group g JOIN GroupMember gm ON g.id = gm.group.id WHERE gm.user.id = :userId AND gm.leftAt IS NULL AND g.archivedAt IS NOT NULL ORDER BY g.archivedAt DESC")
    List<Group> findArchivedGroupsByUserId(@Param("userId") UUID userId);

    boolean existsByNameIgnoreCaseAndOwner_IdAndArchivedAtIsNull(String name, UUID ownerId);
}
