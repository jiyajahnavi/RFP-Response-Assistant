# RFP Response Assistant

An AI-powered enterprise platform designed to streamline the end-to-end lifecycle of Requests for Proposals (RFPs). It provides automated question extraction from PDF/DOCX/XLSX RFP documents, evidence-grounded drafting using **ChromaDB** (`all-MiniLM-L6-v2` local embeddings) and **Gemini 2.5 Flash**, a strict company-only Knowledge Base isolated from client RFP files, per-question editing and approval workflows, compliance matrices, risk detection, audit trails, Google OAuth 2.0 authentication, and client-ready Word/Excel/PDF exports.

---

## 1. System Architecture & Capabilities

- **Frontend (`frontend/`)**: Angular 18+ standalone-component Single Page Application featuring a top-bar Question Workbench, inline AI drafting & approval controls, View RFP PDF/text viewer, RFP Settings & deletion modal, Company Knowledge Base & ChromaDB search explorer, Compliance Matrix, Risk Radar, Analytics, Audit Feed, Settings & Integrations, and Login with Google OAuth.
- **Backend (`backend/`)**: FastAPI layered architecture (`Endpoints → Services → Repositories → SQLAlchemy Models`) with centralized Dependency Injection (`app/core/dependencies.py`), MySQL persistence, local persistent ChromaDB (`app/services/vector_store.py`), and Google GenAI synthesis (`app/services/gemini_service.py` + `app/services/ai_service.py`).
- **Database & Migrations (`database/`, `backend/alembic/`)**: Modular MySQL DDL & seed scripts (`00`–`14`) plus Alembic versioned migrations separating company knowledge (`document_knowledge` + `document_chunks`) from client RFP source files (`rfp_source_documents`).
- **Authentication**: Local Bcrypt/JWT sign-in + dual-path Google OAuth 2.0 (client-side Google Identity Services + server-side OAuth 2.0 Authorization Code flow).

---

## 2. Updated Project Folder Structure

