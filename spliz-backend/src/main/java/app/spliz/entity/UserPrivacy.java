package app.spliz.entity;

import jakarta.persistence.*;
import org.springframework.data.domain.Persistable;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "user_privacy")
public class UserPrivacy implements Persistable<UUID> {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "user_id")
    private User user;

    @Transient
    private boolean isNew = true;

    @Column(name = "discoverable_by_name", nullable = false)
    private boolean discoverableByName = false;

    @Column(name = "discoverable_by_mobile", nullable = false)
    private boolean discoverableByMobile = false;

    @Column(name = "discoverable_by_upi", nullable = false)
    private boolean discoverableByUpi = false;

    @Column(name = "friends_can_see_email", nullable = false)
    private boolean friendsCanSeeEmail = false;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public UserPrivacy() {
    }

    public UserPrivacy(User user) {
        this.user = user;
        if (user != null) {
            this.userId = user.getId();
        }
    }

    @PrePersist
    @PreUpdate
    protected void onPersistOrUpdate() {
        if (updatedAt == null) {
            updatedAt = Instant.now();
        }
    }

    @Override
    public UUID getId() {
        return userId;
    }

    @Override
    public boolean isNew() {
        return isNew;
    }

    @PostLoad
    @PostPersist
    protected void markNotNew() {
        this.isNew = false;
    }

    public UUID getUserId() {
        return userId;
    }

    public void setUserId(UUID userId) {
        this.userId = userId;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
        if (user != null) {
            this.userId = user.getId();
        }
    }

    public boolean isDiscoverableByName() {
        return discoverableByName;
    }

    public void setDiscoverableByName(boolean discoverableByName) {
        this.discoverableByName = discoverableByName;
    }

    public boolean isDiscoverableByMobile() {
        return discoverableByMobile;
    }

    public void setDiscoverableByMobile(boolean discoverableByMobile) {
        this.discoverableByMobile = discoverableByMobile;
    }

    public boolean isDiscoverableByUpi() {
        return discoverableByUpi;
    }

    public void setDiscoverableByUpi(boolean discoverableByUpi) {
        this.discoverableByUpi = discoverableByUpi;
    }

    public boolean isFriendsCanSeeEmail() {
        return friendsCanSeeEmail;
    }

    public void setFriendsCanSeeEmail(boolean friendsCanSeeEmail) {
        this.friendsCanSeeEmail = friendsCanSeeEmail;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        UserPrivacy that = (UserPrivacy) o;
        return Objects.equals(userId, that.userId);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(userId);
    }
}
