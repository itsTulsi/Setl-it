package app.spliz.repository;

import app.spliz.entity.Settlement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface SettlementRepository extends JpaRepository<Settlement, UUID> {
    List<Settlement> findByGroup_IdOrderBySettlementDateDescCreatedAtDesc(UUID groupId);
    List<Settlement> findByPaidByMember_IdOrPaidToMember_Id(UUID paidByMemberId, UUID paidToMemberId);
    Optional<Settlement> findByIdAndGroup_Id(UUID id, UUID groupId);
}