```text
RFP Response Assistant/
├── .env
├── .env.example
├── .gitignore
├── README.md
├── backend/
│   ├── alembic.ini
│   ├── pytest.ini
│   ├── requirements.txt
│   ├── alembic/
│   │   ├── README
│   │   ├── env.py
│   │   ├── script.py.mako
│   │   └── versions/
│   │       ├── 5708561fe160_create_initial_rfp_tables.py
│   │       ├── ad3fe4fcfff7_add_assigned_to_to_rfp_questions.py
│   │       ├── b8e4c1a9d3f2_add_chromadb_rag_metadata.py
│   │       └── c4d9f2b1e8a0_add_rfp_source_documents_table.py
│   ├── app/
│   │   ├── main.py
│   │   ├── api/v1/
│   │   │   ├── router.py
│   │   │   └── endpoints/
│   │   │       ├── auth.py
│   │   │       ├── enterprise.py
│   │   │       ├── export_analytics.py
│   │   │       ├── health.py
│   │   │       ├── library.py
│   │   │       ├── questions.py
│   │   │       ├── responses.py
│   │   │       └── rfps.py
│   │   ├── core/
│   │   │   ├── config.py
│   │   │   ├── database.py
│   │   │   ├── dependencies.py
│   │   │   ├── exceptions.py
│   │   │   ├── logging.py
│   │   │   └── security.py
│   │   ├── models/
│   │   │   ├── __init__.py
│   │   │   └── entities.py
│   │   ├── repositories/
│   │   │   ├── __init__.py
│   │   │   ├── rfp_repository.py
│   │   │   └── workflow_repository.py
│   │   ├── schemas/
│   │   │   ├── __init__.py
│   │   │   └── rfp.py
│   │   ├── services/
│   │   │   ├── __init__.py
│   │   │   ├── ai_service.py
│   │   │   ├── auth_service.py
│   │   │   ├── enterprise_service.py
│   │   │   ├── gemini_service.py
│   │   │   ├── rfp_service.py
│   │   │   ├── vector_store.py
│   │   │   └── workflow_service.py
│   │   └── utils/
│   │       ├── classifier.py
│   │       └── document_parser.py
│   ├── chroma_db/                # Runtime local persistent ChromaDB SQLite & vector indices
│   ├── uploads/knowledge/        # Runtime uploaded company knowledge & rfp_sources/ files
│   └── tests/
│       ├── conftest.py
│       ├── test_chromadb_rag.py
│       ├── test_dependency_injection.py
│       ├── test_health.py
│       ├── test_models.py
│       ├── test_phase2.py
│       ├── test_phases_3_4_5.py
│       └── test_rfps.py
├── database/
│   ├── README.md
│   ├── run_all.sql
│   ├── 00_database_init.sql
│   ├── 01_users_and_auth.sql
│   ├── 02_rfp_and_questions.sql
│   ├── 03_responses_and_versioning.sql
│   ├── 04_response_library.sql
│   ├── 05_rag_knowledge_documents.sql
│   ├── 06_compliance_and_risk.sql
│   ├── 07_workflow_automation.sql
│   ├── 08_audit_and_notifications.sql
│   ├── 09_seed_users_and_library.sql
│   ├── 10_seed_enterprise_knowledge.sql
│   ├── 11_verify_database.sql
│   ├── 12_drop_all_tables.sql
│   ├── 13_upgrade_chromadb_rag.sql
│   └── 14_separate_rfp_source_documents.sql
├── documentation/
│   ├── RFP_Response_Assistant_BRD 1.pdf
│   ├── database_schema_design.md
│   ├── design.pdf
│   └── documentation.pdf
└── frontend/
    ├── README.md
    ├── angular.json
    ├── package.json
    ├── package-lock.json
    ├── tsconfig.json
    ├── tsconfig.app.json
    ├── tsconfig.spec.json
    ├── public/
    └── src/
        ├── index.html
        ├── main.ts
        ├── styles.css
        └── app/
            ├── app.component.ts
            ├── app.component.html
            ├── app.component.css
            ├── app.config.ts
            ├── app.routes.ts
            ├── guards/
            │   └── auth.guard.ts
            ├── models/
            │   └── rfp.model.ts
            ├── services/
            │   ├── api.service.ts
            │   └── auth.service.ts
            └── components/
                ├── activity-audit/activity-audit.component.ts
                ├── ai-response-studio/ai-response-studio.component.ts
                ├── analytics-performance/analytics-performance.component.ts
                ├── compliance-matrix/compliance-matrix.component.ts
                ├── knowledge-base/knowledge-base.component.ts
                ├── library-search/library-search.component.ts
                ├── login/login.component.ts
                ├── proposal-projects/proposal-projects.component.ts
                ├── rfp-dashboard/rfp-dashboard.component.ts
                ├── rfp-detail/rfp-detail.component.ts
                ├── rfp-inbox/rfp-inbox.component.ts
                ├── rfp-pipeline/rfp-pipeline.component.ts
                ├── settings-integrations/settings-integrations.component.ts
                ├── team-approvals/team-approvals.component.ts
                └── workflow-automation/workflow-automation.component.ts
```

---

## 3. What Every File Does

### Root Files
| File | Responsibility |
|---|---|
| `.env` | Runtime environment secrets and configuration (MySQL connection URL, `GEMINI_API_KEY`, `GEMINI_MODEL`, ChromaDB path/embedding settings, `JWT_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`). |
| `.env.example` | Sanitized template showing all required environment variables for local or team setup. |
| `.gitignore` | Excludes `venv/`, `node_modules/`, `.env`, local SQLite `.db` files, `chroma_db/`, `uploads/`, caches, and build artifacts from Git. |
| `README.md` | Master developer documentation covering architecture, folder map, file responsibilities, setup, and API reference. |

