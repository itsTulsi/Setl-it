package app.spliz.util;

import java.util.List;
import java.util.Set;

public final class CsvUtils {

    private static final Set<Character> FORMULA_PREFIXES = Set.of('=', '+', '-', '@', '\t', '\r');

    private CsvUtils() {
    }

    public static String escapeCsvCell(Object value) {
        if (value == null) {
            return "";
        }

        String str = value.toString();
        if (str.isEmpty()) {
            return "";
        }

        // Formula injection protection
        // Check if raw or leading-whitespace-stripped string starts with formula characters
        char firstRaw = str.charAt(0);
        String trimmed = str.stripLeading();
        char firstTrimmed = trimmed.isEmpty() ? firstRaw : trimmed.charAt(0);

        boolean needsFormulaSanitization = FORMULA_PREFIXES.contains(firstRaw) || FORMULA_PREFIXES.contains(firstTrimmed);

        if (needsFormulaSanitization) {
            str = "'" + str;
        }

        // CSV escaping: if contains comma, quote, or newline
        boolean needsQuotes = str.contains(",") || str.contains("\"") || str.contains("\n") || str.contains("\r")
                || str.startsWith(" ") || str.endsWith(" ");

        if (needsQuotes) {
            return "\"" + str.replace("\"", "\"\"") + "\"";
        }

        return str;
    }

    public static String toCsvLine(List<?> cells) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < cells.size(); i++) {
            if (i > 0) {
                sb.append(",");
            }
            sb.append(escapeCsvCell(cells.get(i)));
        }
        sb.append("\r\n");
        return sb.toString();
    }
}
