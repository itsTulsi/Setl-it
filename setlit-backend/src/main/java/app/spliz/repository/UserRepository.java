package app.spliz.repository;

import app.spliz.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByEmail(String email);

    Optional<User> findByMobileE164(String mobileE164);

    Optional<User> findByUpiId(String upiId);

    boolean existsByEmail(String email);

    boolean existsByMobileE164(String mobileE164);

    boolean existsByUpiId(String upiId);

    @Query("SELECT u FROM User u, UserPrivacy p WHERE u.id = p.userId AND p.discoverableByName = true AND LOWER(u.displayName) LIKE LOWER(CONCAT('%', :query, '%')) AND u.id != :excludeUserId AND u.status = app.spliz.entity.enums.UserStatus.ACTIVE ORDER BY u.displayName ASC")
    List<User> searchByName(@Param("query") String query, @Param("excludeUserId") UUID excludeUserId);

    @Query("SELECT u FROM User u, UserPrivacy p WHERE u.id = p.userId AND p.discoverableByMobile = true AND u.mobileE164 = :mobileE164 AND u.id != :excludeUserId AND u.status = app.spliz.entity.enums.UserStatus.ACTIVE")
    List<User> searchByMobile(@Param("mobileE164") String mobileE164, @Param("excludeUserId") UUID excludeUserId);

    @Query("SELECT u FROM User u, UserPrivacy p WHERE u.id = p.userId AND p.discoverableByUpi = true AND LOWER(u.upiId) = LOWER(:upiId) AND u.id != :excludeUserId AND u.status = app.spliz.entity.enums.UserStatus.ACTIVE")
    List<User> searchByUpi(@Param("upiId") String upiId, @Param("excludeUserId") UUID excludeUserId);
}
