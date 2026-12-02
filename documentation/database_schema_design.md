# Database Schema Design & Table Structure

**Project:** RFP Response Assistant  
**Target RDBMS:** MySQL 8.0+ (`InnoDB`, `utf8mb4_unicode_ci`) & SQLite 3 (local dev / testing)  
**ORM Layer:** SQLAlchemy 2.0 (`backend/app/models/entities.py`) + Alembic (`backend/alembic/`)  
**SQL Scripts:** [`database/run_all.sql`](../database/run_all.sql) (modular scripts [`00_database_init.sql`](../database/00_database_init.sql) through [`12_drop_all_tables.sql`](../database/12_drop_all_tables.sql))

---

## 1. Entity-Relationship (ER) Overview

The database comprises **13 normalized relational tables** grouped into four functional domains:

1. **Identity & Access (`1` table):** `application_users`
2. **Core RFP & Proposal Lifecycle (`5` tables):** `rfps`, `rfp_questions`, `rfp_responses`, `response_versions`, `response_library`
3. **Enterprise AI Intelligence & RAG 2.0 (`4` tables):** `compliance_assessments`, `risk_assessments`, `document_knowledge`, `document_chunks`
4. **Orchestration & Governance (`3` tables):** `ai_workflow_runs`, `audit_logs`, `notifications`

```
application_users (1) ──< (N) rfps (1) ──< (N) rfp_questions (1) ──< (N) rfp_responses (1) ──< (N) response_versions
       │                        │                    │
       │                        ├──< (N) compliance_assessments
       │                        ├──< (N) risk_assessments
       │                        ├──< (N) document_knowledge (1) ──< (N) document_chunks
       │                        ├──< (N) ai_workflow_runs
       │                        └──< (N) response_library (via SourceRfpId)
       ├──< (N) audit_logs
       └──< (N) notifications
```

---

## 2. Referential Integrity & Cascading Rules

| Parent Table | Child Table | Foreign Key | On Delete | Rationale |
|---|---|---|---|---|
| `application_users` | `rfps` | `CreatedBy` | `SET NULL` | Preserve historical RFPs if creator account is deactivated |
| `application_users` | `rfp_questions` | `AssignedTo` | `SET NULL` | Unassign SME without deleting questionnaire items |
| `application_users` | `rfp_responses` | `UpdatedBy`, `ApprovedBy` | `SET NULL` | Retain proposal answers & approval timestamps |
| `application_users` | `audit_logs` | `UserId` | `SET NULL` | Immutable governance audit trail |
| `application_users` | `notifications` | `UserId` | `CASCADE` | User-specific inbox alerts removed with user |
| `rfps` | `rfp_questions` | `RfpId` | `CASCADE` | Deleting an RFP removes all its questions |
| `rfp_questions` | `rfp_responses` | `QuestionId` | `CASCADE` | Deleting a question removes its draft/approved responses |
| `rfp_responses` | `response_versions` | `ResponseId` | `CASCADE` | Version history belongs strictly to parent response |
| `rfps` | `response_library` | `SourceRfpId` | `SET NULL` | Approved KB answers survive deletion of source RFP |
| `rfps` | `compliance_assessments` | `RfpId` | `CASCADE` | Compliance matrix is scoped to an RFP |
| `rfp_questions` | `compliance_assessments` | `QuestionId` | `CASCADE` | Requirement assessment tied to question lifecycle |
| `rfps` | `risk_assessments` | `RfpId` | `CASCADE` | Risk radar findings scoped to an RFP |
| `rfps` | `document_knowledge` | `RfpId` | `CASCADE` | RFP-scoped docs removed with RFP (`NULL` = global corporate doc) |
| `document_knowledge` | `document_chunks` | `DocumentId` | `CASCADE` | Vector chunks removed when parent document is deleted |
| `rfps` | `ai_workflow_runs` | `RfpId` | `CASCADE` | Workflow pipeline logs scoped to an RFP |

---

## 3. Complete Table Structures (13 Tables)

### 3.1 `application_users`
Stores enterprise authors, SMEs, reviewers, and managers (supports local bcrypt auth and Google OAuth).

| Column | Type | Nullable | Default | Constraints / Indexes |
|---|---|---|---|---|
| `UserId` | `INT` | NO | `AUTO_INCREMENT` | `PRIMARY KEY`, `ix_application_users_userid` |
| `DisplayName` | `VARCHAR(100)` | NO | — | — |
| `Email` | `VARCHAR(255)` | NO | — | `UNIQUE (uq_application_users_email)` |
| `PasswordHash` | `VARCHAR(255)` | YES | `NULL` | `NULL` for OAuth-only users |
| `Role` | `VARCHAR(50)` | NO | `'Company Manager'` | e.g., `Admin`, `Reviewer`, `Contributor`, `Company Manager` |
| `Company` | `VARCHAR(150)` | YES | `'Enterprise Corporate'` | Organization name |
| `AuthProvider` | `VARCHAR(50)` | NO | `'local'` | `'local'` or `'google'` |
| `AvatarUrl` | `VARCHAR(500)` | YES | `NULL` | Profile picture URL |
| `CreatedDate` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | UTC timestamp |