### Backend Core, Models, Schemas & Repositories (`backend/`)
| File | Responsibility |
|---|---|
| `backend/requirements.txt` | Python dependency manifest (`fastapi`, `uvicorn`, `sqlalchemy`, `pymysql`, `alembic`, `chromadb`, `sentence-transformers`, `google-genai`, `google-auth`, `pypdf`, `python-docx`, `openpyxl`, `reportlab`, `pytest`, etc.). |
| `backend/alembic.ini` | Alembic migration runner configuration pointing to `backend/alembic`. |
| `backend/pytest.ini` | Pytest configuration (`testpaths = tests`, strict asyncio settings). |
| `backend/alembic/env.py` | Configures Alembic offline/online migration runs using SQLAlchemy `Base.metadata` and `DATABASE_URL`. |
| `backend/alembic/script.py.mako` | Mako template used when generating new Alembic revision scripts. |
| `backend/alembic/versions/5708561fe160_create_initial_rfp_tables.py` | Initial Alembic migration creating core user, RFP, question, response, version, and library tables. |
| `backend/alembic/versions/ad3fe4fcfff7_add_assigned_to_to_rfp_questions.py` | Migration adding SME `AssignedTo` user foreign key on `rfp_questions`. |
| `backend/alembic/versions/b8e4c1a9d3f2_add_chromadb_rag_metadata.py` | Migration adding `TenantId`, `ContentHash`, `ChromaCollection`, `LastIndexedDate` on `document_knowledge`, vector metadata on `document_chunks`, `ChangeDescription` on `response_versions`, and `EstimatedValue` on `rfps`. |
| `backend/alembic/versions/c4d9f2b1e8a0_add_rfp_source_documents_table.py` | Migration adding `rfp_source_documents` to separate client RFP files from company knowledge documents. |
| `backend/app/main.py` | FastAPI app entrypoint: CORS middleware, DB lifespan ping, `AppException`/`OperationalError` handlers, Google OAuth `/api/auth/google/callback` route, Swagger/ReDoc redirects, and `/api/v1` router mount. |
| `backend/app/core/config.py` | Pydantic `BaseSettings` loader (`Settings`, cached `get_settings()`) reading `.env` for DB, Gemini, ChromaDB RAG, CORS, and Google OAuth. |
| `backend/app/core/database.py` | SQLAlchemy `engine`, `SessionLocal`, declarative `Base`, and `get_db()` generator dependency. |
| `backend/app/core/dependencies.py` | FastAPI Dependency Injection (`Annotated[..., Depends(...)]`) wiring DB sessions, settings, Gemini client, `ChromaVectorStore`, repositories, and all services. |
| `backend/app/core/exceptions.py` | Custom domain exception hierarchy (`AppException`, `EntityNotFoundException`, `DatabaseConnectionException`, `DomainValidationException`, `AuthenticationException`). |
| `backend/app/core/logging.py` | Centralized formatted stdout logger (`setup_logging()` under `rfp_assistant`). |
| `backend/app/core/security.py` | Auth Pydantic models (`UserRegisterRequest`, `UserLoginRequest`, `GoogleOAuthRequest`, `AuthTokenResponse`, etc.), Bcrypt password hashing/verification, and JWT creation/decoding. |
| `backend/app/models/entities.py` | SQLAlchemy ORM models: `ApplicationUser`, `RFP`, `RFPQuestion`, `RFPResponse`, `ResponseVersion`, `ResponseLibrary`, `ComplianceAssessment`, `RiskAssessment`, `DocumentKnowledge`, `DocumentChunk`, `RFPSourceDocument`, `AIWorkflowRun`, `AuditLog`, and `Notification`. |
| `backend/app/schemas/rfp.py` | Pydantic request/response DTOs for RFPs (including `EstimatedValue` & `RFPSourceDocumentResponse`), questions, AI drafts, citations, quality audits, compliance matrix, risk radar, knowledge documents, semantic search, exports, and audit logs. |
| `backend/app/repositories/rfp_repository.py` | Data-access repository for `RFP`, `RFPQuestion`, `RFPResponse`, and `ApplicationUser` queries (eager-loading questions/responses). |
| `backend/app/repositories/workflow_repository.py` | `ResponseRepository`, `EnterpriseRepository`, and `UserRepository` encapsulating versions, library entries, compliance/risk items, company-only `DocumentKnowledge` filtering, chunks, workflow runs, audit logs, and user lookups. |

