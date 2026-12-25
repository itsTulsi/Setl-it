package app.spliz;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class SplizBackendApplicationTests {

    @Test
    void contextLoads() {
        // Validates full application context, Flyway migration execution,
        // and Hibernate schema validation (ddl-auto: validate).
    }
}