### 3.2 `rfps`
Master Request for Proposal records tracking client metadata, deadlines, and lifecycle status.

| Column | Type | Nullable | Default | Constraints / Indexes |
|---|---|---|---|---|
| `RfpId` | `INT` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `Title` | `VARCHAR(255)` | NO | — | `INDEX (ix_rfps_title)` |
| `CustomerName` | `VARCHAR(255)` | NO | — | `INDEX (ix_rfps_customername)` |
| `Description` | `TEXT` | YES | `NULL` | Executive scope |
| `DueDate` | `DATETIME` | YES | `NULL` | Composite `INDEX (Status, DueDate)` |
| `Status` | `VARCHAR(50)` | NO | `'Draft'` | `Draft`, `In Progress`, `In Review`, `Completed`, `Archived` |
| `CreatedBy` | `INT` | YES | `NULL` | `FK -> application_users(UserId)` |
| `CreatedDate` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | Creation timestamp |
| `UpdatedDate` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | Auto-updated |

### 3.3 `rfp_questions`
Extracted or manually authored RFP questionnaire items with auto-classification and SME assignment.

| Column | Type | Nullable | Default | Constraints / Indexes |
|---|---|---|---|---|
| `QuestionId` | `INT` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `RfpId` | `INT` | NO | — | `FK -> rfps(RfpId) ON DELETE CASCADE`, `INDEX (ix_rfp_questions_rfpid)` |
| `QuestionText` | `TEXT` | NO | — | Requirement / prompt text |
| `Category` | `VARCHAR(100)` | YES | `NULL` | `INDEX (ix_rfp_questions_category)` |
| `Sequence` | `INT` | NO | `1` | Composite `INDEX (RfpId, Sequence)` |
| `Status` | `VARCHAR(50)` | NO | `'Pending'` | `Pending`, `In Progress`, `Answered`, `Reviewed` |
| `AssignedTo` | `INT` | YES | `NULL` | `FK -> application_users(UserId)`, `INDEX (ix_rfp_questions_assignedto)` |
| `CreatedDate` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | Creation timestamp |

### 3.4 `rfp_responses`
Active proposal responses with state-machine status, evidence grounding metadata, and AI quality scores.

| Column | Type | Nullable | Default | Constraints / Indexes |
|---|---|---|---|---|
| `ResponseId` | `INT` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `QuestionId` | `INT` | NO | — | `FK -> rfp_questions(QuestionId) ON DELETE CASCADE`, Composite `INDEX (QuestionId, Status)` |
| `ResponseText` | `TEXT` | NO | — | Current response body |
| `IsAIGenerated` | `TINYINT(1)` | NO | `0` | `1` for Gemini RAG drafts |
| `Status` | `VARCHAR(50)` | NO | `'Draft'` | `Draft`, `In Review`, `Approved`, `Rejected` |
| `UpdatedBy` | `INT` | YES | `NULL` | `FK -> application_users(UserId)` |
| `UpdatedDate` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | Auto-updated |
| `ApprovedBy` | `INT` | YES | `NULL` | `FK -> application_users(UserId)` |
| `ApprovedDate` | `DATETIME` | YES | `NULL` | Approval timestamp |
| `EvidenceStatus` | `VARCHAR(50)` | NO | `'Requires Human Review'` | `Fully Supported`, `Partially Supported`, `Unsupported`, `Requires Human Review` |
| `ConfidenceScore` | `FLOAT` | YES | `0.75` | Grounding confidence `0.0–1.0` |
| `SourceCitations` | `JSON` | YES | `NULL` | List of cited document excerpts |
| `WhyThisAnswer` | `TEXT` | YES | `NULL` | Evidence synthesis rationale |
| `UnsupportedClaims` | `JSON` | YES | `NULL` | Uncorroborated requirement clauses |
| `MissingInformation` | `JSON` | YES | `NULL` | Gaps requiring SME input |
| `QualityScore` | `FLOAT` | YES | `NULL` | AI quality audit score (`0–100`) |
| `QualityAudit` | `JSON` | YES | `NULL` | Dimension breakdown & rewrite suggestions |

### 3.5 `response_versions`
Immutable audit log storing every historical revision of an `rfp_responses` record.