### Backend API Endpoints, Services, Utilities & Tests (`backend/`)
| File | Responsibility |
|---|---|
| `backend/app/api/v1/router.py` | Aggregates all API v1 sub-routers (`health`, `auth`, `rfps`, `questions`, `responses`, `library`, `export_analytics`, `enterprise`). |
| `backend/app/api/v1/endpoints/health.py` | `GET /api/v1/health` validating database connectivity and API readiness. |
| `backend/app/api/v1/endpoints/auth.py` | Auth endpoints: `/config`, `/register`, `/login`, `/google` (GSI token verification), `/google/authorize`, `/google/callback` (OAuth2 code flow), `/profile`, and `/me`. |
| `backend/app/api/v1/endpoints/rfps.py` | RFP CRUD (`EstimatedValue`, edit settings, cascade delete with audit logs), question creation/listing, `/ingest` questionnaire parsing, and RFP source file endpoints (`/{rfp_id}/documents`, `/documents/{source_doc_id}/file`, `/preview`). |
| `backend/app/api/v1/endpoints/questions.py` | Question retrieval, update, deletion, and SME user assignment endpoints. |
| `backend/app/api/v1/endpoints/responses.py` | Grounded AI draft generation (`generate-draft`), quality audit, evidence breakdown, manual response creation/editing, workflow status transitions (`Draft → In Review → Approved → Rejected`), version history, library promotion, and audit logging. |
| `backend/app/api/v1/endpoints/library.py` | Response Library CRUD synced to ChromaDB plus `/search` semantic search endpoint. |
| `backend/app/api/v1/endpoints/export_analytics.py` | Portfolio/RFP analytics (`GET /analytics`) and formatted Word (`.docx`), Excel (`.xlsx`), and PDF (`.pdf`) proposal exports with audit logging. |
| `backend/app/api/v1/endpoints/enterprise.py` | Company-only Knowledge Base endpoints (`/documents`, `/documents/upload`, `/documents/search`, `/documents/sync`, `/documents/rag-status`, `/{id}/reindex`, `/{id}/file`, `/{id}/preview`, `DELETE /documents/{id}`), compliance matrix, risk radar, copilot chat, autonomous 11-step workflow, and human-readable audit logs. |
| `backend/app/services/vector_store.py` | Local `all-MiniLM-L6-v2` (`LocalEmbeddingService`) + persistent `ChromaVectorStore` managing `rfp_document_chunks` and `rfp_response_library` collections with metadata filters (`tenant_id`, `rfp_id`, `document_id`, `department`) and deletion/stats helpers. |
| `backend/app/services/gemini_service.py` | `AIProviderProtocol` and cached `get_gemini_client()` factory for Google GenAI SDK (`gemini-2.5-flash`). |
| `backend/app/services/ai_service.py` | Unified ChromaDB RAG retrieval (`search_all_knowledge`, `search_documents_semantic`, retrieval query normalization), vendor-voice grounded answer synthesis (`generate_grounded_response`) with insufficient-evidence gating, quality auditor, risk radar analyzer, and copilot chat. |
| `backend/app/services/enterprise_service.py` | `DocumentKnowledgeService` (PDF/DOCX/XLSX/TXT section-aware chunking, word-boundary overlap, SHA-256 duplicate prevention, ChromaDB upsert/re-index/delete/sync), `EnterpriseWorkflowEngine` (11-step autonomous pipeline), and `AuditNotificationService`. |
| `backend/app/services/rfp_service.py` | RFP & question business logic, question ingestion via `parse_document`, storing client RFP source files in `rfp_source_documents`, and cleanup of disk files & ChromaDB vectors on RFP deletion. |
| `backend/app/services/workflow_service.py` | `WorkflowService` (response state machine, immutable `ResponseVersion` history, Approved-only promotion gate) and `ExportAnalyticsService` (Word/Excel/PDF proposal package generation with RFP & client metadata + analytics). |
| `backend/app/services/auth_service.py` | Local login/registration, GSI token verification (`id_token.verify_oauth2_token`), full Google OAuth 2.0 code exchange & callback redirect handling, user provisioning, and profile updates. |
| `backend/app/utils/classifier.py` | Keyword-based question category classifier (`Security & Compliance`, `Technical Architecture & Infrastructure`, `Pricing & Commercials`, `Support & SLA`, `Company & Experience`). |
| `backend/app/utils/document_parser.py` | Parses PDF (with pypdf + Gemini distillation/OCR fallback), DOCX, and XLSX questionnaires while filtering section headings/intro prose and stripping bullet/clarification header prefixes. |
| `backend/tests/conftest.py` | Isolated SQLite test DB and temporary ChromaDB directory fixtures per test session, plus FastAPI `TestClient`. |
| `backend/tests/test_chromadb_rag.py` | End-to-end tests for PDF/DOCX/XLSX ingestion, ChromaDB metadata, top-k semantic search & tenant/RFP isolation, grounded citations vs insufficient evidence, sync/reindex/delete, separated RFP source documents, `EstimatedValue`, and readable audit logs. |
| `backend/tests/test_dependency_injection.py` | Tests for FastAPI DI overrides, constructor injection, LRU-cached embeddings, and compliance idempotency. |
| `backend/tests/test_health.py` | Health endpoint validation tests. |
| `backend/tests/test_models.py` | ORM entity creation, relationships, and cascade constraint tests. |
| `backend/tests/test_phase2.py` | Question classifier, RFP CRUD, document ingestion API, heading filtering, bullet/clarification prefix stripping, and Google OAuth authorize/callback flow tests. |
| `backend/tests/test_phases_3_4_5.py` | AI draft invariants, state transitions, promotion gate, Word/Excel/PDF exports, and analytics tests. |
| `backend/tests/test_rfps.py` | Baseline RFP listing and 404 handling tests. |

