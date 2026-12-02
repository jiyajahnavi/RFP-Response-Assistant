import { Routes } from '@angular/router';
import { RfpDashboardComponent } from './components/rfp-dashboard/rfp-dashboard.component';
import { RfpDetailComponent } from './components/rfp-detail/rfp-detail.component';
import { LoginComponent } from './components/login/login.component';
import { authGuard } from './guards/auth.guard';

// New Enterprise Pages
import { RfpInboxComponent } from './components/rfp-inbox/rfp-inbox.component';
import { ProposalProjectsComponent } from './components/proposal-projects/proposal-projects.component';
import { AiResponseStudioComponent } from './components/ai-response-studio/ai-response-studio.component';
import { ComplianceMatrixComponent } from './components/compliance-matrix/compliance-matrix.component';
import { RfpPipelineComponent } from './components/rfp-pipeline/rfp-pipeline.component';
import { TeamApprovalsComponent } from './components/team-approvals/team-approvals.component';
import { KnowledgeBaseComponent } from './components/knowledge-base/knowledge-base.component';
import { AnalyticsPerformanceComponent } from './components/analytics-performance/analytics-performance.component';
import { WorkflowAutomationComponent } from './components/workflow-automation/workflow-automation.component';
import { ActivityAuditComponent } from './components/activity-audit/activity-audit.component';
import { SettingsIntegrationsComponent } from './components/settings-integrations/settings-integrations.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  
  // OVERVIEW
  { path: '', component: RfpDashboardComponent, canActivate: [authGuard] },
  { path: 'analytics', component: AnalyticsPerformanceComponent, canActivate: [authGuard] },
  
  // WORKSPACE
  { path: 'inbox', component: RfpInboxComponent, canActivate: [authGuard] },
  { path: 'proposals', component: ProposalProjectsComponent, canActivate: [authGuard] },
  { path: 'rfp/:id', component: RfpDetailComponent, canActivate: [authGuard] },
  { path: 'pipeline', component: RfpPipelineComponent, canActivate: [authGuard] },
  { path: 'approvals', component: TeamApprovalsComponent, canActivate: [authGuard] },
  
  // AI & RESOURCES
  { path: 'studio', component: AiResponseStudioComponent, canActivate: [authGuard] },
  { path: 'knowledge', component: KnowledgeBaseComponent, canActivate: [authGuard] },
  { path: 'library', redirectTo: 'knowledge', pathMatch: 'full' },
  { path: 'compliance', component: ComplianceMatrixComponent, canActivate: [authGuard] },
  { path: 'automation', component: WorkflowAutomationComponent, canActivate: [authGuard] },
  
  // ADMINISTRATION
  { path: 'audit', component: ActivityAuditComponent, canActivate: [authGuard] },
  { path: 'settings', component: SettingsIntegrationsComponent, canActivate: [authGuard] },
  
  { path: '**', redirectTo: '' },
];