| Column | Type | Nullable | Default | Constraints / Indexes |
|---|---|---|---|---|
| `VersionId` | `INT` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `ResponseId` | `INT` | NO | — | `FK -> rfp_responses(ResponseId) ON DELETE CASCADE` |
| `ResponseText` | `TEXT` | NO | — | Snapshot of response text |
| `VersionNumber` | `INT` | NO | `1` | `UNIQUE INDEX (ResponseId, VersionNumber)` |
| `UpdatedBy` | `INT` | YES | `NULL` | `FK -> application_users(UserId)` |
| `UpdatedDate` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | Revision timestamp |
| `ChangeDescription` | `VARCHAR(255)` | YES | `NULL` | Optional audit note |

### 3.6 `response_library`
Curated historical Q&A knowledge base; populated manually or via the Promotion Gate (only `Approved` responses).

| Column | Type | Nullable | Default | Constraints / Indexes |
|---|---|---|---|---|
| `LibraryId` | `INT` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `Question` | `TEXT` | NO | — | Standard question |
| `Answer` | `TEXT` | NO | — | Approved canonical answer |
| `Category` | `VARCHAR(100)` | YES | `NULL` | `INDEX (ix_response_library_category)` |
| `Technology` | `VARCHAR(100)` | YES | `NULL` | Composite `INDEX (Category, Technology)` |
| `SourceRfpId` | `INT` | YES | `NULL` | `FK -> rfps(RfpId) ON DELETE SET NULL` |
| `CreatedDate` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | Creation timestamp |

### 3.7 `compliance_assessments`
Automated and reviewer-verified compliance matrix rows per RFP requirement.

| Column | Type | Nullable | Default | Constraints / Indexes |
|---|---|---|---|---|
| `AssessmentId` | `INT` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `RfpId` | `INT` | NO | — | `FK -> rfps(RfpId) ON DELETE CASCADE`, `INDEX (ix_compliance_rfpid)` |
| `QuestionId` | `INT` | YES | `NULL` | `FK -> rfp_questions(QuestionId) ON DELETE CASCADE` |
| `RequirementId` | `VARCHAR(50)` | NO | `'REQ-001'` | e.g., `REQ-001` |
| `RequirementDescription` | `TEXT` | NO | — | Requirement text |
| `Category` | `VARCHAR(100)` | YES | `NULL` | `INDEX (ix_compliance_category)` |
| `ComplianceStatus` | `VARCHAR(50)` | NO | `'Needs Review'` | `Compliant`, `Partially Compliant`, `Non-Compliant`, `Needs Review` |
| `EvidenceSource` | `VARCHAR(255)` | YES | `NULL` | Supporting document reference |
| `Confidence` | `FLOAT` | NO | `0.85` | Evaluation score |
| `AssignedTeamMember` | `VARCHAR(100)` | YES | `NULL` | Assignee name |
| `Reviewer` | `VARCHAR(100)` | YES | `NULL` | Reviewer name |
| `Notes` | `TEXT` | YES | `NULL` | Audit notes |
| `CreatedDate` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | Creation timestamp |
| `UpdatedDate` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | Auto-updated |

### 3.8 `risk_assessments`
AI Risk Radar findings identifying legal, SLA, financial, security, and feasibility liabilities.

| Column | Type | Nullable | Default | Constraints / Indexes |
|---|---|---|---|---|
| `RiskId` | `INT` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `RfpId` | `INT` | NO | — | `FK -> rfps(RfpId) ON DELETE CASCADE`, `INDEX (ix_risk_rfpid)` |
| `RiskDescription` | `TEXT` | NO | — | Concise liability summary |
| `Severity` | `VARCHAR(20)` | NO | `'Medium'` | `High`, `Medium`, `Low` |
| `Category` | `VARCHAR(100)` | NO | — | Risk category |
| `SupportingRfpText` | `TEXT` | YES | `NULL` | Triggering RFP clause |
| `SourceLocation` | `VARCHAR(100)` | YES | `NULL` | Section / page reference |
| `Explanation` | `TEXT` | NO | — | Impact rationale |
| `RecommendedAction` | `TEXT` | NO | — | Mitigation / redline advice |
| `Status` | `VARCHAR(50)` | NO | `'Active'` | `Active`, `Mitigated`, `Accepted` |
| `CreatedDate` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | Creation timestamp |

### 3.9 `document_knowledge`
RAG 2.0 corporate knowledge repository metadata for uploaded PDF, DOCX, XLSX, and TXT files.

