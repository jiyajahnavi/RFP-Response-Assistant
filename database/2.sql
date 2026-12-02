
-- ============================================================================
-- RFP RESPONSE ASSISTANT
-- ENTERPRISE AI AUDITING, COMPLIANCE, RAG AND WORKFLOW DATABASE
-- MySQL-compatible script
-- ============================================================================

USE rfp_assistant;

-- ============================================================================
-- 1. EXISTING TABLE EXTENSIONS
-- ============================================================================
-- ALREADY EXECUTED SUCCESSFULLY IN YOUR DATABASE.
-- Do not run these ALTER statements again.
--
-- rfp_responses:
-- EvidenceStatus, ConfidenceScore, SourceCitations, WhyThisAnswer,
-- UnsupportedClaims, MissingInformation, QualityScore, QualityAudit
--
-- rfps:
-- DealValue, PipelineStage


-- ============================================================================
-- 2. COMPLIANCE MATRIX TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS compliance_assessments (
    AssessmentId INT NOT NULL AUTO_INCREMENT,
    RfpId INT NOT NULL,
    QuestionId INT NULL,
    RequirementId VARCHAR(50) NOT NULL DEFAULT 'REQ-001',
    RequirementDescription TEXT NOT NULL,
    Category VARCHAR(100),
    ComplianceStatus VARCHAR(50) NOT NULL DEFAULT 'Needs Review',
    EvidenceSource VARCHAR(255),
    Confidence FLOAT NOT NULL DEFAULT 0.85,
    AssignedTeamMember VARCHAR(100),
    Reviewer VARCHAR(100),
    Notes TEXT,
    CreatedDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    UpdatedDate DATETIME DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (AssessmentId),

    CONSTRAINT fk_compliance_rfp
        FOREIGN KEY (RfpId)
        REFERENCES rfps(RfpId)
        ON DELETE CASCADE,

    CONSTRAINT fk_compliance_question
        FOREIGN KEY (QuestionId)
        REFERENCES rfp_questions(QuestionId)
        ON DELETE CASCADE
) ENGINE=InnoDB;


CREATE INDEX ix_compliance_rfpid
ON compliance_assessments(RfpId);

CREATE INDEX ix_compliance_category
ON compliance_assessments(Category);


-- ============================================================================
-- 3. RISK RADAR TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS risk_assessments (
    RiskId INT NOT NULL AUTO_INCREMENT,
    RfpId INT NOT NULL,
    RiskDescription TEXT NOT NULL,
    Severity VARCHAR(20) NOT NULL DEFAULT 'Medium',
    Category VARCHAR(100) NOT NULL,
    SupportingRfpText TEXT,
    SourceLocation VARCHAR(100),
    Explanation TEXT NOT NULL,
    RecommendedAction TEXT NOT NULL,
    Status VARCHAR(50) NOT NULL DEFAULT 'Active',
    CreatedDate DATETIME DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (RiskId),

    CONSTRAINT fk_risk_rfp
        FOREIGN KEY (RfpId)
        REFERENCES rfps(RfpId)
        ON DELETE CASCADE
) ENGINE=InnoDB;


CREATE INDEX ix_risk_rfpid
ON risk_assessments(RfpId);


-- ============================================================================
-- 4. KNOWLEDGE BASE AND RAG DOCUMENT TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS document_knowledge (
    DocumentId INT NOT NULL AUTO_INCREMENT,
    RfpId INT NULL,
    FileName VARCHAR(255) NOT NULL,
    FileType VARCHAR(20) NOT NULL,
    Department VARCHAR(100) DEFAULT 'Engineering & Security',
    Status VARCHAR(50) NOT NULL DEFAULT 'Uploaded',
    TotalChunks INT NOT NULL DEFAULT 0,
    FileSizeBytes BIGINT NOT NULL DEFAULT 0,
    StoragePath VARCHAR(500),
    UploadedBy INT NULL,
    UploadedDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    ExpiresDate DATETIME,

    PRIMARY KEY (DocumentId),

    CONSTRAINT fk_document_rfp
        FOREIGN KEY (RfpId)
        REFERENCES rfps(RfpId)
        ON DELETE CASCADE,

    CONSTRAINT fk_document_user
        FOREIGN KEY (UploadedBy)
        REFERENCES application_users(UserId)
) ENGINE=InnoDB;


