package app.spliz.repository;

import app.spliz.entity.GroupBudget;
import app.spliz.entity.enums.BudgetPeriod;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface GroupBudgetRepository extends JpaRepository<GroupBudget, UUID> {

    Optional<GroupBudget> findByGroup_Id(UUID groupId);

    Optional<GroupBudget> findByGroup_IdAndPeriod(UUID groupId, BudgetPeriod period);

    List<GroupBudget> findAllByGroup_Id(UUID groupId);

    void deleteByGroup_Id(UUID groupId);
}
