package app.spliz.repository;

import app.spliz.entity.FriendRequest;
import app.spliz.entity.enums.FriendRequestStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface FriendRequestRepository extends JpaRepository<FriendRequest, UUID> {

    List<FriendRequest> findByRecipient_IdAndStatus(UUID recipientId, FriendRequestStatus status);

    List<FriendRequest> findBySender_IdAndStatus(UUID senderId, FriendRequestStatus status);

    List<FriendRequest> findByRecipient_IdAndStatusOrderByCreatedAtDesc(UUID recipientId, FriendRequestStatus status);

    List<FriendRequest> findBySender_IdAndStatusOrderByCreatedAtDesc(UUID senderId, FriendRequestStatus status);

    Optional<FriendRequest> findBySender_IdAndRecipient_IdAndStatus(UUID senderId, UUID recipientId, FriendRequestStatus status);

    @Query("SELECT COUNT(fr) > 0 FROM FriendRequest fr WHERE fr.status = app.spliz.entity.enums.FriendRequestStatus.ACCEPTED AND ((fr.sender.id = :userA AND fr.recipient.id = :userB) OR (fr.sender.id = :userB AND fr.recipient.id = :userA))")
    boolean areFriends(@Param("userA") UUID userA, @Param("userB") UUID userB);

    @Query("SELECT fr FROM FriendRequest fr WHERE fr.status = app.spliz.entity.enums.FriendRequestStatus.PENDING AND ((fr.sender.id = :userA AND fr.recipient.id = :userB) OR (fr.sender.id = :userB AND fr.recipient.id = :userA))")
    Optional<FriendRequest> findPendingBetween(@Param("userA") UUID userA, @Param("userB") UUID userB);

    @Query("SELECT fr FROM FriendRequest fr WHERE fr.status = app.spliz.entity.enums.FriendRequestStatus.ACCEPTED AND ((fr.sender.id = :userA AND fr.recipient.id = :userB) OR (fr.sender.id = :userB AND fr.recipient.id = :userA))")
    Optional<FriendRequest> findAcceptedBetween(@Param("userA") UUID userA, @Param("userB") UUID userB);

    @Query("SELECT fr FROM FriendRequest fr JOIN FETCH fr.sender s JOIN FETCH fr.recipient r WHERE fr.status = app.spliz.entity.enums.FriendRequestStatus.ACCEPTED AND (fr.sender.id = :userId OR fr.recipient.id = :userId) ORDER BY COALESCE(fr.respondedAt, fr.createdAt) DESC")
    List<FriendRequest> findAllAcceptedForUser(@Param("userId") UUID userId);

    @Query("SELECT fr FROM FriendRequest fr WHERE (fr.status = app.spliz.entity.enums.FriendRequestStatus.ACCEPTED OR fr.status = app.spliz.entity.enums.FriendRequestStatus.PENDING) AND ((fr.sender.id = :userA AND fr.recipient.id = :userB) OR (fr.sender.id = :userB AND fr.recipient.id = :userA))")
    Optional<FriendRequest> findActiveBetween(@Param("userA") UUID userA, @Param("userB") UUID userB);
}
