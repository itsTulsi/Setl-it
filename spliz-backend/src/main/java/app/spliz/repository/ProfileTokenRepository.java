package app.spliz.repository;

import app.spliz.entity.ProfileToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ProfileTokenRepository extends JpaRepository<ProfileToken, UUID> {

    Optional<ProfileToken> findByTokenHashAndRevokedAtIsNull(String tokenHash);

    Optional<ProfileToken> findFirstByUser_IdAndRevokedAtIsNullOrderByCreatedAtDesc(UUID userId);

    List<ProfileToken> findByUser_IdAndRevokedAtIsNull(UUID userId);
}
