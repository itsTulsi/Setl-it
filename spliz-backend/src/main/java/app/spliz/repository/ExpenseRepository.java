package app.spliz.repository;

import app.spliz.entity.Expense;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ExpenseRepository extends JpaRepository<Expense, UUID> {
    List<Expense> findByGroup_IdOrderByExpenseDateDescCreatedAtDesc(UUID groupId);
    List<Expense> findByGroup_IdAndDeletedAtIsNullOrderByExpenseDateDescCreatedAtDesc(UUID groupId);
    Optional<Expense> findByIdAndGroup_IdAndDeletedAtIsNull(UUID id, UUID groupId);
    Optional<Expense> findByIdAndDeletedAtIsNull(UUID id);
}
