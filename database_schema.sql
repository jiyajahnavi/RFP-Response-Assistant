-- =============================================================================
-- RFP Response Assistant - Complete MySQL Database & Tables DDL Script
-- Target Database: MySQL 8.0+ / MySQL Workbench
-- Character Set: utf8mb4, Collation: utf8mb4_unicode_ci
-- =============================================================================

-- 1. Create and Switch to Database
CREATE DATABASE IF NOT EXISTS `rfp_assistant`
    DEFAULT CHARACTER SET utf8mb4
    DEFAULT COLLATE utf8mb4_unicode_ci;

USE `rfp_assistant`;

-- Temporarily disable foreign key checks for clean recreation if re-running
SET @OLD_FOREIGN_KEY_CHECKS = @@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS = 0;

-- =============================================================================
-- Table 1: application_users
-- Core identity table for Authors, Reviewers, Contributors, and SMEs
-- =============================================================================
DROP TABLE IF EXISTS `response_versions`;
DROP TABLE IF EXISTS `rfp_responses`;
DROP TABLE IF EXISTS `rfp_questions`;
DROP TABLE IF EXISTS `response_library`;
DROP TABLE IF EXISTS `rfps`;
DROP TABLE IF EXISTS `application_users`;

CREATE TABLE `application_users` (
    `UserId` INT NOT NULL AUTO_INCREMENT,
    `DisplayName` VARCHAR(100) NOT NULL,
    `Email` VARCHAR(255) NOT NULL,
    `Role` VARCHAR(50) NOT NULL DEFAULT 'Contributor',
    PRIMARY KEY (`UserId`),
    UNIQUE KEY `uq_application_users_email` (`Email`),
    KEY `ix_application_users_userid` (`UserId`),
    KEY `ix_application_users_email` (`Email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- Table 2: rfps
-- Master Requests for Proposals tracking proposal metadata and submission deadlines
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
    KEY `ix_rfps_rfpid` (`RfpId`),
    KEY `ix_rfps_title` (`Title`),
    KEY `ix_rfps_customername` (`CustomerName`),
    KEY `ix_rfps_status_duedate` (`Status`, `DueDate`),
    CONSTRAINT `fk_rfps_created_by_user`
        FOREIGN KEY (`CreatedBy`) REFERENCES `application_users` (`UserId`)
        ON DELETE SET NULL
        ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- Table 3: rfp_questions
-- Granular questionnaire items extracted from proposal questionnaires (PDF/DOCX/XLSX)
-- Business Invariant: Cascade-deleted when parent RFP is deleted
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
    KEY `ix_rfp_questions_questionid` (`QuestionId`),
    KEY `ix_rfp_questions_rfpid` (`RfpId`),
    KEY `ix_rfp_questions_category` (`Category`),
    KEY `ix_rfp_questions_assignedto` (`AssignedTo`),
    KEY `ix_rfp_questions_rfpid_seq` (`RfpId`, `Sequence`),
    CONSTRAINT `fk_rfp_questions_rfp`
        FOREIGN KEY (`RfpId`) REFERENCES `rfps` (`RfpId`)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT `fk_rfp_questions_assigned_to_user`
        FOREIGN KEY (`AssignedTo`) REFERENCES `application_users` (`UserId`)
        ON DELETE SET NULL
        ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- Table 4: rfp_responses
-- Active draft and approved proposal answers
-- State Machine: Draft -> In Review -> Approved -> Rejected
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
    PRIMARY KEY (`ResponseId`),
    KEY `ix_rfp_responses_responseid` (`ResponseId`),
    KEY `ix_rfp_responses_questionid` (`QuestionId`),
    KEY `ix_rfp_responses_question_status` (`QuestionId`, `Status`),
    CONSTRAINT `fk_rfp_responses_question`
        FOREIGN KEY (`QuestionId`) REFERENCES `rfp_questions` (`QuestionId`)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT `fk_rfp_responses_updater`
        FOREIGN KEY (`UpdatedBy`) REFERENCES `application_users` (`UserId`)
        ON DELETE SET NULL
        ON UPDATE CASCADE,
    CONSTRAINT `fk_rfp_responses_approver`
        FOREIGN KEY (`ApprovedBy`) REFERENCES `application_users` (`UserId`)
        ON DELETE SET NULL
        ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- Table 5: response_versions
-- Immutable audit log capturing full historical revisions for every response edit
-- =============================================================================
CREATE TABLE `response_versions` (
    `VersionId` INT NOT NULL AUTO_INCREMENT,
    `ResponseId` INT NOT NULL,
    `ResponseText` TEXT NOT NULL,
    `VersionNumber` INT NOT NULL DEFAULT 1,
    `UpdatedBy` INT NULL,
    `UpdatedDate` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`VersionId`),
    UNIQUE KEY `ix_response_versions_response_version` (`ResponseId`, `VersionNumber`),
    KEY `ix_response_versions_versionid` (`VersionId`),
    KEY `ix_response_versions_responseid` (`ResponseId`),
    CONSTRAINT `fk_response_versions_response`
        FOREIGN KEY (`ResponseId`) REFERENCES `rfp_responses` (`ResponseId`)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT `fk_response_versions_updater`
        FOREIGN KEY (`UpdatedBy`) REFERENCES `application_users` (`UserId`)
        ON DELETE SET NULL
        ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- Table 6: response_library
-- Verified historical Knowledge Base for RAG retrieval and semantic vector search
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
    KEY `ix_response_library_libraryid` (`LibraryId`),
    KEY `ix_response_library_category` (`Category`),
    KEY `ix_response_library_technology` (`Technology`),
    KEY `ix_response_library_sourcerfpid` (`SourceRfpId`),
    KEY `ix_response_library_cat_tech` (`Category`, `Technology`),
    CONSTRAINT `fk_response_library_source_rfp`
        FOREIGN KEY (`SourceRfpId`) REFERENCES `rfps` (`RfpId`)
        ON DELETE SET NULL
        ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Re-enable foreign key checks
SET FOREIGN_KEY_CHECKS = @OLD_FOREIGN_KEY_CHECKS;

-- =============================================================================
-- Seed Initial Baseline Data (Users, Standard Library Q&As, Sample RFP)
-- =============================================================================

INSERT INTO `application_users` (`UserId`, `DisplayName`, `Email`, `Role`) VALUES
(1, 'Lead RFP Architect', 'architect@enterprise.com', 'Admin'),
(2, 'Security SME Reviewer', 'security.sme@enterprise.com', 'Reviewer'),
(3, 'Cloud Solutions Contributor', 'cloud.contributor@enterprise.com', 'Contributor');

INSERT INTO `response_library` (`Question`, `Answer`, `Category`, `Technology`, `SourceRfpId`, `CreatedDate`) VALUES
('How do you handle SOC 2 compliance and data encryption at rest and in transit?', 'We maintain certified SOC 2 Type II compliance audited annually by independent third parties. All sensitive data is encrypted at rest using AES-256 and in transit using TLS 1.3 cryptographic protocols with automated key rotation via Cloud KMS / HSM.', 'Security & Compliance', 'Enterprise Cloud Security', NULL, CURRENT_TIMESTAMP),
('What is your high availability architecture, SLA uptime guarantee, and Disaster Recovery RTO/RPO?', 'Our architecture guarantees a 99.99% service availability SLA backed by multi-region active-active clusters. Disaster recovery procedures ensure a Recovery Time Objective (RTO) of under 2 hours and a Recovery Point Objective (RPO) of under 15 minutes with automated geo-replication.', 'Support & SLA', 'Multi-Region High Availability', NULL, CURRENT_TIMESTAMP),
('What cloud providers and container orchestration frameworks are supported?', 'Our platform supports multi-cloud deployment across Amazon Web Services (AWS), Microsoft Azure, and Google Cloud Platform (GCP). Workloads are containerized using Docker and orchestrated using managed Kubernetes (EKS, AKS, GKE) with automated autoscaling.', 'Technical Architecture & Infrastructure', 'Kubernetes Multi-Cloud', NULL, CURRENT_TIMESTAMP);