### Database SQL Scripts & Documentation (`database/`, `documentation/`)
| File | Responsibility |
|---|---|
| `database/README.md` | Instructions for executing modular SQL setup scripts in MySQL Workbench or CLI. |
| `database/run_all.sql` | Master SQL runner executing `00` through `11` in dependency order. |
| `database/00_database_init.sql` | Creates the `rfp_assistant` MySQL schema with `utf8mb4` collation. |
| `database/01_users_and_auth.sql` | DDL for `application_users` (local + Google OAuth columns). |
| `database/02_rfp_and_questions.sql` | DDL for `rfps` and `rfp_questions`. |
| `database/03_responses_and_versioning.sql` | DDL for `rfp_responses` and `response_versions`. |
| `database/04_response_library.sql` | DDL for `response_library`. |
| `database/05_rag_knowledge_documents.sql` | DDL for `document_knowledge` and `document_chunks` (ChromaDB vector tracking). |
| `database/06_compliance_and_risk.sql` | DDL for `compliance_assessments` and `risk_assessments`. |
| `database/07_workflow_automation.sql` | DDL for `ai_workflow_runs`. |
| `database/08_audit_and_notifications.sql` | DDL for `audit_logs` and `notifications`. |
| `database/09_seed_users_and_library.sql` | Sample application users and verified Q&A seed rows. |
| `database/10_seed_enterprise_knowledge.sql` | Sample enterprise knowledge metadata and compliance seed records. |
| `database/11_verify_database.sql` | Table description and inspection verification queries. |
| `database/12_drop_all_tables.sql` | Clean teardown script dropping all tables in FK-safe order. |
| `database/13_upgrade_chromadb_rag.sql` | Idempotent upgrade script adding ChromaDB RAG columns/indexes and `rfps.EstimatedValue` to existing MySQL schemas. |
| `database/14_separate_rfp_source_documents.sql` | Creates `rfp_source_documents` and migrates any `"RFP Source Document"` rows out of `document_knowledge`. |
| `documentation/RFP_Response_Assistant_BRD 1.pdf` | Business Requirements Document. |
| `documentation/database_schema_design.md` | Entity-relationship and schema architecture documentation. |
| `documentation/design.pdf` | System UI/UX & architecture design specification. |
| `documentation/documentation.pdf` | Full multi-phase project technical specification. |