| Column | Type | Nullable | Default | Constraints / Indexes |
|---|---|---|---|---|
| `DocumentId` | `INT` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `RfpId` | `INT` | YES | `NULL` | `FK -> rfps(RfpId) ON DELETE CASCADE` (`NULL` = global) |
| `FileName` | `VARCHAR(255)` | NO | — | Original filename |
| `FileType` | `VARCHAR(20)` | NO | — | `pdf`, `docx`, `xlsx`, `txt` |
| `Department` | `VARCHAR(100)` | YES | `'Engineering'` | Owning department |
| `Status` | `VARCHAR(50)` | NO | `'Uploaded'` | `Uploaded`, `Processing`, `Indexed`, `Failed` |
| `TotalChunks` | `INT` | NO | `0` | Number of indexed chunks |
| `FileSizeBytes` | `BIGINT` | NO | `0` | File size in bytes |
| `StoragePath` | `VARCHAR(500)` | YES | `NULL` | Optional object storage URI |
| `UploadedBy` | `INT` | YES | `NULL` | `FK -> application_users(UserId)` |
| `UploadedDate` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | Upload timestamp |
| `ExpiresDate` | `DATETIME` | YES | `NULL` | Optional validity expiration |

### 3.10 `document_chunks`
Semantic text chunks and serialized embedding vectors linked to `document_knowledge`.

| Column | Type | Nullable | Default | Constraints / Indexes |
|---|---|---|---|---|
| `ChunkId` | `INT` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `DocumentId` | `INT` | NO | — | `FK -> document_knowledge(DocumentId) ON DELETE CASCADE`, `INDEX (ix_doc_chunks_docid)` |
| `ChunkIndex` | `INT` | NO | `0` | Sequential chunk index |
| `Content` | `LONGTEXT` | NO | — | Extracted chunk text |
| `PageNumber` | `INT` | YES | `NULL` | Source page number |
| `SectionHeading` | `VARCHAR(255)` | YES | `NULL` | Heading or sheet name |
| `EmbeddingJson` | `LONGTEXT` | YES | `NULL` | JSON-serialized float vector |
| `TokenCount` | `INT` | YES | `NULL` | Approximate word/token count |
| `CreatedDate` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | Creation timestamp |

### 3.11 `ai_workflow_runs`
Execution state and step telemetry for the 11-step Autonomous Proposal Workflow Engine.

| Column | Type | Nullable | Default | Constraints / Indexes |
|---|---|---|---|---|
| `RunId` | `INT` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `RfpId` | `INT` | NO | — | `FK -> rfps(RfpId) ON DELETE CASCADE`, `INDEX (ix_workflow_rfpid)` |
| `CurrentStep` | `INT` | NO | `1` | Step `1..11` |
| `StepName` | `VARCHAR(100)` | NO | `'Upload RFP'` | Human-readable stage name |
| `Status` | `VARCHAR(50)` | NO | `'Running'` | `Running`, `Completed`, `Failed`, `Waiting_Approval` |
| `StepsData` | `JSON` | YES | `NULL` | Step-by-step execution payload |
| `ErrorMessage` | `TEXT` | YES | `NULL` | Failure diagnostics |
| `StartedDate` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | Start timestamp |
| `CompletedDate` | `DATETIME` | YES | `NULL` | Completion timestamp |

### 3.12 `audit_logs`
Enterprise governance audit trail recording system and user actions.

| Column | Type | Nullable | Default | Constraints / Indexes |
|---|---|---|---|---|
| `LogId` | `INT` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `UserId` | `INT` | YES | `NULL` | `FK -> application_users(UserId) ON DELETE SET NULL` |
| `Action` | `VARCHAR(100)` | NO | — | `INDEX (ix_audit_action)` |
| `Resource` | `VARCHAR(100)` | NO | — | Target entity type |
| `ResourceId` | `VARCHAR(50)` | YES | `NULL` | Target entity identifier |
| `Details` | `JSON` | YES | `NULL` | Structured event metadata |
| `IpAddress` | `VARCHAR(45)` | YES | `NULL` | IPv4 / IPv6 address |
| `Timestamp` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | Event UTC timestamp |

### 3.13 `notifications`
User-targeted alerts for approvals, risk triggers, and workflow milestones.

| Column | Type | Nullable | Default | Constraints / Indexes |
|---|---|---|---|---|
| `NotificationId` | `INT` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `UserId` | `INT` | NO | — | `FK -> application_users(UserId) ON DELETE CASCADE`, `INDEX (ix_notifications_userid)` |
| `Title` | `VARCHAR(255)` | NO | — | Notification headline |
| `Message` | `TEXT` | NO | — | Notification details |
| `Type` | `VARCHAR(50)` | NO | `'info'` | `info`, `warning`, `danger`, `success` |
| `IsRead` | `TINYINT(1)` | NO | `0` | Read state flag |
| `Link` | `VARCHAR(255)` | YES | `NULL` | Frontend deep-link route |
| `CreatedDate` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | Creation timestamp |
