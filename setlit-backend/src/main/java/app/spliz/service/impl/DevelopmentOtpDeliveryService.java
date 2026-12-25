package app.spliz.service.impl;

import app.spliz.entity.enums.OtpPurpose;
import app.spliz.service.OtpDeliveryService;
import app.spliz.util.MaskingUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Development-only mock OTP delivery adapter.
 * Never active when the "prod" Spring profile is enabled or SPLIZ_OTP_MODE != mock.
 * No SMS is sent; the code is printed to local logs and captured in an in-memory test outbox.
 */
@Service
@Profile("!prod")
@ConditionalOnProperty(name = "SPLIZ_OTP_MODE", havingValue = "mock", matchIfMissing = true)
public class DevelopmentOtpDeliveryService implements OtpDeliveryService {

    private static final Logger log = LoggerFactory.getLogger(DevelopmentOtpDeliveryService.class);

    private final Map<String, String> devOutbox = new ConcurrentHashMap<>();

    @Override
    public void sendOtp(String canonicalMobile, String code, OtpPurpose purpose) {
        String key = outboxKey(canonicalMobile, purpose);
        devOutbox.put(key, code);
        log.info("[DEV MOCK OTP - NO SMS SENT] purpose={} mobile={} code={}",
                purpose, MaskingUtils.maskMobile(canonicalMobile), code);
    }

    public Optional<String> getLastCode(String canonicalMobile, OtpPurpose purpose) {
        return Optional.ofNullable(devOutbox.get(outboxKey(canonicalMobile, purpose)));
    }

    public void clearOutbox() {
        devOutbox.clear();
    }

    private String outboxKey(String mobile, OtpPurpose purpose) {
        return purpose.name() + ":" + mobile;
    }
}
