#!/usr/bin/env node

import axios from 'axios';
import https from 'https';

// Configuration
const CONFIG = {
  baseUrl: 'https://localhost:8443/fineract-provider/api/v1',
  username: 'mifos',
  password: 'password',
  tenantId: 'default'
};

// Create axios instance with auth and SSL bypass
const api = axios.create({
  baseURL: CONFIG.baseUrl,
  auth: {
    username: CONFIG.username,
    password: CONFIG.password
  },
  headers: {
    'Content-Type': 'application/json',
    'Fineract-Platform-TenantId': CONFIG.tenantId
  },
  httpsAgent: new https.Agent({
    rejectUnauthorized: false
  })
});

// Utility functions
function formatDate(date) {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

function getDaysOverdue(dueDate) {
  const due = new Date(dueDate);
  const today = new Date();
  const diffTime = today - due;
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

// Define action types based on overdue days
function determineAction(loan, daysOverdue) {
  const actions = [];
  const principal = loan.summary?.principalOutstanding || 0;
  const totalOverdue = loan.summary?.totalOverdue || 0;
  
  // No action if loan is current or closed
  if (loan.status?.value === 'Closed' || loan.status?.code === 'loanStatusType.closed') {
    return actions;
  }
  
  if (daysOverdue === 0 && totalOverdue === 0) {
    return actions;
  }
  
  // Stage 1: Soft reminder (1-7 days overdue)
  if (daysOverdue >= 1 && daysOverdue <= 7) {
    actions.push({
      stage: 'REMINDER',
      action: 'Send friendly payment reminder',
      method: 'SMS/Email',
      daysOverdue: daysOverdue,
      amountOverdue: totalOverdue,
      priority: 'LOW',
      description: 'Automated reminder to client about missed payment'
    });
  }
  
  // Stage 2: Collection call (8-15 days overdue)
  if (daysOverdue >= 8 && daysOverdue <= 15) {
    actions.push({
      stage: 'COLLECTION_CALL',
      action: 'Phone call to client',
      method: 'Phone',
      daysOverdue: daysOverdue,
      amountOverdue: totalOverdue,
      priority: 'MEDIUM',
      description: 'Direct contact with client to discuss payment arrangement'
    });
  }
  
  // Stage 3: Warning letter (16-30 days overdue)
  if (daysOverdue >= 16 && daysOverdue <= 30) {
    actions.push({
      stage: 'WARNING_LETTER',
      action: 'Send formal warning letter',
      method: 'Registered Mail',
      daysOverdue: daysOverdue,
      amountOverdue: totalOverdue,
      priority: 'MEDIUM',
      description: 'Official warning about potential legal action'
    });
  }
  
  // Stage 4: Demand letter (31-60 days overdue)
  if (daysOverdue >= 31 && daysOverdue <= 60) {
    actions.push({
      stage: 'DEMAND_LETTER',
      action: 'Legal demand letter',
      method: 'Registered Mail',
      daysOverdue: daysOverdue,
      amountOverdue: totalOverdue,
      priority: 'HIGH',
      description: 'Formal demand for payment with legal implications',
      recommendedAction: 'Engage collection agency or legal counsel'
    });
  }
  
  // Stage 5: Pre-legal action (61-90 days overdue)
  if (daysOverdue >= 61 && daysOverdue <= 90) {
    actions.push({
      stage: 'PRE_LEGAL',
      action: 'Engage collection agency',
      method: 'Third Party Collection',
      daysOverdue: daysOverdue,
      amountOverdue: totalOverdue,
      priority: 'HIGH',
      description: 'Transfer to professional collection agency',
      recommendedAction: 'File complaint with credit bureau, prepare legal documentation'
    });
  }
  
  // Stage 6: Legal action (90+ days overdue)
  if (daysOverdue > 90) {
    actions.push({
      stage: 'LEGAL_ACTION',
      action: 'Initiate legal proceedings',
      method: 'Court Filing',
      daysOverdue: daysOverdue,
      amountOverdue: totalOverdue,
      priority: 'CRITICAL',
      description: 'File lawsuit for loan recovery',
      recommendedAction: principal > 5000 
        ? 'File civil suit, seek judgment and asset seizure'
        : 'Consider small claims court or write-off if cost exceeds recovery potential',
      estimatedLegalCost: Math.min(principal * 0.15, 2000),
      npaStatus: 'Non-Performing Asset'
    });
  }
  
  return actions;
}

// Calculate loan metrics
function calculateLoanMetrics(loan) {
  const summary = loan.summary || {};
  const timeline = loan.timeline || {};
  
  // Calculate days since disbursement
  const disbursementDate = timeline.actualDisbursementDate 
    ? new Date(timeline.actualDisbursementDate) 
    : null;
  const daysSinceDisbursement = disbursementDate 
    ? Math.floor((new Date() - disbursementDate) / (1000 * 60 * 60 * 24))
    : 0;
  
  // Calculate default risk score (0-100)
  let riskScore = 0;
  const totalOverdue = summary.totalOverdue || 0;
  const principalDisbursed = summary.principalDisbursed || 1;
  const principalOutstanding = summary.principalOutstanding || 0;
  
  if (totalOverdue > 0) {
    // Percentage of overdue amount
    const overduePercent = (totalOverdue / principalDisbursed) * 100;
    riskScore += Math.min(overduePercent * 0.5, 50);
    
    // Days overdue factor
    const maxOverdueDays = Math.max(
      ...(loan.repaymentSchedule?.periods || [])
        .filter(p => p.totalOverdue > 0)
        .map(p => getDaysOverdue(p.dueDate))
    );
    riskScore += Math.min(maxOverdueDays * 0.3, 50);
  }
  
  return {
    loanId: loan.id,
    accountNo: loan.accountNo,
    clientId: loan.clientId,
    clientName: loan.clientName,
    principal: summary.principalDisbursed || 0,
    principalOutstanding: principalOutstanding,
    totalOverdue: totalOverdue,
    interestOutstanding: summary.interestOutstanding || 0,
    feesOutstanding: summary.feeChargesOutstanding || 0,
    penaltiesOutstanding: summary.penaltyChargesOutstanding || 0,
    disbursementDate: timeline.actualDisbursementDate,
    daysSinceDisbursement: daysSinceDisbursement,
    status: loan.status?.value || 'Unknown',
    loanType: loan.loanProductName,
    riskScore: Math.min(Math.round(riskScore), 100)
  };
}

// Process a single loan and determine actions
async function processLoan(loan) {
  const metrics = calculateLoanMetrics(loan);
  
  // Get the oldest overdue installment
  const schedule = loan.repaymentSchedule?.periods || [];
  const overdueInstallments = schedule.filter(p => 
    p.totalOverdue && p.totalOverdue > 0 && p.dueDate
  );
  
  let maxDaysOverdue = 0;
  if (overdueInstallments.length > 0) {
    maxDaysOverdue = Math.max(
      ...overdueInstallments.map(p => getDaysOverdue(p.dueDate))
    );
  }
  
  const actions = determineAction(loan, maxDaysOverdue);
  
  return {
    ...metrics,
    maxDaysOverdue: maxDaysOverdue,
    overdueInstallments: overdueInstallments.length,
    totalInstallments: schedule.filter(p => p.period > 0).length,
    actions: actions,
    requiresAction: actions.length > 0
  };
}

// Record action as a loan note
async function recordLoanNote(loanId, action) {
  try {
    const noteText = `[${action.stage}] ${action.action} - ${action.description}
Priority: ${action.priority}
Days Overdue: ${action.daysOverdue}
Amount Overdue: $${action.amountOverdue.toLocaleString()}
${action.recommendedAction ? 'Recommendation: ' + action.recommendedAction : ''}
Recorded: ${new Date().toLocaleString()}`;

    await api.post(`/loans/${loanId}/notes`, {
      note: noteText,
      locale: 'en',
      dateFormat: 'dd MM yyyy'
    });
    
    return true;
  } catch (error) {
    console.error(`  [WARN] Failed to record note for loan ${loanId}: ${error.message}`);
    return false;
  }
}

// Record delinquency action (if API is available)
async function recordDelinquencyAction(loanId, action) {
  try {
    await api.post(`/loans/${loanId}/delinquency-actions`, {
      action: action.stage,
      startDate: formatDate(new Date()),
      locale: 'en',
      dateFormat: 'dd MM yyyy'
    });
    return true;
  } catch (error) {
    // Delinquency actions API might not be available in all versions
    // This is expected, just log at debug level
    return false;
  }
}

// Record action to client notes as well
async function recordClientNote(clientId, loanAccountNo, action) {
  try {
    const noteText = `Collection Action - Loan ${loanAccountNo}
[${action.stage}] ${action.action}
Priority: ${action.priority} | Days Overdue: ${action.daysOverdue}
Amount: $${action.amountOverdue.toLocaleString()}
Recorded: ${new Date().toLocaleString()}`;

    await api.post(`/clients/${clientId}/notes`, {
      note: noteText,
      locale: 'en',
      dateFormat: 'dd MM yyyy'
    });
    
    return true;
  } catch (error) {
    console.error(`  [WARN] Failed to record client note for client ${clientId}: ${error.message}`);
    return false;
  }
}

// Main function to scan all loans
async function scanLoans(options = {}) {
  const {
    dryRun = false,  // If true, only report actions without writing them
    recordToLoan = true,  // Record notes on loan
    recordToClient = false,  // Also record notes on client
    recordDelinquency = true  // Try to use delinquency actions API
  } = options;

  console.log('='.repeat(80));
  console.log('LOAN ACTION SCANNER - MIFOS BANKING DATA');
  console.log('='.repeat(80));
  console.log(`Date: ${new Date().toLocaleString()}`);
  console.log(`Mode: ${dryRun ? 'DRY RUN (no actions will be recorded)' : 'LIVE (actions will be recorded)'}`);
  console.log('');
  
  try {
    // Test connection
    console.log('[INFO] Testing connection to Mifos...');
    await api.get('/offices');
    console.log('[SUCCESS] Connected to Mifos API');
    console.log('');
    
    // Fetch all loans
    console.log('[INFO] Fetching all loans...');
    const response = await api.get('/loans', {
      params: {
        sqlSearch: '',
        orphansOnly: false,
        associations: 'all'
      }
    });
    
    const loans = response.data.pageItems || response.data;
    console.log(`[SUCCESS] Found ${loans.length} loans`);
    console.log('');
    
    // If we got summary data, fetch full details for each loan
    console.log('[INFO] Analyzing loans and recording actions...');
    const results = [];
    const stats = {
      loansProcessed: 0,
      actionsIdentified: 0,
      loanNotesRecorded: 0,
      clientNotesRecorded: 0,
      delinquencyActionsRecorded: 0,
      errors: 0
    };
    
    for (const loan of loans) {
      try {
        // Fetch full loan details
        const loanDetails = await api.get(`/loans/${loan.id}?associations=repaymentSchedule,transactions`);
        const fullLoan = loanDetails.data;
        
        const result = await processLoan(fullLoan);
        results.push(result);
        stats.loansProcessed++;
        
        // Record actions if not in dry run mode
        if (!dryRun && result.requiresAction) {
          stats.actionsIdentified += result.actions.length;
          
          for (const action of result.actions) {
            // Record loan note
            if (recordToLoan) {
              const success = await recordLoanNote(result.loanId, action);
              if (success) stats.loanNotesRecorded++;
              else stats.errors++;
            }
            
            // Record client note
            if (recordToClient) {
              const success = await recordClientNote(result.clientId, result.accountNo, action);
              if (success) stats.clientNotesRecorded++;
            }
            
            // Record delinquency action
            if (recordDelinquency) {
              const success = await recordDelinquencyAction(result.loanId, action);
              if (success) stats.delinquencyActionsRecorded++;
            }
          }
        }
        
        if (stats.loansProcessed % 50 === 0) {
          console.log(`[PROGRESS] Processed ${stats.loansProcessed}/${loans.length} loans...`);
          if (!dryRun) {
            console.log(`  Actions recorded: ${stats.loanNotesRecorded} loan notes, ${stats.clientNotesRecorded} client notes`);
          }
        }
      } catch (error) {
        console.error(`[ERROR] Failed to process loan ${loan.id}: ${error.message}`);
        stats.errors++;
      }
    }
    
    console.log(`[SUCCESS] Analyzed ${results.length} loans`);
    if (!dryRun) {
      console.log(`[SUCCESS] Recorded ${stats.loanNotesRecorded} loan notes`);
      if (recordToClient) {
        console.log(`[SUCCESS] Recorded ${stats.clientNotesRecorded} client notes`);
      }
      if (stats.delinquencyActionsRecorded > 0) {
        console.log(`[SUCCESS] Recorded ${stats.delinquencyActionsRecorded} delinquency actions`);
      }
      if (stats.errors > 0) {
        console.log(`[WARNING] Encountered ${stats.errors} errors`);
      }
    }
    console.log('');
    
    // Generate statistics
    const reportStats = {
      total: results.length,
      current: results.filter(r => !r.requiresAction).length,
      requiresAction: results.filter(r => r.requiresAction).length,
      byStage: {
        REMINDER: results.filter(r => r.actions.some(a => a.stage === 'REMINDER')).length,
        COLLECTION_CALL: results.filter(r => r.actions.some(a => a.stage === 'COLLECTION_CALL')).length,
        WARNING_LETTER: results.filter(r => r.actions.some(a => a.stage === 'WARNING_LETTER')).length,
        DEMAND_LETTER: results.filter(r => r.actions.some(a => a.stage === 'DEMAND_LETTER')).length,
        PRE_LEGAL: results.filter(r => r.actions.some(a => a.stage === 'PRE_LEGAL')).length,
        LEGAL_ACTION: results.filter(r => r.actions.some(a => a.stage === 'LEGAL_ACTION')).length
      },
      byPriority: {
        LOW: results.filter(r => r.actions.some(a => a.priority === 'LOW')).length,
        MEDIUM: results.filter(r => r.actions.some(a => a.priority === 'MEDIUM')).length,
        HIGH: results.filter(r => r.actions.some(a => a.priority === 'HIGH')).length,
        CRITICAL: results.filter(r => r.actions.some(a => a.priority === 'CRITICAL')).length
      },
      totalAtRisk: results.reduce((sum, r) => sum + r.totalOverdue, 0),
      averageRiskScore: results.reduce((sum, r) => sum + r.riskScore, 0) / results.length,
      actionsRecorded: !dryRun ? {
        loanNotes: stats.loanNotesRecorded,
        clientNotes: stats.clientNotesRecorded,
        delinquencyActions: stats.delinquencyActionsRecorded,
        errors: stats.errors
      } : null
    };
    
    // Display summary
    console.log('='.repeat(80));
    console.log('SUMMARY STATISTICS');
    console.log('='.repeat(80));
    console.log(`Total Loans: ${reportStats.total}`);
    console.log(`Current (No Action Required): ${reportStats.current}`);
    console.log(`Requires Action: ${reportStats.requiresAction}`);
    console.log(`Total Amount at Risk: $${reportStats.totalAtRisk.toLocaleString('en-US', {minimumFractionDigits: 2})}`);
    console.log(`Average Risk Score: ${reportStats.averageRiskScore.toFixed(1)}/100`);
    
    if (!dryRun && reportStats.actionsRecorded) {
      console.log('');
      console.log('Actions Recorded:');
      console.log(`  Loan Notes: ${reportStats.actionsRecorded.loanNotes}`);
      if (recordToClient) {
        console.log(`  Client Notes: ${reportStats.actionsRecorded.clientNotes}`);
      }
      if (reportStats.actionsRecorded.delinquencyActions > 0) {
        console.log(`  Delinquency Actions: ${reportStats.actionsRecorded.delinquencyActions}`);
      }
      if (reportStats.actionsRecorded.errors > 0) {
        console.log(`  Errors: ${reportStats.actionsRecorded.errors}`);
      }
    }
    console.log('');
    
    console.log('Action Stages:');
    console.log(`  Reminder (1-7 days):         ${reportStats.byStage.REMINDER}`);
    console.log(`  Collection Call (8-15 days): ${reportStats.byStage.COLLECTION_CALL}`);
    console.log(`  Warning Letter (16-30 days): ${reportStats.byStage.WARNING_LETTER}`);
    console.log(`  Demand Letter (31-60 days):  ${reportStats.byStage.DEMAND_LETTER}`);
    console.log(`  Pre-Legal (61-90 days):      ${reportStats.byStage.PRE_LEGAL}`);
    console.log(`  Legal Action (90+ days):     ${reportStats.byStage.LEGAL_ACTION}`);
    console.log('');
    
    console.log('Priority Distribution:');
    console.log(`  LOW:      ${reportStats.byPriority.LOW}`);
    console.log(`  MEDIUM:   ${reportStats.byPriority.MEDIUM}`);
    console.log(`  HIGH:     ${reportStats.byPriority.HIGH}`);
    console.log(`  CRITICAL: ${reportStats.byPriority.CRITICAL}`);
    console.log('');
    
    // Display loans requiring action
    const actionRequired = results.filter(r => r.requiresAction);
    
    if (actionRequired.length > 0) {
      console.log('='.repeat(80));
      console.log('LOANS REQUIRING ACTION');
      console.log('='.repeat(80));
      
      // Sort by priority and days overdue
      const priorityOrder = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
      actionRequired.sort((a, b) => {
        const aPriority = Math.max(...a.actions.map(action => priorityOrder[action.priority] || 0));
        const bPriority = Math.max(...b.actions.map(action => priorityOrder[action.priority] || 0));
        
        if (aPriority !== bPriority) {
          return bPriority - aPriority;
        }
        return b.maxDaysOverdue - a.maxDaysOverdue;
      });
      
      // Display top 20 most critical loans
      const displayCount = Math.min(20, actionRequired.length);
      console.log(`Showing ${displayCount} most critical loans:\n`);
      
      for (let i = 0; i < displayCount; i++) {
        const loan = actionRequired[i];
        console.log(`Loan #${loan.accountNo} - ${loan.clientName}`);
        console.log(`  Client ID: ${loan.clientId} | Loan ID: ${loan.loanId}`);
        console.log(`  Product: ${loan.loanType}`);
        console.log(`  Principal: $${loan.principal.toLocaleString()} | Outstanding: $${loan.principalOutstanding.toLocaleString()}`);
        console.log(`  Total Overdue: $${loan.totalOverdue.toLocaleString()} (${loan.maxDaysOverdue} days)`);
        console.log(`  Risk Score: ${loan.riskScore}/100`);
        console.log(`  Status: ${loan.status}`);
        console.log(`  Actions Required:`);
        
        loan.actions.forEach(action => {
          console.log(`    [${action.priority}] ${action.stage}: ${action.action}`);
          console.log(`      → ${action.description}`);
          if (action.recommendedAction) {
            console.log(`      → Recommendation: ${action.recommendedAction}`);
          }
          if (action.estimatedLegalCost) {
            console.log(`      → Est. Legal Cost: $${action.estimatedLegalCost.toLocaleString()}`);
          }
        });
        console.log('');
      }
      
      if (actionRequired.length > displayCount) {
        console.log(`... and ${actionRequired.length - displayCount} more loans requiring action`);
        console.log('');
      }
    }
    
    // Export detailed report to JSON
    const report = {
      generatedAt: new Date().toISOString(),
      mode: dryRun ? 'DRY_RUN' : 'LIVE',
      statistics: reportStats,
      loans: results
    };
    
    const fs = await import('fs');
    const reportPath = './loan-actions-report.json';
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log('='.repeat(80));
    console.log(`[SUCCESS] Detailed report saved to: ${reportPath}`);
    console.log('='.repeat(80));
    
  } catch (error) {
    console.error('\n' + '='.repeat(80));
    console.error('[FATAL ERROR] Loan scanning failed');
    console.error('='.repeat(80));
    if (error.response) {
      console.error('Response Status:', error.response.status);
      console.error('Error:', error.response.data);
    } else {
      console.error('Error:', error.message);
      console.error('Stack:', error.stack);
    }
    process.exit(1);
  }
}

// Parse command line arguments
const args = process.argv.slice(2);
const options = {
  dryRun: args.includes('--dry-run'),
  recordToLoan: !args.includes('--no-loan-notes'),
  recordToClient: args.includes('--client-notes'),
  recordDelinquency: !args.includes('--no-delinquency')
};

// Display usage if --help
if (args.includes('--help') || args.includes('-h')) {
  console.log(`
USAGE: node loan-actions.js [OPTIONS]

OPTIONS:
  --dry-run             Only analyze loans, don't record any actions
  --no-loan-notes       Don't record notes on loans
  --client-notes        Also record notes on clients
  --no-delinquency      Don't attempt to record delinquency actions
  --help, -h            Show this help message

EXAMPLES:
  # Dry run - analyze only, don't write anything
  node loan-actions.js --dry-run

  # Record loan notes only (default)
  node loan-actions.js

  # Record both loan and client notes
  node loan-actions.js --client-notes

  # Full recording with all features
  node loan-actions.js --client-notes
`);
  process.exit(0);
}

console.log('\nOptions:');
console.log(`  Dry Run: ${options.dryRun ? 'YES' : 'NO'}`);
console.log(`  Record Loan Notes: ${options.recordToLoan ? 'YES' : 'NO'}`);
console.log(`  Record Client Notes: ${options.recordToClient ? 'YES' : 'NO'}`);
console.log(`  Record Delinquency Actions: ${options.recordDelinquency ? 'YES' : 'NO'}`);
console.log('');

// Run the scanner
scanLoans(options);
