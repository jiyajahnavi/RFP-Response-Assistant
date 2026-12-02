# Database Scripts (`database/`)

This directory contains all SQL schema definitions, enterprise extension scripts, and seed data for the **RFP Response Assistant** relational database.

## Files

| File | Description |
|---|---|
| [`complete_schema.sql`](complete_schema.sql) | Unified, idempotent MySQL 8.0+ DDL creating all **13 tables** synchronized with `backend/app/models/entities.py`. |
| [`seed_data.sql`](seed_data.sql) | Baseline seed data for users, response library entries, and indexed knowledge documents. |
| [`database_schema.sql`](database_schema.sql) | Original Phase 1–4 6-table baseline DDL + initial seed records. |
| [`2.sql`](2.sql) | Enterprise 2.0 extension DDL adding `compliance_assessments`, `risk_assessments`, `document_knowledge`, `document_chunks`, `ai_workflow_runs`, `audit_logs`, and `notifications`. |

## Quick Execution (MySQL 8.0+)

```bash
mysql -u root -p < database/complete_schema.sql
mysql -u root -p < database/seed_data.sql
```

> **Note:** Local development and automated Pytest runs use SQLAlchemy ORM with SQLite (`backend/rfp_assistant.db` and in-memory `:memory:` in tests) and Alembic migrations in `backend/alembic/`.
