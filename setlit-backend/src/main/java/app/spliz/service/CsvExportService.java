package app.spliz.service;

import java.util.UUID;

public interface CsvExportService {

    String exportGroupExpensesCsv(UUID groupId, UUID currentUserId);

    String exportGroupSettlementsCsv(UUID groupId, UUID currentUserId);
}
