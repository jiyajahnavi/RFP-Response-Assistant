import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import {
  ResponseLibraryItem,
  DocumentKnowledgeItem,
  EvidenceSourceItem,
  RagStatusResponse,
} from '../../models/rfp.model';

@Component({
  selector: 'app-knowledge-base',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="kb-page animate-fade-in">
      <!-- Header -->
      <div class="kb-header">
        <div>
          <div class="header-pretitle">CENTRALIZED COMPANY KNOWLEDGE</div>
          <h1 class="header-title">Company Knowledge Base &amp; RAG Index</h1>
          <p class="header-desc">
            Store company data only — capabilities, security attestations, architecture blueprints, case studies, and previously won Q&amp;A responses powering Gemini RAG generation. Client RFP PDFs stay on their individual RFP projects.
          </p>
        </div>
        <div class="header-actions">
          <button class="btn-enterprise btn-enterprise-secondary" (click)="syncVectors()" [disabled]="isSyncing">
            {{ isSyncing ? 'Syncing...' : 'Sync ChromaDB' }}
          </button>
          <select [(ngModel)]="selectedUploadDepartment" class="upload-dept-select" title="Company Knowledge Department">
            <option value="Company Profile">Company Profile</option>
            <option value="Corporate Engineering">Corporate Engineering</option>
            <option value="Security & Compliance">Security &amp; Compliance</option>
            <option value="Architecture & SRE">Architecture &amp; SRE</option>
            <option value="Commercial & SLAs">Commercial &amp; SLAs</option>
          </select>
          <button class="btn-enterprise btn-enterprise-secondary" (click)="fileInput.click()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="17 8 12 3 7 8"></polyline>
              <line x1="12" y1="3" x2="12" y2="15"></line>
            </svg>
            Upload Company Doc
          </button>
          <input type="file" #fileInput (change)="onFileSelected($event)" style="display: none" accept=".pdf,.docx,.xlsx,.txt" />
          
          <button class="btn-enterprise btn-enterprise-primary" (click)="openAddEntryModal = true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            Add Q&amp;A Pair
          </button>
        </div>
      </div>

      <div class="company-scope-note">
        <strong>Company Data Only:</strong> Upload internal company profiles, policies, and capability documents here for RAG grounding. Incoming client RFP files are managed separately inside each RFP Workbench via <em>View RFP</em>.
      </div>

      <!-- Status Feedback Banner -->
      <div class="status-banner" *ngIf="statusMessage" [class.status-error]="statusIsError">
        <span>{{ statusMessage }}</span>
        <button class="banner-close" (click)="statusMessage = ''">×</button>
      </div>

      <!-- Knowledge Base Health Metrics Grid -->
      <div class="kb-health-grid">
        <div class="health-card">
          <span class="h-title">Total Indexed Documents</span>
          <span class="h-num color-blue">{{ documents.length }}</span>
          <span class="h-sub">{{ ragStatus?.mysql_total_chunks || 0 }} MySQL chunks</span>
        </div>
        <div class="health-card">
          <span class="h-title">ChromaDB Vector Chunks</span>
          <span class="h-num color-green">{{ ragStatus?.document_chunks_count ?? 0 }}</span>
          <span class="h-sub">Model: {{ ragStatus?.embedding_model || 'all-MiniLM-L6-v2' }}</span>
        </div>
        <div class="health-card">
          <span class="h-title">Indexed Q&A Pairs</span>
          <span class="h-num color-amber">{{ libraryItems.length }}</span>
          <span class="h-sub">{{ ragStatus?.library_entries_count ?? libraryItems.length }} in ChromaDB</span>
        </div>
        <div class="health-card">
          <span class="h-title">MySQL ↔ Chroma Sync</span>
          <span class="h-num color-emerald">{{ ragStatus?.in_sync === false ? 'Out of Sync' : 'Synchronized' }}</span>
          <span class="h-sub">Persistent local vector store</span>
        </div>
      </div>

      <!-- Tabs: Q&A Response Library vs Raw Documents -->
      <div class="kb-view-tabs">
        <button class="tab-btn" [class.active]="activeTab === 'qa'" (click)="activeTab = 'qa'">
          Q&A Response Pairs ({{ filteredItems.length }})
        </button>
        <button class="tab-btn" [class.active]="activeTab === 'docs'" (click)="activeTab = 'docs'">
          Indexed Source Documents ({{ documents.length }})
        </button>
      </div>

      <!-- Search & Category Filters -->
      <div class="kb-toolbar">
        <div class="search-box">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input
            type="text"
            [(ngModel)]="searchQuery"
            (keyup.enter)="activeTab === 'docs' ? searchChromaChunks() : onSearch()"
            (input)="activeTab === 'qa' ? onSearch() : null"
            [placeholder]="activeTab === 'docs' ? 'Semantic search ChromaDB chunks (press Enter)...' : 'Semantic search knowledge base (e.g. disaster recovery, SOC2, MFA)...'"
          />
        </div>

        <div class="doc-search-controls" *ngIf="activeTab === 'docs'">
          <label class="topk-label">
            Top-K:
            <select [(ngModel)]="docSearchTopK" class="topk-select">
              <option [ngValue]="3">3</option>
              <option [ngValue]="5">5</option>
              <option [ngValue]="10">10</option>
            </select>
          </label>
          <button class="btn-enterprise btn-enterprise-primary" (click)="searchChromaChunks()" [disabled]="isSearchingChunks || !searchQuery.trim()">
            {{ isSearchingChunks ? 'Searching...' : 'Search Chunks' }}
          </button>
          <button class="btn-enterprise btn-enterprise-secondary" *ngIf="docSearchResults.length > 0" (click)="docSearchResults = []">
            Clear
          </button>
        </div>

        <div class="categories-bar" *ngIf="activeTab === 'qa'">
          <button class="cat-pill" [class.active]="selectedCategory === 'ALL'" (click)="selectCategory('ALL')">All</button>
          <button class="cat-pill" [class.active]="selectedCategory === 'Security'" (click)="selectCategory('Security')">Security</button>
          <button class="cat-pill" [class.active]="selectedCategory === 'Cloud Architecture'" (click)="selectCategory('Cloud Architecture')">Cloud Architecture</button>
          <button class="cat-pill" [class.active]="selectedCategory === 'Compliance'" (click)="selectCategory('Compliance')">Compliance</button>
          <button class="cat-pill" [class.active]="selectedCategory === 'Company Profile'" (click)="selectCategory('Company Profile')">Company Profile</button>
        </div>
      </div>

      <!-- Tab 1: Q&A Pairs Grid -->
      <div class="qa-grid" *ngIf="activeTab === 'qa'">
        <div class="qa-card" *ngFor="let item of filteredItems">
          <div class="qa-top">
            <span class="qa-cat">{{ item.Category || 'General' }}</span>
            <span class="qa-tech" *ngIf="item.Technology">{{ item.Technology }}</span>
            <button class="qa-delete" (click)="deleteEntry(item.LibraryId)" title="Delete Entry">×</button>
          </div>
          <h4 class="qa-question">{{ item.Question }}</h4>
          <p class="qa-answer">{{ item.Answer }}</p>
          <div class="qa-footer">
            <span>Verified Response</span>
            <span>ID: #{{ item.LibraryId }}</span>
          </div>
        </div>
      </div>

      <!-- Tab 2: Indexed Source Documents Table & Chroma Search Results -->
      <div *ngIf="activeTab === 'docs'">
        <div class="chunk-results-panel" *ngIf="docSearchResults.length > 0">
          <div class="chunk-results-header">
            <h3>ChromaDB Semantic Chunk Matches ({{ docSearchResults.length }})</h3>
          </div>
          <div class="chunk-results-grid">
            <div class="chunk-card" *ngFor="let chunk of docSearchResults">
              <div class="chunk-card-top">
                <strong>{{ chunk.document_name }}</strong>
                <span class="chunk-score">{{ (chunk.confidence_score * 100) | number:'1.0-0' }}% match</span>
              </div>
              <div class="chunk-meta">
                Page {{ chunk.page }} • Chunk #{{ chunk.chunk_index ?? 1 }} • {{ chunk.section }} • Tenant: {{ chunk.tenant_id || 'default' }}
              </div>
              <p class="chunk-excerpt">{{ chunk.content || chunk.excerpt }}</p>
            </div>
          </div>
        </div>

        <div class="docs-panel">
          <table class="docs-table">
            <thead>
              <tr>
                <th>File Name</th>
                <th>Department</th>
                <th>Tenant</th>
                <th>Chunks Indexed</th>
                <th>Status</th>
                <th>Upload Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let doc of documents">
                <td>
                  <div class="doc-name-cell">
                    <span class="doc-badge">{{ doc.FileType.toUpperCase() }}</span>
                    <strong>{{ doc.FileName }}</strong>
                  </div>
                </td>
                <td>{{ doc.Department || 'Engineering & Security' }}</td>
                <td>{{ doc.TenantId || 'default' }}</td>
                <td><strong>{{ doc.TotalChunks }}</strong> vector chunks</td>
                <td>
                  <span class="doc-status-indexed" [class.doc-status-failed]="doc.Status === 'Failed'">
                    ● {{ doc.Status }}
                  </span>
                </td>
                <td>{{ doc.UploadedDate | date:'mediumDate' }}</td>
                <td>
                  <div class="doc-actions-cell">
                    <button class="btn-doc-action" (click)="reindexDoc(doc)" title="Re-index in ChromaDB">Re-index</button>
                    <button class="btn-doc-action btn-doc-delete" (click)="deleteDoc(doc)" title="Delete from MySQL & ChromaDB">Delete</button>
                  </div>
                </td>
              </tr>
              <tr *ngIf="documents.length === 0">
                <td colspan="7" style="text-align: center; color: #64748b; padding: 24px;">
                  No company knowledge documents indexed yet. Upload internal company PDF, DOCX, XLSX, or TXT files to index into ChromaDB.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Add Q&A Modal -->
      <div class="modal-backdrop" *ngIf="openAddEntryModal">
        <div class="modal-box">
          <div class="modal-header">
            <h3>Add Verified Q&A Knowledge Pair</h3>
            <button class="modal-close" (click)="openAddEntryModal = false">×</button>
          </div>
          <div class="modal-body">
            <div class="form-group">
              <label>Requirement / Question *</label>
              <textarea [(ngModel)]="newEntry.Question" rows="2" placeholder="e.g. Describe your enterprise encryption key management lifecycle..."></textarea>
            </div>
            <div class="form-group">
              <label>Certified Answer / Response *</label>
              <textarea [(ngModel)]="newEntry.Answer" rows="5" placeholder="Grounded response with verified architectural and operational facts..."></textarea>
            </div>
            <div class="form-group">
              <label>Category</label>
              <select [(ngModel)]="newEntry.Category">
                <option value="Security">Security & Access</option>
                <option value="Cloud Architecture">Cloud Architecture</option>
                <option value="Compliance">Compliance & ISO</option>
                <option value="Company Profile">Company Profile</option>
                <option value="Commercial">Commercial & SLAs</option>
              </select>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-enterprise btn-enterprise-secondary" (click)="openAddEntryModal = false">Cancel</button>
            <button class="btn-enterprise btn-enterprise-primary" (click)="saveNewEntry()">Save to Knowledge Base</button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .kb-page {
      padding: 0;
      color: #0f172a;
    }

    .kb-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 24px;
    }

    .header-pretitle {
      font-size: 0.725rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #2563eb;
      margin-bottom: 4px;
    }

    .header-title {
      font-size: 1.5rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 6px 0;
    }

    .header-desc {
      font-size: 0.85rem;
      color: #64748b;
      max-width: 720px;
      margin: 0;
    }

    .header-actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
    }

    .upload-dept-select {
      height: 36px;
      padding: 6px 10px;
      border-radius: 8px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #0f172a;
      font-size: 0.78rem;
      font-weight: 600;
    }

    .company-scope-note {
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      color: #1e3a8a;
      border-radius: 10px;
      padding: 10px 14px;
      font-size: 0.78rem;
      line-height: 1.45;
      margin-bottom: 18px;
    }

    /* Health */
    .kb-health-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
      margin-bottom: 24px;
    }

    .health-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 16px 20px;
      display: flex;
      flex-direction: column;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }

    .h-title {
      font-size: 0.725rem;
      font-weight: 600;
      color: #64748b;
      margin-bottom: 6px;
    }

    .h-num {
      font-size: 1.65rem;
      font-weight: 800;
      line-height: 1.1;
      margin-bottom: 4px;
    }

    .h-sub {
      font-size: 0.7rem;
      color: #64748b;
    }

    .color-blue { color: #2563eb; }
    .color-green { color: #059669; }
    .color-amber { color: #d97706; }
    .color-emerald { color: #10b981; }

    /* Tabs */
    .kb-view-tabs {
      display: flex;
      gap: 8px;
      border-bottom: 1px solid #e2e8f0;
      margin-bottom: 20px;
    }

    .tab-btn {
      padding: 10px 18px;
      font-size: 0.825rem;
      font-weight: 700;
      color: #64748b;
      background: transparent;
      border: none;
      border-bottom: 2px solid transparent;
      cursor: pointer;
    }

    .tab-btn.active {
      color: #2563eb;
      border-bottom-color: #2563eb;
    }

    /* Toolbar */
    .kb-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      margin-bottom: 20px;
      flex-wrap: wrap;
    }

    .search-box {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 8px 14px;
      width: 380px;
      color: #64748b;
    }

    .search-box input {
      border: none;
      background: transparent;
      outline: none;
      width: 100%;
      font-size: 0.825rem;
    }

    .categories-bar {
      display: flex;
      gap: 6px;
    }

    .cat-pill {
      padding: 6px 12px;
      font-size: 0.75rem;
      font-weight: 600;
      border-radius: 6px;
      border: 1px solid #e2e8f0;
      background: #ffffff;
      color: #64748b;
      cursor: pointer;
    }

    .cat-pill.active {
      background: #0f172a;
      color: #ffffff;
    }

    /* Q&A Cards */
    .qa-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
      gap: 16px;
    }

    .qa-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 18px;
      display: flex;
      flex-direction: column;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }

    .qa-top {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 10px;
    }

    .qa-cat {
      font-size: 0.675rem;
      font-weight: 800;
      background: #eff6ff;
      color: #2563eb;
      padding: 3px 8px;
      border-radius: 4px;
    }

    .qa-tech {
      font-size: 0.675rem;
      background: #f1f5f9;
      color: #475569;
      padding: 3px 8px;
      border-radius: 4px;
    }

    .qa-delete {
      margin-left: auto;
      background: transparent;
      border: none;
      font-size: 1.25rem;
      color: #94a3b8;
      cursor: pointer;
    }

    .qa-question {
      font-size: 0.95rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0 0 8px 0;
      line-height: 1.35;
    }

    .qa-answer {
      font-size: 0.8rem;
      color: #475569;
      line-height: 1.5;
      margin: 0 0 14px 0;
      flex: 1;
    }

    .qa-footer {
      display: flex;
      justify-content: space-between;
      font-size: 0.7rem;
      color: #94a3b8;
      padding-top: 10px;
      border-top: 1px solid #f1f5f9;
    }

    /* Documents Table */
    .docs-panel {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      overflow: hidden;
    }

    .docs-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.825rem;
      text-align: left;
    }

    .docs-table th {
      padding: 12px 18px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
      color: #475569;
      font-size: 0.7rem;
      text-transform: uppercase;
      font-weight: 700;
    }

    .docs-table td {
      padding: 14px 18px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
    }

    .doc-name-cell {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .doc-badge {
      font-size: 0.65rem;
      font-weight: 800;
      padding: 3px 6px;
      border-radius: 4px;
      background: #fee2e2;
      color: #b91c1c;
    }

    .doc-status-indexed {
      font-size: 0.75rem;
      font-weight: 700;
      color: #059669;
    }

    /* Modal */
    .modal-backdrop {
      position: fixed;
      top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(15, 23, 42, 0.6);
      backdrop-filter: blur(4px);
      z-index: 100;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .modal-box {
      background: #ffffff;
      border-radius: 14px;
      width: 500px;
      max-width: 90vw;
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.15);
      overflow: hidden;
    }

    .modal-header {
      padding: 18px 24px;
      border-bottom: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .modal-header h3 {
      margin: 0;
      font-size: 1.1rem;
      font-weight: 800;
    }

    .modal-close {
      background: transparent;
      border: none;
      font-size: 1.5rem;
      color: #94a3b8;
      cursor: pointer;
    }

    .modal-body {
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .form-group label {
      display: block;
      font-size: 0.775rem;
      font-weight: 700;
      color: #334155;
      margin-bottom: 6px;
    }

    .form-group textarea, .form-group select {
      width: 100%;
      box-sizing: border-box;
      padding: 8px 12px;
      font-size: 0.825rem;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      outline: none;
      font-family: inherit;
    }

    .modal-footer {
      padding: 16px 24px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }

    .btn-enterprise {
      padding: 8px 16px;
      font-size: 0.825rem;
      font-weight: 600;
      border-radius: 8px;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      border: none;
    }

    .btn-enterprise-primary {
      background: #2563eb;
      color: #ffffff;
    }

    .btn-enterprise-secondary {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      color: #334155;
    }

    .status-banner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 16px;
      border-radius: 8px;
      margin-bottom: 16px;
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      color: #065f46;
      font-size: 0.825rem;
      font-weight: 600;
    }

    .status-banner.status-error {
      background: #fef2f2;
      border-color: #fecaca;
      color: #991b1b;
    }

    .banner-close {
      background: transparent;
      border: none;
      font-size: 1.1rem;
      cursor: pointer;
      color: inherit;
    }

    .doc-search-controls {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .topk-label {
      font-size: 0.775rem;
      font-weight: 600;
      color: #475569;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .topk-select {
      padding: 6px 10px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      font-size: 0.8rem;
      background: #ffffff;
    }

    .chunk-results-panel {
      margin-bottom: 18px;
    }

    .chunk-results-header h3 {
      font-size: 0.9rem;
      font-weight: 700;
      margin: 0 0 10px 0;
    }

    .chunk-results-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 12px;
    }

    .chunk-card {
      background: #ffffff;
      border: 1px solid #bfdbfe;
      border-radius: 10px;
      padding: 14px;
    }

    .chunk-card-top {
      display: flex;
      justify-content: space-between;
      font-size: 0.825rem;
      margin-bottom: 4px;
    }

    .chunk-score {
      color: #059669;
      font-weight: 700;
    }

    .chunk-meta {
      font-size: 0.725rem;
      color: #64748b;
      margin-bottom: 8px;
    }

    .chunk-excerpt {
      margin: 0;
      font-size: 0.785rem;
      color: #334155;
      line-height: 1.45;
    }

    .doc-status-failed {
      color: #dc2626;
    }

    .doc-actions-cell {
      display: flex;
      gap: 6px;
    }

    .btn-doc-action {
      padding: 4px 10px;
      font-size: 0.725rem;
      font-weight: 600;
      border-radius: 6px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #334155;
      cursor: pointer;
    }

    .btn-doc-delete {
      border-color: #fecaca;
      color: #b91c1c;
    }
  `],
})
export class KnowledgeBaseComponent implements OnInit {
  private api = inject(ApiService);

  activeTab: 'qa' | 'docs' = 'qa';
  libraryItems: ResponseLibraryItem[] = [];
  documents: DocumentKnowledgeItem[] = [];
  ragStatus: RagStatusResponse | null = null;
  docSearchResults: EvidenceSourceItem[] = [];
  docSearchTopK = 5;
  isSearchingChunks = false;
  isSyncing = false;
  statusMessage = '';
  statusIsError = false;

  searchQuery = '';
  selectedCategory = 'ALL';
  selectedUploadDepartment = 'Company Profile';
  openAddEntryModal = false;

  newEntry: Partial<ResponseLibraryItem> = {
    Question: '',
    Answer: '',
    Category: 'Security',
  };

  ngOnInit() {
    this.loadData();
  }

  loadData() {
    this.api.getLibraryEntries().subscribe({
      next: (items) => {
        this.libraryItems = items || [];
      },
    });

    this.api.getKnowledgeDocuments().subscribe({
      next: (docs) => {
        this.documents = docs || [];
      },
      error: () => {
        this.documents = [];
      },
    });

    this.api.getRagStatus().subscribe({
      next: (status) => {
        this.ragStatus = status;
      },
      error: () => {
        this.ragStatus = null;
      },
    });
  }

  searchChromaChunks() {
    if (!this.searchQuery.trim()) return;
    this.isSearchingChunks = true;
    this.api.searchKnowledgeDocuments({
      query: this.searchQuery.trim(),
      top_k: this.docSearchTopK,
    }).subscribe({
      next: (res) => {
        this.docSearchResults = res.results || [];
        this.isSearchingChunks = false;
      },
      error: () => {
        this.isSearchingChunks = false;
      },
    });
  }

  syncVectors() {
    this.isSyncing = true;
    this.api.syncVectorStore().subscribe({
      next: (res) => {
        this.isSyncing = false;
        this.statusIsError = false;
        this.statusMessage = `Synced MySQL & ChromaDB (${res.documents_synced} docs updated, ${res.orphans_removed} orphans removed, ${res.total_document_chunks} chunks live).`;
        this.loadData();
      },
      error: () => {
        this.isSyncing = false;
        this.statusIsError = true;
        this.statusMessage = 'Failed to synchronize MySQL and ChromaDB.';
      },
    });
  }

  reindexDoc(doc: DocumentKnowledgeItem) {
    this.api.reindexKnowledgeDocument(doc.DocumentId).subscribe({
      next: (updated) => {
        const idx = this.documents.findIndex((d) => d.DocumentId === doc.DocumentId);
        if (idx !== -1) this.documents[idx] = updated;
        this.statusIsError = false;
        this.statusMessage = `Re-indexed '${updated.FileName}' (${updated.TotalChunks} chunks in ChromaDB).`;
        this.loadData();
      },
      error: (err) => {
        this.statusIsError = true;
        this.statusMessage = err?.error?.message || `Failed to re-index '${doc.FileName}'.`;
      },
    });
  }

  deleteDoc(doc: DocumentKnowledgeItem) {
    if (!confirm(`Delete '${doc.FileName}' from MySQL and ChromaDB?`)) return;
    this.api.deleteKnowledgeDocument(doc.DocumentId).subscribe({
      next: () => {
        this.documents = this.documents.filter((d) => d.DocumentId !== doc.DocumentId);
        this.statusIsError = false;
        this.statusMessage = `Deleted '${doc.FileName}' from MySQL and ChromaDB.`;
        this.loadData();
      },
      error: () => {
        this.statusIsError = true;
        this.statusMessage = `Failed to delete '${doc.FileName}'.`;
      },
    });
  }

  get filteredItems(): ResponseLibraryItem[] {
    return this.libraryItems.filter((item) => {
      const matchSearch =
        !this.searchQuery ||
        item.Question.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        item.Answer.toLowerCase().includes(this.searchQuery.toLowerCase());

      const matchCat =
        this.selectedCategory === 'ALL' || item.Category === this.selectedCategory;

      return matchSearch && matchCat;
    });
  }

  selectCategory(cat: string) {
    this.selectedCategory = cat;
  }

  onSearch() {
    if (this.searchQuery.trim().length > 2) {
      this.api.searchLibrary(this.searchQuery).subscribe({
        next: (results) => {
          if (results && results.length > 0) {
            this.libraryItems = results.map((r) => ({
              LibraryId: r.library_id,
              Question: r.question,
              Answer: r.answer,
              Category: r.category,
              Technology: r.technology,
              CreatedDate: new Date().toISOString(),
            }));
          }
        },
      });
    } else {
      this.api.getLibraryEntries().subscribe({
        next: (items) => (this.libraryItems = items),
      });
    }
  }

  saveNewEntry() {
    if (!this.newEntry.Question || !this.newEntry.Answer) return;
    this.api.createLibraryEntry(this.newEntry).subscribe({
      next: (created) => {
        this.libraryItems.unshift(created);
        this.openAddEntryModal = false;
        this.newEntry = { Question: '', Answer: '', Category: 'Security' };
      },
    });
  }

  deleteEntry(id: number) {
    this.api.deleteLibraryEntry(id).subscribe({
      next: () => {
        this.libraryItems = this.libraryItems.filter((i) => i.LibraryId !== id);
      },
    });
  }

  onFileSelected(event: any) {
    if (event.target.files && event.target.files.length > 0) {
      const file = event.target.files[0];
      const dept = this.selectedUploadDepartment || 'Company Profile';
      this.api.uploadKnowledgeDocument(file, undefined, dept).subscribe({
        next: (doc) => {
          this.documents.unshift(doc);
          this.activeTab = 'docs';
          this.statusIsError = false;
          this.statusMessage = `Indexed company document '${doc.FileName}' (${doc.TotalChunks} chunks) into ChromaDB.`;
          this.loadData();
        },
        error: (err) => {
          if (err?.status === 409) {
            if (confirm(`${err?.error?.message || 'Duplicate document detected.'}\n\nReplace and re-index it in ChromaDB?`)) {
              this.api.uploadKnowledgeDocument(file, undefined, dept, undefined, true).subscribe({
                next: (reindexed) => {
                  this.statusIsError = false;
                  this.statusMessage = `Re-indexed '${reindexed.FileName}' (${reindexed.TotalChunks} chunks).`;
                  this.loadData();
                },
              });
            }
          } else {
            this.statusIsError = true;
            this.statusMessage = err?.error?.message || 'Document upload and indexing failed.';
          }
        },
      });
      event.target.value = '';
    }
  }
}
