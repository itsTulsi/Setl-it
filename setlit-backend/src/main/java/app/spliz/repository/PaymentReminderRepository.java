package app.spliz.repository;

import app.spliz.entity.PaymentReminder;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface PaymentReminderRepository extends JpaRepository<PaymentReminder, UUID> {
    List<PaymentReminder> findByToUser_IdOrderByCreatedAtDesc(UUID toUserId);
}