CREATE TABLE IF NOT EXISTS document_chunks (
    ChunkId INT NOT NULL AUTO_INCREMENT,
    DocumentId INT NOT NULL,
    ChunkIndex INT NOT NULL DEFAULT 0,
    Content LONGTEXT NOT NULL,
    PageNumber INT,
    SectionHeading VARCHAR(255),
    EmbeddingJson LONGTEXT,
    TokenCount INT,
    CreatedDate DATETIME DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (ChunkId),

    CONSTRAINT fk_chunk_document
        FOREIGN KEY (DocumentId)
        REFERENCES document_knowledge(DocumentId)
        ON DELETE CASCADE
) ENGINE=InnoDB;


CREATE INDEX ix_doc_chunks_docid
ON document_chunks(DocumentId);


-- ============================================================================
-- 5. AUTONOMOUS 11-STEP WORKFLOW ENGINE
-- ============================================================================

CREATE TABLE IF NOT EXISTS ai_workflow_runs (
    RunId INT NOT NULL AUTO_INCREMENT,
    RfpId INT NOT NULL,
    CurrentStep INT NOT NULL DEFAULT 1,
    StepName VARCHAR(100) NOT NULL DEFAULT 'Upload RFP',
    Status VARCHAR(50) NOT NULL DEFAULT 'Running',
    StepsData JSON,
    ErrorMessage TEXT,
    StartedDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    CompletedDate DATETIME,

    PRIMARY KEY (RunId),

    CONSTRAINT fk_workflow_rfp
        FOREIGN KEY (RfpId)
        REFERENCES rfps(RfpId)
        ON DELETE CASCADE
) ENGINE=InnoDB;


-- ============================================================================
-- 6. AUDIT LOGS
-- ============================================================================

CREATE TABLE IF NOT EXISTS audit_logs (
    LogId INT NOT NULL AUTO_INCREMENT,
    UserId INT NULL,
    Action VARCHAR(100) NOT NULL,
    Resource VARCHAR(100) NOT NULL,
    ResourceId VARCHAR(50),
    Details JSON,
    IpAddress VARCHAR(45),
    Timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (LogId),

    CONSTRAINT fk_audit_user
        FOREIGN KEY (UserId)
        REFERENCES application_users(UserId)
        ON DELETE SET NULL
) ENGINE=InnoDB;


CREATE INDEX ix_audit_action
ON audit_logs(Action);


-- ============================================================================
-- 7. NOTIFICATIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS notifications (
    NotificationId INT NOT NULL AUTO_INCREMENT,
    UserId INT NOT NULL,
    Title VARCHAR(255) NOT NULL,
    Message TEXT NOT NULL,
    Type VARCHAR(50) NOT NULL DEFAULT 'info',
    IsRead BOOLEAN NOT NULL DEFAULT FALSE,
    Link VARCHAR(255),
    CreatedDate DATETIME DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (NotificationId),

    CONSTRAINT fk_notification_user
        FOREIGN KEY (UserId)
        REFERENCES application_users(UserId)
        ON DELETE CASCADE
) ENGINE=InnoDB;


-- ============================================================================
-- 8. SEED DOCUMENT KNOWLEDGE BASE
-- ============================================================================

INSERT IGNORE INTO document_knowledge
(
    DocumentId,
    FileName,
    FileType,
    Department,
    Status,
    TotalChunks,
    FileSizeBytes
)
VALUES
(
    1,
    'SOC2_Type_II_Compliance_Report_2026.pdf',
    'pdf',
    'Security & Legal',
    'Indexed',
    48,
    14200000
),
(
    2,
    'Enterprise_Cloud_Architecture_Blueprint.docx',
    'docx',
    'Solutions Architecture',
    'Indexed',
    32,
    8400000
),
(
    3,
    'Master_Services_Agreement_SLA_Template.pdf',
    'pdf',
    'Finance & Legal',
    'Indexed',
    24,
    3100000
);


-- ============================================================================
-- 9. SEED COMPLIANCE REQUIREMENTS FOR RFP #1
-- Only inserts records if RFP #1 exists.
-- ============================================================================

