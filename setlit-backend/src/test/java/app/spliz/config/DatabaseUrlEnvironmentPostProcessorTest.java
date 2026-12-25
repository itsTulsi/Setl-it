package app.spliz.config;

import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;
import org.springframework.core.env.MapPropertySource;
import org.springframework.mock.env.MockEnvironment;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class DatabaseUrlEnvironmentPostProcessorTest {

    private final DatabaseUrlEnvironmentPostProcessor processor = new DatabaseUrlEnvironmentPostProcessor();

    @Test
    void adaptsNeonPooledAndUnpooledUrlsToJdbcProperties() {
        MockEnvironment env = new MockEnvironment();
        env.getPropertySources().addLast(new MapPropertySource("testEnv", Map.of(
                "DATABASE_URL", "postgresql://neondb_owner:p%40ss%23word@ep-cool-rain-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require",
                "DATABASE_URL_UNPOOLED", "postgres://neondb_owner:p%40ss%23word@ep-cool-rain.us-east-1.aws.neon.tech/neondb?sslmode=require"
        )));

        processor.postProcessEnvironment(env, new SpringApplication());

        assertEquals(
                "jdbc:postgresql://ep-cool-rain-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require",
                env.getProperty("spring.datasource.url")
        );
        assertEquals("neondb_owner", env.getProperty("spring.datasource.username"));
        assertEquals("p@ss#word", env.getProperty("spring.datasource.password"));
        assertEquals(
                "jdbc:postgresql://ep-cool-rain.us-east-1.aws.neon.tech/neondb?sslmode=require",
                env.getProperty("spring.flyway.url")
        );
        assertEquals("neondb_owner", env.getProperty("spring.flyway.user"));
        assertEquals("p@ss#word", env.getProperty("spring.flyway.password"));
    }

    @Test
    void respectsExplicitDbUrlWithoutOverwriting() {
        MockEnvironment env = new MockEnvironment();
        env.getPropertySources().addFirst(new MapPropertySource("explicit", Map.of(
                "DB_URL", "jdbc:postgresql://localhost:5434/spliz",
                "DATABASE_URL", "postgresql://other:secret@neon.tech/other"
        )));

        processor.postProcessEnvironment(env, new SpringApplication());

        assertNull(env.getProperty("spring.datasource.url"));
        assertNull(env.getProperty("spring.flyway.url"));
    }

    @Test
    void fallsBackToPgHostEnvironmentVariables() {
        MockEnvironment env = new MockEnvironment();
        env.getPropertySources().addLast(new MapPropertySource("pgVars", Map.of(
                "PGHOST", "ep-test.us-east-1.aws.neon.tech",
                "PGDATABASE", "neondb",
                "PGUSER", "app_user",
                "PGPASSWORD", "secret123"
        )));

        processor.postProcessEnvironment(env, new SpringApplication());

        assertEquals(
                "jdbc:postgresql://ep-test.us-east-1.aws.neon.tech:5432/neondb?sslmode=require",
                env.getProperty("spring.datasource.url")
        );
        assertEquals("app_user", env.getProperty("spring.datasource.username"));
        assertEquals("secret123", env.getProperty("spring.datasource.password"));
    }
}
