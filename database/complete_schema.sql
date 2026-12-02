-- =============================================================================
-- RFP Response Assistant - Complete Unified MySQL 8.0+ Schema (All 13 Tables)
-- Synchronized with SQLAlchemy ORM models in backend/app/models/entities.py
-- Character Set: utf8mb4 | Collation: utf8mb4_unicode_ci | Engine: InnoDB
-- =============================================================================

CREATE DATABASE IF NOT EXISTS `rfp_assistant`
    DEFAULT CHARACTER SET utf8mb4
    DEFAULT COLLATE utf8mb4_unicode_ci;

USE `rfp_assistant`;

SET @OLD_FOREIGN_KEY_CHECKS = @@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS = 0;

-- Drop in reverse dependency order for clean idempotent re-execution
DROP TABLE IF EXISTS `notifications`;
DROP TABLE IF EXISTS `audit_logs`;
DROP TABLE IF EXISTS `ai_workflow_runs`;
DROP TABLE IF EXISTS `document_chunks`;
DROP TABLE IF EXISTS `document_knowledge`;
DROP TABLE IF EXISTS `risk_assessments`;
DROP TABLE IF EXISTS `compliance_assessments`;
DROP TABLE IF EXISTS `response_library`;
DROP TABLE IF EXISTS `response_versions`;
DROP TABLE IF EXISTS `rfp_responses`;
DROP TABLE IF EXISTS `rfp_questions`;
DROP TABLE IF EXISTS `rfps`;
DROP TABLE IF EXISTS `application_users`;