INSERT IGNORE INTO compliance_assessments
(
    AssessmentId,
    RfpId,
    RequirementId,
    RequirementDescription,
    Category,
    ComplianceStatus,
    EvidenceSource,
    Confidence,
    Notes
)
SELECT
    seed.AssessmentId,
    1,
    seed.RequirementId,
    seed.RequirementDescription,
    seed.Category,
    seed.ComplianceStatus,
    seed.EvidenceSource,
    seed.Confidence,
    seed.Notes
FROM (
    SELECT
        1 AS AssessmentId,
        'REQ-SEC-01' AS RequirementId,
        'ISO 27001 & SOC-2 Type II independent certification mandatory'
            AS RequirementDescription,
        'Mandatory' AS Category,
        'Compliant' AS ComplianceStatus,
        'SOC2_Type_II_Compliance_Report_2026.pdf (Pg. 3)'
            AS EvidenceSource,
        0.98 AS Confidence,
        'Current certification valid through Dec 2027.' AS Notes

    UNION ALL

    SELECT
        2,
        'REQ-OPS-04',
        '24/7/365 follow-the-sun technical support with Tier-3 engineer response under 15 mins',
        'Technical',
        'Compliant',
        'Master_Services_Agreement_SLA_Template.pdf (Section 4.1)',
        0.92,
        'Guaranteed in Enterprise SLA.'

    UNION ALL

    SELECT
        3,
        'REQ-ELG-02',
        'Minimum 5-year verifiable past performance supporting Tier-1 enterprise banking clients',
        'Eligibility',
        'Partially Compliant',
        'Enterprise_Cloud_Architecture_Blueprint.docx',
        0.81,
        'Second reference letter requested from client.'

    UNION ALL

    SELECT
        4,
        'REQ-DR-09',
        'Multi-region disaster recovery with zero data loss (RPO <= 0 seconds)',
        'Technical',
        'Non-Compliant',
        'Enterprise_Cloud_Architecture_Blueprint.docx',
        0.72,
        'Our architecture guarantees RPO <= 15 minutes. Deviation required in response.'
) AS seed
WHERE EXISTS (
    SELECT 1 FROM rfps WHERE RfpId = 1
);


-- ============================================================================
-- 10. SEED GOVERNANCE AUDIT LOG
-- Only inserts records if application user #1 exists.
-- ============================================================================

INSERT IGNORE INTO audit_logs
(
    LogId,
    UserId,
    Action,
    Resource,
    ResourceId,
    Details
)
SELECT
    seed.LogId,
    1,
    seed.Action,
    seed.Resource,
    seed.ResourceId,
    seed.Details
FROM (
    SELECT
        1 AS LogId,
        'RFP_INTAKE_PROVISIONED' AS Action,
        'RFP' AS Resource,
        '1' AS ResourceId,
        JSON_OBJECT(
            'title', 'Enterprise Multi-Cloud Modernization',
            'client', 'Acme Ltd.'
        ) AS Details

    UNION ALL

    SELECT
        2,
        'AI_DRAFT_GENERATED',
        'Question',
        '1',
        JSON_OBJECT(
            'confidence', 0.94,
            'sources', JSON_ARRAY('SOC2_Report.pdf')
        )

    UNION ALL

    SELECT
        3,
        'COMPLIANCE_MATRIX_VERIFIED',
        'Compliance',
        '1',
        JSON_OBJECT(
            'total', 24,
            'compliant', 22,
            'score', '91%'
        )
) AS seed
WHERE EXISTS (
    SELECT 1 FROM application_users WHERE UserId = 1
);


-- ============================================================================
-- 11. DATABASE VERIFICATION
-- ============================================================================

SHOW TABLES;

DESCRIBE compliance_assessments;
DESCRIBE risk_assessments;
DESCRIBE document_knowledge;
DESCRIBE document_chunks;
DESCRIBE ai_workflow_runs;
DESCRIBE audit_logs;
DESCRIBE notifications;

SELECT * FROM compliance_assessments;
SELECT * FROM risk_assessments;
SELECT * FROM document_knowledge;
SELECT * FROM ai_workflow_runs;
SELECT * FROM audit_logs;
SELECT * FROM notifications;

-- ============================================================================
-- END OF SCRIPT
-- ============================================================================
