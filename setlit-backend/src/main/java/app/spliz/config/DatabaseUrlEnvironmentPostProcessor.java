package app.spliz.config;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;
import org.springframework.util.StringUtils;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Adapts cloud PostgreSQL connection URLs (such as Neon / Vercel Postgres {@code DATABASE_URL}
 * or {@code DATABASE_URL_UNPOOLED} in {@code postgres://} / {@code postgresql://} URI format)
 * into Spring Datasource and Flyway JDBC properties when {@code DB_URL} is not explicitly set.
 */
public class DatabaseUrlEnvironmentPostProcessor implements EnvironmentPostProcessor {

    private static final String PROPERTY_SOURCE_NAME = "cloudDatabaseUrlProperties";

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        if (StringUtils.hasText(environment.getProperty("DB_URL"))
                || StringUtils.hasText(environment.getProperty("SPRING_DATASOURCE_URL"))) {
            return;
        }

        Map<String, Object> overrides = new LinkedHashMap<>();

        String rawDatasourceUrl = firstNonBlank(
                environment.getProperty("DATABASE_URL"),
                environment.getProperty("POSTGRES_URL")
        );

        String rawUnpooledUrl = firstNonBlank(
                environment.getProperty("DATABASE_URL_UNPOOLED"),
                environment.getProperty("POSTGRES_URL_NON_POOLING")
        );

        if (StringUtils.hasText(rawDatasourceUrl)) {
            JdbcParts ds = parsePostgresUri(rawDatasourceUrl);
            if (ds != null) {
                overrides.put("spring.datasource.url", ds.jdbcUrl());
                if (!StringUtils.hasText(environment.getProperty("DB_USERNAME")) && StringUtils.hasText(ds.username())) {
                    overrides.put("spring.datasource.username", ds.username());
                }
                if (!StringUtils.hasText(environment.getProperty("DB_PASSWORD")) && ds.password() != null) {
                    overrides.put("spring.datasource.password", ds.password());
                }
            }
        } else {
            String pgHost = environment.getProperty("PGHOST");
            String pgDatabase = environment.getProperty("PGDATABASE");
            if (StringUtils.hasText(pgHost) && StringUtils.hasText(pgDatabase)) {
                String pgPort = firstNonBlank(environment.getProperty("PGPORT"), "5432");
                overrides.put("spring.datasource.url",
                        "jdbc:postgresql://" + pgHost.trim() + ":" + pgPort.trim() + "/" + pgDatabase.trim() + "?sslmode=require");
                String pgUser = environment.getProperty("PGUSER");
                String pgPassword = environment.getProperty("PGPASSWORD");
                if (!StringUtils.hasText(environment.getProperty("DB_USERNAME")) && StringUtils.hasText(pgUser)) {
                    overrides.put("spring.datasource.username", pgUser);
                }
                if (!StringUtils.hasText(environment.getProperty("DB_PASSWORD")) && pgPassword != null) {
                    overrides.put("spring.datasource.password", pgPassword);
                }
            }
        }

        if (StringUtils.hasText(rawUnpooledUrl)) {
            JdbcParts flyway = parsePostgresUri(rawUnpooledUrl);
            if (flyway != null) {
                overrides.put("spring.flyway.url", flyway.jdbcUrl());
                if (StringUtils.hasText(flyway.username())) {
                    overrides.put("spring.flyway.user", flyway.username());
                }
                if (flyway.password() != null) {
                    overrides.put("spring.flyway.password", flyway.password());
                }
            }
        }

        if (!overrides.isEmpty()) {
            environment.getPropertySources().addFirst(new MapPropertySource(PROPERTY_SOURCE_NAME, overrides));
        }
    }

    static JdbcParts parsePostgresUri(String rawUrl) {
        if (!StringUtils.hasText(rawUrl)) {
            return null;
        }
        String trimmed = rawUrl.trim();
        if (trimmed.startsWith("jdbc:postgresql://")) {
            return new JdbcParts(trimmed, null, null);
        }
        if (!trimmed.startsWith("postgres://") && !trimmed.startsWith("postgresql://")) {
            return null;
        }

        URI uri = URI.create(trimmed);
        String host = uri.getHost();
        if (!StringUtils.hasText(host)) {
            return null;
        }

        int port = uri.getPort();
        String path = uri.getRawPath();
        StringBuilder jdbc = new StringBuilder("jdbc:postgresql://").append(host);
        if (port > 0) {
            jdbc.append(":").append(port);
        }
        jdbc.append(StringUtils.hasText(path) ? path : "/postgres");

        String query = uri.getRawQuery();
        if (StringUtils.hasText(query)) {
            jdbc.append("?").append(query);
        }

        String username = null;
        String password = null;
        String userInfo = uri.getRawUserInfo();
        if (StringUtils.hasText(userInfo)) {
            int colonIdx = userInfo.indexOf(':');
            if (colonIdx >= 0) {
                username = URLDecoder.decode(userInfo.substring(0, colonIdx), StandardCharsets.UTF_8);
                password = URLDecoder.decode(userInfo.substring(colonIdx + 1), StandardCharsets.UTF_8);
            } else {
                username = URLDecoder.decode(userInfo, StandardCharsets.UTF_8);
            }
        }

        return new JdbcParts(jdbc.toString(), username, password);
    }

    private static String firstNonBlank(String... candidates) {
        for (String candidate : candidates) {
            if (StringUtils.hasText(candidate)) {
                return candidate.trim();
            }
        }
        return null;
    }

    record JdbcParts(String jdbcUrl, String username, String password) {
    }
}
