package app.spliz.repository;

import app.spliz.entity.OtpChallenge;
import app.spliz.entity.enums.OtpPurpose;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface OtpChallengeRepository extends JpaRepository<OtpChallenge, UUID> {
    Optional<OtpChallenge> findTopByMobileE164AndPurposeOrderByCreatedAtDesc(String mobileE164, OtpPurpose purpose);
    List<OtpChallenge> findByMobileE164AndCreatedAtAfter(String mobileE164, Instant after);
}
