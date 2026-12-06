import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { ResponseLibraryItem, LibrarySearchResult, DocumentKnowledgeItem } from '../../models/rfp.model';

@Component({
  selector: 'app-library-search',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="enterprise-library animate-fade-in">
      <!-- Header -->
      <div class="library-header">
        <div>
          <div class="header-pretitle">KNOWLEDGE ASSETS & RAG ENGINE</div>
          <h1 class="header-title">Enterprise Response Library & Document Intelligence</h1>
          <p class="header-desc">
            Search, manage, and verify approved company documentation and historical RFP answers powered by Gemini semantic embeddings.
          </p>
        </div>
        <div class="header-actions">
          <button class="btn-enterprise btn-enterprise-secondary" (click)="docUploadInput.click()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="17 8 12 3 7 8"></polyline>
              <line x1="12" y1="3" x2="12" y2="15"></line>
            </svg>
            Upload Document (PDF/DOCX/XLSX)
          </button>
          <input type="file" #docUploadInput (change)="onDocumentUpload($event)" style="display: none" accept=".pdf,.docx,.xlsx,.txt" />

          <button class="btn-enterprise btn-enterprise-primary" (click)="openAddModal()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            Add Q&A Entry
          </button>
        </div>
      </div>

      <!-- Tab Navigation: Semantic Search | Knowledge Documents | All Q&A Assets -->
      <div class="view-tabs">
        <button class="tab-btn" [class.active]="activeTab === 'search'" (click)="activeTab = 'search'">
          <span>Semantic Search</span>
        </button>
        <button class="tab-btn" [class.active]="activeTab === 'documents'" (click)="loadDocuments()">
          <span>Document Store ({{ documents.length }})</span>
        </button>
        <button class="tab-btn" [class.active]="activeTab === 'qa'" (click)="activeTab = 'qa'">
          <span>Verified Q&A Entries ({{ libraryItems.length }})</span>
        </button>
      </div>

      <!-- TAB 1: SEMANTIC SEARCH -->
      <div class="search-view" *ngIf="activeTab === 'search'">
        <div class="glass-panel search-card">
          <div class="search-bar-row">
            <svg class="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              type="text"
              class="input-enterprise search-input-field"
              [(ngModel)]="searchQuery"
              (keyup.enter)="executeSearch()"
              placeholder="Ask a natural language question (e.g. 'How do you handle SOC 2 encryption, backup retention, and disaster recovery?')..."
            />
            <button class="btn-enterprise btn-enterprise-primary" (click)="executeSearch()" [disabled]="searching || !searchQuery">
              {{ searching ? 'Searching...' : 'Vector Search' }}
            </button>
          </div>
        </div>

        <!-- Search Results Grid -->
        <div class="results-container" *ngIf="searchResults.length > 0">
          <div class="results-header">
            <h3 class="results-title">Top Ranked Evidence Matches ({{ searchResults.length }})</h3>
            <button class="btn-enterprise btn-enterprise-secondary btn-sm" (click)="searchResults = []">Clear Results</button>
          </div>

          <div class="results-grid">
            <div class="glass-panel result-card" *ngFor="let item of searchResults">
              <div class="result-top">
                <span class="cat-pill">{{ item.category || 'General' }}</span>
                <span class="tech-pill" *ngIf="item.technology">{{ item.technology }}</span>
                <span class="match-score">Score: {{ (item.confidence_score * 100) | number:'1.0-0' }}%</span>
              </div>
              <h4 class="q-title">Q: {{ item.question }}</h4>
              <div class="a-body">{{ item.answer }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- TAB 2: DOCUMENT STORE (Section 8) -->
      <div class="documents-view animate-fade-in" *ngIf="activeTab === 'documents'">
        <div class="glass-panel docs-panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Indexed Knowledge Documents</h3>
              <span class="panel-subtitle">Automatically parsed, chunked, and embedded into vector storage</span>
            </div>
          </div>

          <table class="enterprise-table">
            <thead>
              <tr>
                <th>Document Name</th>
                <th>File Type</th>
                <th>Department</th>
                <th>Chunks</th>
                <th>Status</th>
                <th>Uploaded Date</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let doc of documents">
                <td>
                  <div class="doc-cell">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                    </svg>
                    <b>{{ doc.FileName }}</b>
                  </div>
                </td>
                <td><span class="type-badge">{{ doc.FileType }}</span></td>
                <td>{{ doc.Department || 'Enterprise Core' }}</td>
                <td>{{ doc.TotalChunks }} chunks</td>
                <td><span class="badge-status badge-approved">{{ doc.Status }}</span></td>
                <td>{{ doc.UploadedDate | date:'mediumDate' }}</td>
              </tr>

              <tr *ngIf="documents.length === 0">
                <td colspan="6" class="empty-state">
                  No corporate knowledge documents uploaded yet. Upload PDFs, Word documents, or spreadsheets to expand AI grounding.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- TAB 3: ALL VERIFIED Q&A ENTRIES -->
      <div class="qa-view animate-fade-in" *ngIf="activeTab === 'qa'">
        <div class="glass-panel qa-panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Verified Q&A Knowledge Library</h3>
              <span class="panel-subtitle">{{ libraryItems.length }} approved historical responses • Click any question to reveal or hide the approved response</span>
            </div>
            <button class="btn-enterprise btn-enterprise-primary btn-sm" (click)="openAddModal()">
              + Add Response
            </button>
          </div>

          <div class="qa-list">
            <div
              class="glass-panel qa-card"
              *ngFor="let item of libraryItems"
              [class.qa-expanded]="isExpanded(item.LibraryId)"
            >
              <div class="qa-header-row" (click)="toggleExpand(item.LibraryId)">
                <div class="qa-meta-tags">
                  <span class="cat-pill">{{ item.Category || 'General' }}</span>
                  <span class="tech-pill" *ngIf="item.Technology">{{ item.Technology }}</span>
                  <span class="qa-id">Ref #{{ item.LibraryId }}</span>
                </div>

                <div class="qa-card-actions" (click)="$event.stopPropagation()">
                  <button class="qa-action-btn edit-btn" (click)="openEditModal(item)" title="Edit Verified Entry">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                    </svg>
                  </button>
                  <button class="qa-action-btn delete-btn" (click)="confirmDeleteEntry(item)" title="Delete Verified Entry">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <polyline points="3 6 5 6 21 6"></polyline>
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    </svg>
                  </button>
                  <div class="expand-chevron" [class.rotated]="isExpanded(item.LibraryId)">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <polyline points="6 9 12 15 18 9"></polyline>
                    </svg>
                  </div>
                </div>
              </div>

              <!-- Question Header (Clickable) -->
              <div class="q-interactive-title" (click)="toggleExpand(item.LibraryId)">
                <h4 class="q-title">{{ item.Question }}</h4>
              </div>

              <!-- Answer Body (Shown only when expanded) -->
              <div class="a-body-wrapper" *ngIf="isExpanded(item.LibraryId)">
                <div class="answer-divider"></div>
                <div class="a-label">APPROVED ENTERPRISE RESPONSE:</div>
                <div class="a-body">{{ item.Answer }}</div>
              </div>
            </div>

            <div *ngIf="libraryItems.length === 0" class="empty-state">
              No verified responses found in the library. Click '+ Add Response' to contribute.
            </div>
          </div>
        </div>
      </div>

      <!-- Add Q&A Modal -->
      <div class="modal-backdrop" *ngIf="showAddModal" (click)="closeAddModal()">
        <div class="glass-panel modal-card" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3 class="modal-title">Contribute Verified Response</h3>
            <button class="modal-close" (click)="closeAddModal()">✕</button>
          </div>

          <form (ngSubmit)="createEntry()" class="modal-form">
            <div class="form-group">
              <label class="form-label">Requirement / Question Text *</label>
              <textarea class="input-enterprise" rows="3" [(ngModel)]="newEntry.Question" name="question" required placeholder="State the question clearly..."></textarea>
            </div>

            <div class="form-group">
              <label class="form-label">Approved Answer Text *</label>
              <textarea class="input-enterprise" rows="6" [(ngModel)]="newEntry.Answer" name="answer" required placeholder="Authoritative answer with technical certifications and SLA commitments..."></textarea>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Category</label>
                <select class="input-enterprise select-dark" [(ngModel)]="newEntry.Category" name="category" (change)="onCategoryChange($event)">
                  <option value="" disabled>Select Category</option>
                  <option *ngFor="let cat of categoryOptions" [value]="cat">{{ cat }}</option>
                  <option value="__NEW_CATEGORY__">+ Create New Category...</option>
                </select>

                <!-- Inline Custom Category Input when selected -->
                <div class="custom-input-group" *ngIf="isCustomCategory">
                  <input
                    type="text"
                    class="input-enterprise custom-input"
                    [(ngModel)]="customCategoryText"
                    name="customCategory"
                    placeholder="Enter new category name..."
                    (keyup.enter)="applyCustomCategory()"
                  />
                  <button type="button" class="btn-enterprise btn-enterprise-secondary btn-xs" (click)="applyCustomCategory()" [disabled]="!customCategoryText.trim()">
                    Add
                  </button>
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">Technology / Domain</label>
                <select class="input-enterprise select-dark" [(ngModel)]="newEntry.Technology" name="technology" (change)="onTechnologyChange($event)">
                  <option value="" disabled>Select Technology / Domain</option>
                  <option *ngFor="let tech of technologyOptions" [value]="tech">{{ tech }}</option>
                  <option value="__NEW_TECH__">+ Create New Domain...</option>
                </select>

                <!-- Inline Custom Technology Input when selected -->
                <div class="custom-input-group" *ngIf="isCustomTechnology">
                  <input
                    type="text"
                    class="input-enterprise custom-input"
                    [(ngModel)]="customTechnologyText"
                    name="customTechnology"
                    placeholder="Enter new technology/domain..."
                    (keyup.enter)="applyCustomTechnology()"
                  />
                  <button type="button" class="btn-enterprise btn-enterprise-secondary btn-xs" (click)="applyCustomTechnology()" [disabled]="!customTechnologyText.trim()">
                    Add
                  </button>
                </div>
              </div>
            </div>

            <div class="modal-actions">
              <button type="button" class="btn-enterprise btn-enterprise-secondary" (click)="closeAddModal()">Cancel</button>
              <button type="submit" class="btn-enterprise btn-enterprise-primary" [disabled]="!newEntry.Question || !newEntry.Answer">
                {{ isEditing ? 'Update Response' : 'Save to Response Library' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .enterprise-library {
      display: flex;
      flex-direction: column;
      gap: 20px;
      max-width: 1560px;
      margin: 0 auto;
    }

    .library-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 20px;
    }

    .header-pretitle {
      font-size: 0.7rem;
      font-weight: 700;
      letter-spacing: 0.14em;
      color: var(--text-dim);
      margin-bottom: 4px;
    }

    .header-title {
      font-size: 1.6rem;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 6px;
    }

    .header-desc {
      font-size: 0.85rem;
      color: #64748b;
      max-width: 680px;
    }

    .header-actions {
      display: flex;
      gap: 12px;
    }

    /* Tabs */
    .view-tabs {
      display: flex;
      align-items: center;
      gap: 8px;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 12px;
    }

    .tab-btn {
      background: transparent;
      border: none;
      color: #64748b;
      font-size: 0.85rem;
      font-weight: 600;
      padding: 8px 16px;
      border-radius: var(--radius-md);
      cursor: pointer;
      transition: all var(--transition-fast);
    }

    .tab-btn:hover {
      color: #0f172a;
      background: #f1f5f9;
    }

    .tab-btn.active {
      color: #ffffff;
      background: #2563eb;
      box-shadow: 0 2px 10px rgba(37, 99, 235, 0.25);
    }

    /* Search */
    .search-card {
      padding: 16px;
    }

    .search-bar-row {
      position: relative;
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .search-icon {
      position: absolute;
      left: 14px;
      color: var(--text-dim);
    }

    .search-input-field {
      padding-left: 42px;
      font-size: 0.9rem;
    }

    .results-container {
      display: flex;
      flex-direction: column;
      gap: 16px;
      margin-top: 20px;
    }

    .results-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .results-title, .panel-title {
      font-size: 1.15rem;
      font-weight: 700;
      color: #0f172a;
    }

    .panel-subtitle {
      font-size: 0.775rem;
      color: #64748b;
    }

    .results-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 16px;
    }

    @media (max-width: 900px) {
      .results-grid { grid-template-columns: 1fr; }
    }

    .result-card {
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: var(--radius-lg);
      box-shadow: 0 2px 12px rgba(15, 23, 42, 0.04);
    }

    .result-top, .qa-top {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .cat-pill {
      font-size: 0.7rem;
      padding: 3px 9px;
      border-radius: var(--radius-full);
      background: #eff6ff;
      color: #2563eb;
      font-weight: 700;
      border: 1px solid #bfdbfe;
    }

    .tech-pill {
      font-size: 0.7rem;
      padding: 3px 9px;
      border-radius: var(--radius-full);
      background: #f8fafc;
      color: #475569;
      font-weight: 600;
      border: 1px solid #e2e8f0;
    }

    .match-score {
      margin-left: auto;
      font-size: 0.725rem;
      font-weight: 700;
      color: #059669;
      background: #ecfdf5;
      padding: 2px 8px;
      border-radius: var(--radius-full);
      border: 1px solid #a7f3d0;
    }

    .q-title {
      font-size: 0.95rem;
      font-weight: 700;
      color: #0f172a;
      line-height: 1.45;
      transition: color var(--transition-fast);
    }

    .a-body {
      font-size: 0.85rem;
      color: #475569;
      line-height: 1.6;
    }

    .qa-panel {
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      max-width: 980px;
      margin: 0 auto;
      width: 100%;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: var(--radius-lg);
      box-shadow: 0 4px 18px rgba(15, 23, 42, 0.04);
    }

    .docs-panel {
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: var(--radius-lg);
      box-shadow: 0 4px 18px rgba(15, 23, 42, 0.04);
    }

    .doc-cell {
      display: flex;
      align-items: center;
      gap: 8px;
      color: #0f172a;
    }

    .type-badge {
      font-family: var(--font-mono);
      font-size: 0.75rem;
      color: #2563eb;
      background: #eff6ff;
      padding: 2px 6px;
      border-radius: var(--radius-sm);
    }

    .qa-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .qa-card {
      padding: 16px 20px;
      border-radius: var(--radius-lg);
      background: #ffffff;
      border: 1px solid #e2e8f0;
      box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
      transition: all var(--transition-fast);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .qa-card:hover {
      border-color: #cbd5e1;
      box-shadow: 0 6px 16px rgba(15, 23, 42, 0.06);
    }

    .qa-card.qa-expanded {
      border-color: #93c5fd;
      background: #ffffff;
      box-shadow: 0 6px 20px rgba(37, 99, 235, 0.08);
    }

    .qa-header-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      cursor: pointer;
    }

    .qa-meta-tags {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .qa-card-actions {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .qa-action-btn {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      color: #64748b;
      padding: 5px;
      border-radius: var(--radius-sm);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all var(--transition-fast);
    }

    .qa-action-btn.edit-btn:hover {
      color: #2563eb;
      background: #eff6ff;
      border-color: #bfdbfe;
    }

    .qa-action-btn.delete-btn:hover {
      color: #dc2626;
      background: #fef2f2;
      border-color: #fecaca;
    }

    .expand-chevron {
      color: #94a3b8;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform var(--transition-normal);
      padding: 4px;
    }

    .expand-chevron.rotated {
      transform: rotate(180deg);
      color: #2563eb;
    }

    .q-interactive-title {
      cursor: pointer;
      user-select: none;
    }

    .q-interactive-title:hover .q-title {
      color: #2563eb;
    }

    .q-title {
      font-size: 0.95rem;
      font-weight: 700;
      color: #0f172a;
      line-height: 1.45;
      margin: 0;
    }

    .a-body-wrapper {
      display: flex;
      flex-direction: column;
      gap: 8px;
      animation: expandFade 0.2s ease-out;
      background: #f8fafc;
      padding: 14px 16px;
      border-radius: var(--radius-md);
      border: 1px solid #e2e8f0;
      margin-top: 4px;
    }

    @keyframes expandFade {
      from { opacity: 0; transform: translateY(-4px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .answer-divider {
      display: none;
    }

    .a-label {
      font-size: 0.675rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      color: #2563eb;
    }

    .a-body {
      font-size: 0.85rem;
      color: #334155;
      line-height: 1.6;
      white-space: pre-wrap;
    }

    .qa-id {
      font-family: var(--font-mono);
      font-size: 0.7rem;
      color: #94a3b8;
    }

    /* Modal */
    .modal-backdrop {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(15, 23, 42, 0.65);
      backdrop-filter: blur(6px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 100;
      padding: 20px;
    }

    .modal-card {
      width: 580px;
      max-width: 100%;
      padding: 26px;
      border-radius: var(--radius-xl);
      background: #ffffff;
      border: 1px solid #e2e8f0;
      box-shadow: 0 24px 60px rgba(15, 23, 42, 0.2);
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
      padding-bottom: 12px;
      border-bottom: 1px solid #f1f5f9;
    }

    .modal-title {
      font-size: 1.15rem;
      font-weight: 700;
      color: #0f172a;
    }

    .modal-close {
      background: transparent;
      border: none;
      color: #94a3b8;
      font-size: 1.1rem;
      cursor: pointer;
    }

    .modal-close:hover {
      color: #0f172a;
    }

    .modal-form {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }

    .form-label {
      font-size: 0.775rem;
      font-weight: 700;
      color: #334155;
    }

    .select-dark {
      cursor: pointer;
      background-color: #ffffff;
      color: #0f172a;
      border: 1px solid #cbd5e1;
    }

    .select-dark option {
      background-color: #ffffff;
      color: #0f172a;
      padding: 6px;
    }

    .custom-input-group {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: 4px;
      animation: fadeIn 0.2s ease-in-out;
    }

    .custom-input {
      flex: 1;
      padding: 6px 10px;
      font-size: 0.775rem;
    }

    .btn-xs {
      padding: 5px 10px;
      font-size: 0.725rem;
    }

    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(-4px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 12px;
      margin-top: 10px;
      padding-top: 12px;
      border-top: 1px solid #f1f5f9;
    }

    .empty-state {
      text-align: center;
      padding: 40px;
      color: var(--text-muted);
      font-size: 0.85rem;
    }
  `],
})
export class LibrarySearchComponent implements OnInit {
  api = inject(ApiService);

  activeTab: 'search' | 'documents' | 'qa' = 'search';

  searchQuery = '';
  searching = false;
  searchResults: LibrarySearchResult[] = [];
  libraryItems: ResponseLibraryItem[] = [];
  documents: DocumentKnowledgeItem[] = [];

  showAddModal = false;
  categoryOptions: string[] = [
    'Security & Compliance',
    'Technical Architecture & Infrastructure',
    'Support & SLA',
    'Pricing & Commercials',
    'Company & Experience',
    'Data Governance & Privacy',
    'Disaster Recovery & BCP',
    'General',
  ];

  technologyOptions: string[] = [
    'Enterprise Cloud Security',
    'Multi-Region High Availability',
    'Kubernetes Multi-Cloud',
    'Data Protection & Encryption',
    'DevOps & CI/CD Pipelines',
    'Identity & Access Management (SSO/MFA)',
    'API & Microservices Architecture',
    'AI & Machine Learning Infrastructure',
    'Cloud Infrastructure (AWS/Azure/GCP)',
    'Enterprise Monitoring & Observability',
  ];

  newEntry: Partial<ResponseLibraryItem> = {
    Question: '',
    Answer: '',
    Category: 'Security & Compliance',
    Technology: 'Enterprise Cloud Security',
  };

  // Custom creation states
  isCustomCategory = false;
  customCategoryText = '';
  isCustomTechnology = false;
  customTechnologyText = '';

  // Expand / collapse states for Q&A accordion
  expandedItemIds = new Set<number>();

  // Edit Entry states
  isEditing = false;
  editingEntryId: number | null = null;

  ngOnInit(): void {
    this.loadAllLibrary();
    this.loadDocuments();
  }

  loadAllLibrary(): void {
    this.api.getLibraryEntries().subscribe({
      next: (items) => {
        this.libraryItems = items;
      },
    });
  }

  loadDocuments(): void {
    this.activeTab = 'documents';
    this.api.getKnowledgeDocuments().subscribe({
      next: (docs) => {
        this.documents = docs;
      },
    });
  }

  executeSearch(): void {
    if (!this.searchQuery.trim()) return;
    this.searching = true;

    this.api.searchLibrary(this.searchQuery).subscribe({
      next: (results) => {
        this.searchResults = results;
        this.searching = false;
      },
      error: () => {
        this.searching = false;
      },
    });
  }

  openAddModal(): void {
    this.isEditing = false;
    this.editingEntryId = null;
    this.isCustomCategory = false;
    this.customCategoryText = '';
    this.isCustomTechnology = false;
    this.customTechnologyText = '';
    this.newEntry = {
      Question: '',
      Answer: '',
      Category: this.categoryOptions[0],
      Technology: this.technologyOptions[0],
    };
    this.showAddModal = true;
  }

  openEditModal(item: ResponseLibraryItem): void {
    this.isEditing = true;
    this.editingEntryId = item.LibraryId;
    this.isCustomCategory = false;
    this.customCategoryText = '';
    this.isCustomTechnology = false;
    this.customTechnologyText = '';

    if (item.Category && !this.categoryOptions.includes(item.Category)) {
      this.categoryOptions.push(item.Category);
    }
    if (item.Technology && !this.technologyOptions.includes(item.Technology)) {
      this.technologyOptions.push(item.Technology);
    }

    this.newEntry = {
      Question: item.Question,
      Answer: item.Answer,
      Category: item.Category || this.categoryOptions[0],
      Technology: item.Technology || this.technologyOptions[0],
    };
    this.showAddModal = true;
  }

  confirmDeleteEntry(item: ResponseLibraryItem): void {
    if (confirm(`Are you sure you want to delete verified Q&A entry #${item.LibraryId}?\n"${item.Question.slice(0, 70)}..."`)) {
      this.api.deleteLibraryEntry(item.LibraryId).subscribe({
        next: () => {
          this.libraryItems = this.libraryItems.filter((i) => i.LibraryId !== item.LibraryId);
          this.expandedItemIds.delete(item.LibraryId);
        },
      });
    }
  }

  toggleExpand(libraryId: number): void {
    if (this.expandedItemIds.has(libraryId)) {
      this.expandedItemIds.delete(libraryId);
    } else {
      this.expandedItemIds.add(libraryId);
    }
  }

  isExpanded(libraryId: number): boolean {
    return this.expandedItemIds.has(libraryId);
  }

  closeAddModal(): void {
    this.showAddModal = false;
    this.isEditing = false;
    this.editingEntryId = null;
    this.isCustomCategory = false;
    this.customCategoryText = '';
    this.isCustomTechnology = false;
    this.customTechnologyText = '';
  }

  onCategoryChange(event: any): void {
    if (this.newEntry.Category === '__NEW_CATEGORY__') {
      this.isCustomCategory = true;
      this.customCategoryText = '';
    } else {
      this.isCustomCategory = false;
    }
  }

  applyCustomCategory(): void {
    const trimmed = this.customCategoryText.trim();
    if (!trimmed) return;
    if (!this.categoryOptions.includes(trimmed)) {
      this.categoryOptions.push(trimmed);
    }
    this.newEntry.Category = trimmed;
    this.isCustomCategory = false;
  }

  onTechnologyChange(event: any): void {
    if (this.newEntry.Technology === '__NEW_TECH__') {
      this.isCustomTechnology = true;
      this.customTechnologyText = '';
    } else {
      this.isCustomTechnology = false;
    }
  }

  applyCustomTechnology(): void {
    const trimmed = this.customTechnologyText.trim();
    if (!trimmed) return;
    if (!this.technologyOptions.includes(trimmed)) {
      this.technologyOptions.push(trimmed);
    }
    this.newEntry.Technology = trimmed;
    this.isCustomTechnology = false;
  }

  createEntry(): void {
    if (!this.newEntry.Question || !this.newEntry.Answer) return;

    // Resolve any pending custom category/technology
    if (this.isCustomCategory && this.customCategoryText.trim()) {
      this.applyCustomCategory();
    } else if (this.newEntry.Category === '__NEW_CATEGORY__') {
      this.newEntry.Category = 'General';
    }

    if (this.isCustomTechnology && this.customTechnologyText.trim()) {
      this.applyCustomTechnology();
    } else if (this.newEntry.Technology === '__NEW_TECH__') {
      this.newEntry.Technology = 'General';
    }

    if (this.isEditing && this.editingEntryId) {
      this.api.updateLibraryEntry(this.editingEntryId, this.newEntry).subscribe({
        next: (updated) => {
          const idx = this.libraryItems.findIndex((i) => i.LibraryId === updated.LibraryId);
          if (idx !== -1) {
            this.libraryItems[idx] = updated;
          }
          this.closeAddModal();
        },
      });
    } else {
      this.api.createLibraryEntry(this.newEntry).subscribe({
        next: (created) => {
          this.libraryItems.unshift(created);
          this.closeAddModal();
        },
      });
    }
  }

  onDocumentUpload(event: any): void {
    const file = event.target.files?.[0];
    if (!file) return;

    this.api.uploadKnowledgeDocument(file).subscribe({
      next: (doc) => {
        this.documents.unshift(doc);
        this.activeTab = 'documents';
      },
    });
  }
}
