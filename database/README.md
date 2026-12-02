# Database Scripts (`database/`)

This directory contains modular, functionality-based MySQL 8.0+ SQL scripts synchronized with `backend/app/models/entities.py`.

## Modular SQL Files by Functionality

| Order | File | Functionality | Tables Covered |
|---|---|---|---|
| 0 | [`00_database_init.sql`](00_database_init.sql) | Database initialization & charset (`utf8mb4`) | `rfp_assistant` schema |
| 1 | [`01_users_and_auth.sql`](01_users_and_auth.sql) | User identity, RBAC roles, local & Google OAuth | `application_users` |
| 2 | [`02_rfp_and_questions.sql`](02_rfp_and_questions.sql) | Master RFP intake & questionnaire items | `rfps`, `rfp_questions` |
| 3 | [`03_responses_and_versioning.sql`](03_responses_and_versioning.sql) | Answers, state machine, AI evidence & audit versions | `rfp_responses`, `response_versions` |
| 4 | [`04_response_library.sql`](04_response_library.sql) | Verified historical Q&A knowledge base | `response_library` |
| 5 | [`05_rag_knowledge_documents.sql`](05_rag_knowledge_documents.sql) | RAG 2.0 corporate documents & vector chunks | `document_knowledge`, `document_chunks` |
| 6 | [`06_compliance_and_risk.sql`](06_compliance_and_risk.sql) | Compliance Matrix & AI Risk Radar | `compliance_assessments`, `risk_assessments` |
| 7 | [`07_workflow_automation.sql`](07_workflow_automation.sql) | Autonomous 11-step workflow execution state | `ai_workflow_runs` |
| 8 | [`08_audit_and_notifications.sql`](08_audit_and_notifications.sql) | Governance audit trail & user notifications | `audit_logs`, `notifications` |
| 9 | [`09_seed_users_and_library.sql`](09_seed_users_and_library.sql) | Baseline user & library seed data | `application_users`, `response_library` |
| 10 | [`10_seed_enterprise_knowledge.sql`](10_seed_enterprise_knowledge.sql) | Enterprise docs, compliance & audit log seed data | `document_knowledge`, `compliance_assessments`, `audit_logs` |
| 11 | [`11_verify_database.sql`](11_verify_database.sql) | Schema & data verification queries | All 13 tables |
| 12 | [`12_drop_all_tables.sql`](12_drop_all_tables.sql) | Safe teardown script (reverse FK order) | All 13 tables |
| All | [`run_all.sql`](run_all.sql) | Master runner executing scripts `00`–`11` in order | Full setup |

## Quick Execution (MySQL 8.0+)

Run all modular scripts in dependency order from the repository root:

```bash
mysql -u root -p < database/run_all.sql
```

Or run individual functional modules as needed (e.g., `mysql -u root -p < database/06_compliance_and_risk.sql`).