### Frontend Application (`frontend/`)
| File | Responsibility |
|---|---|
| `frontend/package.json` / `package-lock.json` | Angular 18+ dependencies, build/serve scripts, and locked dependency tree. |
| `frontend/angular.json` | Angular CLI workspace build, bundle budgets, and dev server configuration. |
| `frontend/tsconfig*.json` | TypeScript root, application, and test compiler configurations. |
| `frontend/src/index.html` | HTML shell loading Plus Jakarta Sans / JetBrains Mono fonts and Google Identity Services (`https://accounts.google.com/gsi/client`). |
| `frontend/src/main.ts` | Bootstraps the standalone Angular application (`AppComponent` + `appConfig`). |
| `frontend/src/styles.css` | Global Executive Blue & Slate CSS design tokens, cards, buttons, inputs, status badges, and animations. |
| `frontend/src/app/app.config.ts` | Application-level providers (`provideRouter`, `provideHttpClient`, zone change detection). |
| `frontend/src/app/app.routes.ts` | Route definitions (`/login`, `/`, `/analytics`, `/inbox`, `/proposals`, `/rfp/:id`, `/pipeline`, `/approvals`, `/studio`, `/knowledge`, `/compliance`, `/automation`, `/audit`, `/settings`) protected by `authGuard`. |
| `frontend/src/app/app.component.ts` / `.html` / `.css` | Persistent application shell: dark-navy collapsible sidebar navigation, top status/notification header, user profile menu, and router outlet. |
| `frontend/src/app/guards/auth.guard.ts` | Route guard redirecting unauthenticated users to `/login`. |
| `frontend/src/app/models/rfp.model.ts` | TypeScript interfaces for RFPs (`EstimatedValue`), questions, responses, versions, ChromaDB citations, compliance items, risks, company knowledge docs, `RfpSourceDocument`, workflow runs, and readable audit logs. |
| `frontend/src/app/services/auth.service.ts` | Auth HTTP client & Angular signals (`currentUser`, `token`) handling local login/register, GSI Google token auth, Google OAuth authorize/callback completion, profile updates, and logout. |
| `frontend/src/app/services/api.service.ts` | Centralized HTTP service for all backend endpoints (RFPs, source docs/previews, questions, AI drafts, company knowledge docs, ChromaDB search/sync, compliance, risk radar, exports, and audit logs). |
| `frontend/src/app/components/login/login.component.ts` | Sign-In / Sign-Up screen with Google Identity Services button, Google OAuth 2.0 redirect fallback (`#oauth_token` handler), and post-OAuth onboarding modal. |
| `frontend/src/app/components/rfp-dashboard/rfp-dashboard.component.ts` | Executive KPI cockpit, active RFP portfolio cards/filters, and New RFP creation modal (with optional `EstimatedValue`). |
| `frontend/src/app/components/rfp-detail/rfp-detail.component.ts` | Core RFP Workbench: top horizontal Questions strip, auto-generating middle editable AI response editor, per-question Save & Approve buttons, right-hand Evidence & Quality Audit inspector, Compliance Matrix tab, Risk Radar tab, AI Copilot tab, View RFP Document modal, Settings/Delete RFP modal, and approval-gated Word/PDF/Excel exports. |
| `frontend/src/app/components/knowledge-base/knowledge-base.component.ts` | Company-data-only Knowledge Base & ChromaDB RAG console: Q&A pairs manager, department-tagged company document uploader, live ChromaDB semantic chunk search, MySQL ↔ Chroma sync trigger, and re-index/delete controls. |
| `frontend/src/app/components/compliance-matrix/compliance-matrix.component.ts` | Standalone Enterprise Compliance Matrix table with KPI summaries, category/status filters, and contained column layout. |
| `frontend/src/app/components/proposal-projects/proposal-projects.component.ts` | Project directory view displaying deal values (`EstimatedValue`), progress bars, approval status, and quick workbench launch. |
| `frontend/src/app/components/rfp-inbox/rfp-inbox.component.ts` | Incoming RFP triage queue showing uploaded tender status, requirement counts, and extraction readiness. |
| `frontend/src/app/components/rfp-pipeline/rfp-pipeline.component.ts` | Kanban / stage-tracking view of active RFPs from Draft through Submission. |
| `frontend/src/app/components/team-approvals/team-approvals.component.ts` | Reviewer approval queue for pending/in-review question responses and SME assignments. |
| `frontend/src/app/components/ai-response-studio/ai-response-studio.component.ts` | Standalone AI drafting & quality evaluation studio across selected RFPs and questions. |
| `frontend/src/app/components/library-search/library-search.component.ts` | Legacy/direct semantic search explorer over historical approved Response Library entries. |
| `frontend/src/app/components/analytics-performance/analytics-performance.component.ts` | Executive analytics view tracking approval rates, response velocity, and portfolio breakdowns. |
| `frontend/src/app/components/workflow-automation/workflow-automation.component.ts` | Configuration view for AI orchestration thresholds, SLA alerts, and approval rules. |
| `frontend/src/app/components/activity-audit/activity-audit.component.ts` | Filterable human-readable activity & audit log viewer highlighting the exact action and RFP affected. |
| `frontend/src/app/components/settings-integrations/settings-integrations.component.ts` | Administration page for Company Profile branding, AI & ChromaDB RAG defaults, cloud storage integrations, and enterprise security toggles (persisted in `localStorage`). |

---

## 4. Getting Started & Execution Guide

