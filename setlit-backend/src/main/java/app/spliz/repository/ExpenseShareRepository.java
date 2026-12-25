package app.spliz.repository;

import app.spliz.entity.ExpenseShare;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ExpenseShareRepository extends JpaRepository<ExpenseShare, UUID> {
    List<ExpenseShare> findByExpense_Id(UUID expenseId);
    List<ExpenseShare> findByMember_Id(UUID memberId);
    Optional<ExpenseShare> findByExpense_IdAndMember_Id(UUID expenseId, UUID memberId);
    void deleteByExpense_Id(UUID expenseId);
}
