package app.spliz.service.impl;

import app.spliz.dto.DiscoverabilityDto;
import app.spliz.dto.LoginRequest;
import app.spliz.dto.RegisterRequest;
import app.spliz.dto.UserResponse;
import app.spliz.entity.User;
import app.spliz.entity.UserPreferences;
import app.spliz.entity.UserPrivacy;
import app.spliz.entity.enums.UserStatus;
import app.spliz.exception.DuplicateResourceException;
import app.spliz.exception.InvalidCredentialsException;
import app.spliz.exception.ResourceNotFoundException;
import app.spliz.repository.UserPreferencesRepository;
import app.spliz.repository.UserPrivacyRepository;
import app.spliz.repository.UserRepository;
import app.spliz.security.CustomUserDetails;
import app.spliz.security.JwtTokenProvider;
import app.spliz.service.AuthService;
import app.spliz.util.MaskingUtils;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class AuthServiceImpl implements AuthService {

    private final UserRepository userRepository;
    private final UserPreferencesRepository userPreferencesRepository;
    private final UserPrivacyRepository userPrivacyRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final SecurityContextRepository securityContextRepository = new HttpSessionSecurityContextRepository();

    public AuthServiceImpl(
            UserRepository userRepository,
            UserPreferencesRepository userPreferencesRepository,
            UserPrivacyRepository userPrivacyRepository,
            PasswordEncoder passwordEncoder,
            JwtTokenProvider jwtTokenProvider) {
        this.userRepository = userRepository;
        this.userPreferencesRepository = userPreferencesRepository;
        this.userPrivacyRepository = userPrivacyRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
    }

    @Override
    @Transactional
    public UserResponse register(RegisterRequest request) {
        return register(request, null, null);
    }

    @Override
    @Transactional
    public UserResponse register(RegisterRequest request, HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        String normalizedMobile = request.getMobile().trim();
        String normalizedUpi = (request.getUpiId() != null && !request.getUpiId().isBlank())
                ? request.getUpiId().trim().toLowerCase()
                : null;

        // 1. Uniqueness checks
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new DuplicateResourceException("Email already registered", "email", "Already registered");
        }
        if (userRepository.existsByMobileE164(normalizedMobile)) {
            throw new DuplicateResourceException("Mobile already registered", "mobile", "Already registered");
        }
        if (normalizedUpi != null && userRepository.existsByUpiId(normalizedUpi)) {
            throw new DuplicateResourceException("UPI ID already registered", "upiId", "Already registered");
        }

        // 2. Hash password
        String hashedPassword = passwordEncoder.encode(request.getPassword());

        // 3. Create User
        User user = new User(
                request.getName().trim(),
                normalizedEmail,
                normalizedMobile,
                normalizedUpi,
                hashedPassword
        );
        user.setStatus(UserStatus.ACTIVE);
        user.setEmailVerified(false);
        user.setMobileVerified(false);
        User savedUser = userRepository.save(user);

        // 4. Create UserPreferences with defaults
        UserPreferences preferences = new UserPreferences(savedUser);
        userPreferencesRepository.save(preferences);

        // 5. Create UserPrivacy with discoverability defaults / user input
        UserPrivacy privacy = new UserPrivacy(savedUser);
        DiscoverabilityDto discoverability = request.getDiscoverability();
        if (discoverability != null) {
            privacy.setDiscoverableByName(discoverability.isName());
            privacy.setDiscoverableByMobile(discoverability.isMobile());
            privacy.setDiscoverableByUpi(discoverability.isUpi());
        }
        userPrivacyRepository.save(privacy);

        return establishSessionForUser(savedUser, httpRequest, httpResponse);
    }

    @Override
    @Transactional(readOnly = true)
    public UserResponse login(LoginRequest request, HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();

        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new InvalidCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new InvalidCredentialsException("Invalid email or password");
        }

        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new InvalidCredentialsException("Account is " + user.getStatus());
        }

        return establishSessionForUser(user, httpRequest, httpResponse);
    }

    @Override
    public UserResponse establishSessionForUser(User user, HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        CustomUserDetails userDetails = new CustomUserDetails(user);
        UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                userDetails, null, userDetails.getAuthorities());

        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);

        if (httpRequest != null && httpResponse != null) {
            securityContextRepository.saveContext(context, httpRequest, httpResponse);
        }

        String token = jwtTokenProvider.generateToken(user.getId(), user.getEmail());
        return toUserResponse(user, token);
    }

    @Override
    @Transactional(readOnly = true)
    public UserResponse getCurrentUser(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return toUserResponse(user, null);
    }

    @Override
    public void logout(HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        SecurityContextHolder.clearContext();
        if (httpRequest != null) {
            HttpSession session = httpRequest.getSession(false);
            if (session != null) {
                session.invalidate();
            }
        }
    }

    private UserResponse toUserResponse(User user, String token) {
        return new UserResponse(
                user.getId(),
                user.getDisplayName(),
                user.getEmail(),
                MaskingUtils.maskMobile(user.getMobileE164()),
                MaskingUtils.maskUpi(user.getUpiId()),
                user.isEmailVerified(),
                user.isMobileVerified(),
                token
        );
    }
}
