package app.spliz.service;

import app.spliz.dto.LoginRequest;
import app.spliz.dto.RegisterRequest;
import app.spliz.dto.UserResponse;
import app.spliz.entity.User;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import java.util.UUID;

public interface AuthService {

    UserResponse register(RegisterRequest request);

    UserResponse register(RegisterRequest request, HttpServletRequest httpRequest, HttpServletResponse httpResponse);

    UserResponse login(LoginRequest request, HttpServletRequest httpRequest, HttpServletResponse httpResponse);

    UserResponse establishSessionForUser(User user, HttpServletRequest httpRequest, HttpServletResponse httpResponse);

    UserResponse getCurrentUser(UUID userId);

    void logout(HttpServletRequest httpRequest, HttpServletResponse httpResponse);
}
