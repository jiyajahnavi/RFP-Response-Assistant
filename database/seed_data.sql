-- =============================================================================
-- RFP Response Assistant - Seed Data Script (Idempotent)
-- Run after database/complete_schema.sql
-- =============================================================================

USE `rfp_assistant`;

INSERT IGNORE INTO `application_users` (`UserId`, `DisplayName`, `Email`, `Role`, `Company`, `AuthProvider`) VALUES
(1, 'Lead RFP Architect', 'architect@enterprise.com', 'Admin', 'Enterprise Corporate', 'local'),
(2, 'Security SME Reviewer', 'security.sme@enterprise.com', 'Reviewer', 'Enterprise Corporate', 'local'),
(3, 'Cloud Solutions Contributor', 'cloud.contributor@enterprise.com', 'Contributor', 'Enterprise Corporate', 'local');

INSERT IGNORE INTO `response_library` (`LibraryId`, `Question`, `Answer`, `Category`, `Technology`, `SourceRfpId`) VALUES
(1, 'How do you handle SOC 2 compliance and data encryption at rest and in transit?', 'We maintain certified SOC 2 Type II compliance audited annually by independent third parties. All sensitive data is encrypted at rest using AES-256 and in transit using TLS 1.3 cryptographic protocols with automated key rotation via Cloud KMS / HSM.', 'Security & Compliance', 'Enterprise Cloud Security', NULL),
(2, 'What is your high availability architecture, SLA uptime guarantee, and Disaster Recovery RTO/RPO?', 'Our architecture guarantees a 99.99% service availability SLA backed by multi-region active-active clusters. Disaster recovery procedures ensure a Recovery Time Objective (RTO) of under 2 hours and a Recovery Point Objective (RPO) of under 15 minutes with automated geo-replication.', 'Support & SLA', 'Multi-Region High Availability', NULL),
(3, 'What cloud providers and container orchestration frameworks are supported?', 'Our platform supports multi-cloud deployment across Amazon Web Services (AWS), Microsoft Azure, and Google Cloud Platform (GCP). Workloads are containerized using Docker and orchestrated using managed Kubernetes (EKS, AKS, GKE) with automated autoscaling.', 'Technical Architecture & Infrastructure', 'Kubernetes Multi-Cloud', NULL);

INSERT IGNORE INTO `document_knowledge` (`DocumentId`, `FileName`, `FileType`, `Department`, `Status`, `TotalChunks`, `FileSizeBytes`) VALUES
(1, 'SOC2_Type_II_Compliance_Report_2026.pdf', 'pdf', 'Security & Legal', 'Indexed', 48, 14200000),
(2, 'Enterprise_Cloud_Architecture_Blueprint.docx', 'docx', 'Solutions Architecture', 'Indexed', 32, 8400000),
(3, 'Master_Services_Agreement_SLA_Template.pdf', 'pdf', 'Finance & Legal', 'Indexed', 24, 3100000);
