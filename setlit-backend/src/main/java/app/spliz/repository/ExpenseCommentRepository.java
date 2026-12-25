package app.spliz.repository;

import app.spliz.entity.ExpenseComment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ExpenseCommentRepository extends JpaRepository<ExpenseComment, UUID> {
    List<ExpenseComment> findByExpense_IdOrderByCreatedAtAsc(UUID expenseId);
}
