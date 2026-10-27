package app.spliz.repository;

import app.spliz.entity.UserPrivacy;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface UserPrivacyRepository extends JpaRepository<UserPrivacy, UUID> {
}