### Prerequisites
- **MySQL 8+** running locally (`localhost:3306`, schema `rfp_assistant`)
- **Python 3.12+** with virtual environment at `backend/venv`
- **Node.js 20+** and Angular CLI (`frontend/node_modules`)

### 1. Database Setup (First Time / Upgrades)
Run the SQL setup scripts or apply upgrades against MySQL:
```zsh
mysql -u root -p < database/run_all.sql
# For existing databases, apply incremental upgrades:
mysql -u root -p rfp_assistant < database/13_upgrade_chromadb_rag.sql
mysql -u root -p rfp_assistant < database/14_separate_rfp_source_documents.sql
```

### 2. Backend Setup (`backend/venv`)
```zsh
cd backend
./venv/bin/pip install -r requirements.txt
./venv/bin/alembic upgrade head
./venv/bin/pytest -v
```

Start the FastAPI backend using the virtual environment:
```zsh
cd backend && ./venv/bin/uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```
- Swagger UI: [http://127.0.0.1:8000/api/v1/docs](http://127.0.0.1:8000/api/v1/docs)

### 3. Frontend Setup (`frontend/`)
```zsh
cd frontend
npm install
npm start
```
- Open [http://localhost:4200](http://localhost:4200)
- Production build check: `NG_CLI_ANALYTICS=false ./node_modules/.bin/ng build --configuration production`

---

## 5. Key API Endpoints

### Authentication & Google OAuth
- `GET /api/v1/auth/config` — Public Google Client ID & OAuth status.
- `POST /api/v1/auth/register` / `POST /api/v1/auth/login` — Local email/password auth returning JWT.
- `POST /api/v1/auth/google` — Verify Google Identity Services token & sign in.
- `GET /api/v1/auth/google/authorize` & `GET /api/auth/google/callback` — Server-side Google OAuth 2.0 Authorization Code flow.
- `GET /api/v1/auth/me` / `PUT /api/v1/auth/profile` — Fetch or update user profile.

### RFPs, Source Documents & Questions
- `GET /api/v1/rfps` / `POST /api/v1/rfps` / `PUT /api/v1/rfps/{rfp_id}` / `DELETE /api/v1/rfps/{rfp_id}` — RFP CRUD (supports optional `EstimatedValue` and cascade cleanup).
- `POST /api/v1/rfps/{rfp_id}/ingest` — Parse PDF/DOCX/XLSX RFP files into clean questions and save the source file in `rfp_source_documents`.
- `GET /api/v1/rfps/{rfp_id}/documents` — List uploaded source files for **View RFP**.
- `GET /api/v1/rfps/documents/{source_doc_id}/file` & `/preview` — Stream original RFP file or extracted text blocks.

### AI RAG Drafting, Approvals & Exports
- `POST /api/v1/questions/{id}/generate-draft` — Clean query semantic search over ChromaDB + Gemini 2.5 Flash grounded drafting + citations + insufficient-evidence gating.
- `GET /api/v1/questions/{id}/evidence` — Retrieved ChromaDB chunks, similarity scores, and gap analysis.
- `POST /api/v1/questions/{id}/response` / `PUT /api/v1/responses/{id}` — Save/edit answer text and append immutable `ResponseVersion` history.
- `PATCH /api/v1/responses/{id}/status` — Advance workflow (`Draft` → `In Review` → `Approved` → `Rejected`).
- `GET /api/v1/export/{rfp_id}/docx` | `/pdf` | `/xlsx` — Generate updated client-ready proposal packages (gated until all questions are approved in the workbench).

### Company Knowledge Base (Company Data Only) & Enterprise Insights
- `GET /api/v1/documents` / `POST /api/v1/documents/upload` — Manage company knowledge documents (rejects client `"RFP Source Document"` uploads).
- `POST /api/v1/documents/search` / `POST /api/v1/documents/{id}/reindex` / `DELETE /api/v1/documents/{id}` / `POST /api/v1/documents/sync` / `GET /api/v1/documents/rag-status` — Semantic chunk search, vector lifecycle, and MySQL ↔ ChromaDB sync health.
- `GET /api/v1/rfps/{rfp_id}/compliance-matrix` / `GET /api/v1/rfps/{rfp_id}/risk-radar` — Automated compliance matrix & risk radar endpoints.
- `GET /api/v1/audit-logs` / `GET /api/v1/analytics` — Human-readable audit summaries with RFP context and real-time portfolio analytics.