-- =============================================================================
-- 1. application_users
-- =============================================================================
CREATE TABLE `application_users` (
    `UserId` INT NOT NULL AUTO_INCREMENT,
    `DisplayName` VARCHAR(100) NOT NULL,
    `Email` VARCHAR(255) NOT NULL,
    `PasswordHash` VARCHAR(255) NULL,
    `Role` VARCHAR(50) NOT NULL DEFAULT 'Company Manager',
    `Company` VARCHAR(150) NULL DEFAULT 'Enterprise Corporate',
    `AuthProvider` VARCHAR(50) NOT NULL DEFAULT 'local',
    `AvatarUrl` VARCHAR(500) NULL,
    `CreatedDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`UserId`),
    UNIQUE KEY `uq_application_users_email` (`Email`),
    KEY `ix_application_users_userid` (`UserId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- 2. rfps
-- =============================================================================
CREATE TABLE `rfps` (
    `RfpId` INT NOT NULL AUTO_INCREMENT,
    `Title` VARCHAR(255) NOT NULL,
    `CustomerName` VARCHAR(255) NOT NULL,
    `Description` TEXT NULL,
    `DueDate` DATETIME NULL,
    `Status` VARCHAR(50) NOT NULL DEFAULT 'Draft',
    `CreatedBy` INT NULL,
    `CreatedDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `UpdatedDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`RfpId`),
    KEY `ix_rfps_title` (`Title`),
    KEY `ix_rfps_customername` (`CustomerName`),
    KEY `ix_rfps_status_duedate` (`Status`, `DueDate`),
    CONSTRAINT `fk_rfps_created_by_user`
        FOREIGN KEY (`CreatedBy`) REFERENCES `application_users` (`UserId`)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- 3. rfp_questions
-- =============================================================================
CREATE TABLE `rfp_questions` (
    `QuestionId` INT NOT NULL AUTO_INCREMENT,
    `RfpId` INT NOT NULL,
    `QuestionText` TEXT NOT NULL,
    `Category` VARCHAR(100) NULL,
    `Sequence` INT NOT NULL DEFAULT 1,
    `Status` VARCHAR(50) NOT NULL DEFAULT 'Pending',
    `AssignedTo` INT NULL,
    `CreatedDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`QuestionId`),
    KEY `ix_rfp_questions_rfpid` (`RfpId`),
    KEY `ix_rfp_questions_category` (`Category`),
    KEY `ix_rfp_questions_assignedto` (`AssignedTo`),
    KEY `ix_rfp_questions_rfpid_seq` (`RfpId`, `Sequence`),
    CONSTRAINT `fk_rfp_questions_rfp`
        FOREIGN KEY (`RfpId`) REFERENCES `rfps` (`RfpId`)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_rfp_questions_assigned_to_user`
        FOREIGN KEY (`AssignedTo`) REFERENCES `application_users` (`UserId`)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- 4. rfp_responses
-- =============================================================================
CREATE TABLE `rfp_responses` (
    `ResponseId` INT NOT NULL AUTO_INCREMENT,
    `QuestionId` INT NOT NULL,
    `ResponseText` TEXT NOT NULL,
    `IsAIGenerated` TINYINT(1) NOT NULL DEFAULT 0,
    `Status` VARCHAR(50) NOT NULL DEFAULT 'Draft',
    `UpdatedBy` INT NULL,
    `UpdatedDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    `ApprovedBy` INT NULL,
    `ApprovedDate` DATETIME NULL,
    `EvidenceStatus` VARCHAR(50) NOT NULL DEFAULT 'Requires Human Review',
    `ConfidenceScore` FLOAT NULL DEFAULT 0.75,
    `SourceCitations` JSON NULL,
    `WhyThisAnswer` TEXT NULL,
    `UnsupportedClaims` JSON NULL,
    `MissingInformation` JSON NULL,
    `QualityScore` FLOAT NULL,
    `QualityAudit` JSON NULL,
    PRIMARY KEY (`ResponseId`),
    KEY `ix_rfp_responses_questionid` (`QuestionId`),
    KEY `ix_rfp_responses_question_status` (`QuestionId`, `Status`),
    CONSTRAINT `fk_rfp_responses_question`
        FOREIGN KEY (`QuestionId`) REFERENCES `rfp_questions` (`QuestionId`)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_rfp_responses_updater`
        FOREIGN KEY (`UpdatedBy`) REFERENCES `application_users` (`UserId`)
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT `fk_rfp_responses_approver`
        FOREIGN KEY (`ApprovedBy`) REFERENCES `application_users` (`UserId`)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- 5. response_versions
-- =============================================================================
CREATE TABLE `response_versions` (
    `VersionId` INT NOT NULL AUTO_INCREMENT,
    `ResponseId` INT NOT NULL,
    `ResponseText` TEXT NOT NULL,
    `VersionNumber` INT NOT NULL DEFAULT 1,
    `UpdatedBy` INT NULL,
    `UpdatedDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `ChangeDescription` VARCHAR(255) NULL,
    PRIMARY KEY (`VersionId`),
    UNIQUE KEY `ix_response_versions_response_version` (`ResponseId`, `VersionNumber`),
    KEY `ix_response_versions_responseid` (`ResponseId`),
    CONSTRAINT `fk_response_versions_response`
        FOREIGN KEY (`ResponseId`) REFERENCES `rfp_responses` (`ResponseId`)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_response_versions_updater`
        FOREIGN KEY (`UpdatedBy`) REFERENCES `application_users` (`UserId`)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- 6. response_library
-- =============================================================================
CREATE TABLE `response_library` (
    `LibraryId` INT NOT NULL AUTO_INCREMENT,
    `Question` TEXT NOT NULL,
    `Answer` TEXT NOT NULL,
    `Category` VARCHAR(100) NULL,
    `Technology` VARCHAR(100) NULL,
    `SourceRfpId` INT NULL,
    `CreatedDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`LibraryId`),
    KEY `ix_response_library_category` (`Category`),
    KEY `ix_response_library_technology` (`Technology`),
    KEY `ix_response_library_sourcerfpid` (`SourceRfpId`),
    KEY `ix_response_library_cat_tech` (`Category`, `Technology`),
    CONSTRAINT `fk_response_library_source_rfp`
        FOREIGN KEY (`SourceRfpId`) REFERENCES `rfps` (`RfpId`)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- 7. compliance_assessments
-- =============================================================================
CREATE TABLE `compliance_assessments` (
    `AssessmentId` INT NOT NULL AUTO_INCREMENT,
    `RfpId` INT NOT NULL,
    `QuestionId` INT NULL,
    `RequirementId` VARCHAR(50) NOT NULL DEFAULT 'REQ-001',
    `RequirementDescription` TEXT NOT NULL,
    `Category` VARCHAR(100) NULL,
    `ComplianceStatus` VARCHAR(50) NOT NULL DEFAULT 'Needs Review',
    `EvidenceSource` VARCHAR(255) NULL,
    `Confidence` FLOAT NOT NULL DEFAULT 0.85,
    `AssignedTeamMember` VARCHAR(100) NULL,
    `Reviewer` VARCHAR(100) NULL,
    `Notes` TEXT NULL,
    `CreatedDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `UpdatedDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`AssessmentId`),
    KEY `ix_compliance_rfpid` (`RfpId`),
    KEY `ix_compliance_questionid` (`QuestionId`),
    KEY `ix_compliance_category` (`Category`),
    CONSTRAINT `fk_compliance_rfp`
        FOREIGN KEY (`RfpId`) REFERENCES `rfps` (`RfpId`)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_compliance_question`
        FOREIGN KEY (`QuestionId`) REFERENCES `rfp_questions` (`QuestionId`)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- 8. risk_assessments
-- =============================================================================
CREATE TABLE `risk_assessments` (
    `RiskId` INT NOT NULL AUTO_INCREMENT,
    `RfpId` INT NOT NULL,
    `RiskDescription` TEXT NOT NULL,
    `Severity` VARCHAR(20) NOT NULL DEFAULT 'Medium',
    `Category` VARCHAR(100) NOT NULL,
    `SupportingRfpText` TEXT NULL,
    `SourceLocation` VARCHAR(100) NULL,
    `Explanation` TEXT NOT NULL,
    `RecommendedAction` TEXT NOT NULL,
    `Status` VARCHAR(50) NOT NULL DEFAULT 'Active',
    `CreatedDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`RiskId`),
    KEY `ix_risk_rfpid` (`RfpId`),
    CONSTRAINT `fk_risk_rfp`
        FOREIGN KEY (`RfpId`) REFERENCES `rfps` (`RfpId`)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- 9. document_knowledge
-- =============================================================================
CREATE TABLE `document_knowledge` (
    `DocumentId` INT NOT NULL AUTO_INCREMENT,
    `RfpId` INT NULL,
    `FileName` VARCHAR(255) NOT NULL,
    `FileType` VARCHAR(20) NOT NULL,
    `Department` VARCHAR(100) NULL DEFAULT 'Engineering',
    `Status` VARCHAR(50) NOT NULL DEFAULT 'Uploaded',
    `TotalChunks` INT NOT NULL DEFAULT 0,
    `FileSizeBytes` BIGINT NOT NULL DEFAULT 0,
    `StoragePath` VARCHAR(500) NULL,
    `UploadedBy` INT NULL,
    `UploadedDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `ExpiresDate` DATETIME NULL,
    PRIMARY KEY (`DocumentId`),
    KEY `ix_doc_knowledge_rfpid` (`RfpId`),
    CONSTRAINT `fk_document_rfp`
        FOREIGN KEY (`RfpId`) REFERENCES `rfps` (`RfpId`)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_document_user`
        FOREIGN KEY (`UploadedBy`) REFERENCES `application_users` (`UserId`)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- 10. document_chunks
-- =============================================================================
CREATE TABLE `document_chunks` (
    `ChunkId` INT NOT NULL AUTO_INCREMENT,
    `DocumentId` INT NOT NULL,
    `ChunkIndex` INT NOT NULL DEFAULT 0,
    `Content` LONGTEXT NOT NULL,
    `PageNumber` INT NULL,
    `SectionHeading` VARCHAR(255) NULL,
    `EmbeddingJson` LONGTEXT NULL,
    `TokenCount` INT NULL,
    `CreatedDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`ChunkId`),
    KEY `ix_doc_chunks_docid` (`DocumentId`),
    CONSTRAINT `fk_chunk_document`
        FOREIGN KEY (`DocumentId`) REFERENCES `document_knowledge` (`DocumentId`)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- 11. ai_workflow_runs
-- =============================================================================
CREATE TABLE `ai_workflow_runs` (
    `RunId` INT NOT NULL AUTO_INCREMENT,
    `RfpId` INT NOT NULL,
    `CurrentStep` INT NOT NULL DEFAULT 1,
    `StepName` VARCHAR(100) NOT NULL DEFAULT 'Upload RFP',
    `Status` VARCHAR(50) NOT NULL DEFAULT 'Running',
    `StepsData` JSON NULL,
    `ErrorMessage` TEXT NULL,
    `StartedDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `CompletedDate` DATETIME NULL,
    PRIMARY KEY (`RunId`),
    KEY `ix_workflow_rfpid` (`RfpId`),
    CONSTRAINT `fk_workflow_rfp`
        FOREIGN KEY (`RfpId`) REFERENCES `rfps` (`RfpId`)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- 12. audit_logs
-- =============================================================================
CREATE TABLE `audit_logs` (
    `LogId` INT NOT NULL AUTO_INCREMENT,
    `UserId` INT NULL,
    `Action` VARCHAR(100) NOT NULL,
    `Resource` VARCHAR(100) NOT NULL,
    `ResourceId` VARCHAR(50) NULL,
    `Details` JSON NULL,
    `IpAddress` VARCHAR(45) NULL,
    `Timestamp` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`LogId`),
    KEY `ix_audit_userid` (`UserId`),
    KEY `ix_audit_action` (`Action`),
    CONSTRAINT `fk_audit_user`
        FOREIGN KEY (`UserId`) REFERENCES `application_users` (`UserId`)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- 13. notifications
-- =============================================================================
CREATE TABLE `notifications` (
    `NotificationId` INT NOT NULL AUTO_INCREMENT,
    `UserId` INT NOT NULL,
    `Title` VARCHAR(255) NOT NULL,
    `Message` TEXT NOT NULL,
    `Type` VARCHAR(50) NOT NULL DEFAULT 'info',
    `IsRead` TINYINT(1) NOT NULL DEFAULT 0,
    `Link` VARCHAR(255) NULL,
    `CreatedDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`NotificationId`),
    KEY `ix_notifications_userid` (`UserId`),
    CONSTRAINT `fk_notification_user`
        FOREIGN KEY (`UserId`) REFERENCES `application_users` (`UserId`)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = @OLD_FOREIGN_KEY_CHECKS;
