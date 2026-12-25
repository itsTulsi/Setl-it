package app.spliz.repository;

import app.spliz.entity.ExpensePayer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ExpensePayerRepository extends JpaRepository<ExpensePayer, UUID> {
    List<ExpensePayer> findByExpense_Id(UUID expenseId);
    void deleteByExpense_Id(UUID expenseId);
}
