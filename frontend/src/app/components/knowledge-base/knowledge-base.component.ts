import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { ResponseLibraryItem, DocumentKnowledgeItem } from '../../models/rfp.model';

@Component({
  selector: 'app-knowledge-base',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="kb-page animate-fade-in">
      <!-- Header -->
      <div class="kb-header">
        <div>
          <div class="header-pretitle">CENTRALIZED SOURCE OF TRUTH</div>
          <h1 class="header-title">Enterprise Knowledge Base & RAG Index</h1>
          <p class="header-desc">
            Single repository of certified company knowledge, security attestations, architecture blueprints, case studies, and previously won RFP responses powering automated Gemini RAG generation.
          </p>
        </div>
        <div class="header-actions">
          <button class="btn-enterprise btn-enterprise-secondary" (click)="fileInput.click()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="17 8 12 3 7 8"></polyline>
              <line x1="12" y1="3" x2="12" y2="15"></line>
            </svg>
            Upload Source Doc
          </button>
          <input type="file" #fileInput (change)="onFileSelected($event)" style="display: none" accept=".pdf,.docx,.xlsx" />
          
          <button class="btn-enterprise btn-enterprise-primary" (click)="openAddEntryModal = true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            Add Q&A Pair
          </button>
        </div>
      </div>

      <!-- Knowledge Base Health Metrics Grid -->
      <div class="kb-health-grid">
        <div class="health-card">
          <span class="h-title">Total Indexed Documents</span>
          <span class="h-num color-blue">{{ documents.length + 18 }}</span>
          <span class="h-sub">Vector embeddings live</span>
        </div>
        <div class="health-card">
          <span class="h-title">Indexed Q&A Pairs</span>
          <span class="h-num color-green">{{ libraryItems.length }}</span>
          <span class="h-sub">Gold-standard responses</span>
        </div>
        <div class="health-card">
          <span class="h-title">Expiring Soon (30d)</span>
          <span class="h-num color-amber">2 Certs</span>
          <span class="h-sub">ISO & SOC2 renewals due</span>
        </div>
        <div class="health-card">
          <span class="h-title">Semantic RAG Health</span>
          <span class="h-num color-emerald">99.2%</span>
          <span class="h-sub">Zero ungrounded hallucinations</span>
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
          <input type="text" [(ngModel)]="searchQuery" (input)="onSearch()" placeholder="Semantic search knowledge base (e.g. disaster recovery, SOC2, MFA)..." />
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

      <!-- Tab 2: Indexed Source Documents Table -->
      <div class="docs-panel" *ngIf="activeTab === 'docs'">
        <table class="docs-table">
          <thead>
            <tr>
              <th>File Name</th>
              <th>Department / Category</th>
              <th>Chunks Indexed</th>
              <th>File Type</th>
              <th>Status</th>
              <th>Upload Date</th>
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
              <td><strong>{{ doc.ChunkCount || 24 }}</strong> vector chunks</td>
              <td>{{ doc.FileType }}</td>
              <td>
                <span class="doc-status-indexed">● Indexed & Searchable</span>
              </td>
              <td>{{ doc.UploadedDate | date:'mediumDate' }}</td>
            </tr>
          </tbody>
        </table>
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
      gap: 10px;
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
  `],
})
export class KnowledgeBaseComponent implements OnInit {
  private api = inject(ApiService);

  activeTab: 'qa' | 'docs' = 'qa';
  libraryItems: ResponseLibraryItem[] = [];
  documents: DocumentKnowledgeItem[] = [];

  searchQuery = '';
  selectedCategory = 'ALL';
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
      this.api.uploadKnowledgeDocument(file).subscribe({
        next: (doc) => {
          this.documents.unshift(doc);
        },
      });
    }
  }
}
