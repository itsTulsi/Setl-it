package app.spliz.controller;

import app.spliz.dto.PublicProfileResponse;
import app.spliz.service.ProfileQrService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/profile-tokens")
public class ProfileTokenResolverController {

    private final ProfileQrService profileQrService;

    public ProfileTokenResolverController(ProfileQrService profileQrService) {
        this.profileQrService = profileQrService;
    }

    @GetMapping("/{token}")
    public ResponseEntity<PublicProfileResponse> resolveToken(@PathVariable String token) {
        PublicProfileResponse response = profileQrService.resolveProfileToken(token);
        return ResponseEntity.ok(response);
    }
}
