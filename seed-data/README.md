# Mifos Banking Seed Data & Loan Actions Scanner

This project contains tools for working with Apache Fineract/Mifos banking data:

1. **seed.js** - Generates sample banking data (clients, loans, savings accounts)
2. **loan-actions.js** - Scans loans and recommends actions for defaults and collections

## Prerequisites

- Node.js (v16 or higher)
- Apache Fineract instance running on `https://localhost:8443`
- Default credentials: `mifos/password`

## Installation

```bash
npm install
```

## Usage

### 1. Seed Database with Sample Data

Generate sample clients, loans, and savings accounts with realistic payment histories:

```bash
npm run seed
```

This will create:
- 500 clients with realistic data
- Loans with varying payment behaviors (regular, sometimes-late, stopped-paying)
- Savings accounts with different deposit patterns
- Historical transactions spanning 10 years

### 2. Scan Loans for Actions

Analyze all loans and recommend collection/legal actions based on default status:

```bash
# Dry run - analyze only, don't write to Mifos
npm run scan-loans -- --dry-run

# Record actions to Mifos (loan notes)
npm run scan-loans

# Record to both loan and client notes
npm run scan-loans -- --client-notes
```

#### Command Line Options

| Option | Description |
|--------|-------------|
| `--dry-run` | Only analyze loans without recording any actions to Mifos |
| `--no-loan-notes` | Don't record notes on loan records |
| `--client-notes` | Also record notes on client records |
| `--no-delinquency` | Don't attempt to use delinquency actions API |
| `--help`, `-h` | Display help message |

#### What Gets Recorded to Mifos

The scanner writes collection actions back to Mifos using these APIs:

1. **Loan Notes** (`POST /loans/{loanId}/notes`) - Default
   - Records collection action details as notes on the loan
   - Includes stage, priority, days overdue, amount, and recommendations
   
2. **Client Notes** (`POST /clients/{clientId}/notes`) - Optional with `--client-notes`
   - Records collection actions on the client record
   - Useful for client relationship management
   
3. **Delinquency Actions** (`POST /loans/{loanId}/delinquency-actions`) - Attempted automatically
   - Structured delinquency tracking (if available in your Mifos version)
   - Gracefully skipped if API not available

This will:
- Connect to Mifos and fetch all loans
- Analyze payment history and overdue status
- Categorize loans into action stages
- **Record recommended actions directly in Mifos** as notes
- Generate recommendations for each loan
- Export detailed report to `loan-actions-report.json`

## Loan Action Stages

The scanner categorizes loans into the following stages based on days overdue:

| Stage | Days Overdue | Priority | Action |
|-------|--------------|----------|--------|
| **REMINDER** | 1-7 days | LOW | Send friendly payment reminder via SMS/Email |
| **COLLECTION_CALL** | 8-15 days | MEDIUM | Direct phone call to discuss payment |
| **WARNING_LETTER** | 16-30 days | MEDIUM | Formal warning letter via registered mail |
| **DEMAND_LETTER** | 31-60 days | HIGH | Legal demand letter, engage collection agency |
| **PRE_LEGAL** | 61-90 days | HIGH | Professional collection agency, credit bureau filing |
| **LEGAL_ACTION** | 90+ days | CRITICAL | Initiate lawsuit, asset seizure proceedings |

## Recorded Action Format

When actions are recorded to Mifos, they appear as notes with this format:

```
[LEGAL_ACTION] Initiate legal proceedings - File lawsuit for loan recovery
Priority: CRITICAL
Days Overdue: 95
Amount Overdue: $5,000.00
Recommendation: File civil suit, seek judgment and asset seizure
Recorded: 2/11/2026, 10:30:15 AM
```

These notes are visible in the Mifos UI under:
- **Loan Notes**: Loans > [Loan Account] > Notes tab
- **Client Notes**: Clients > [Client Name] > Notes tab

This provides a complete audit trail of all collection actions taken.

## Output Report

The `loan-actions-report.json` file contains:

```json
{
  "generatedAt": "2026-02-11T...",
  "mode": "LIVE",
  "statistics": {
    "total": 350,
    "requiresAction": 87,
    "byStage": { ... },
    "byPriority": { ... },
    "totalAtRisk": 1234567.89,
    "averageRiskScore": 23.4,
    "actionsRecorded": {
      "loanNotes": 87,
      "clientNotes": 87,
      "delinquencyActions": 45,
      "errors": 0
    }
  },
  "loans": [
    {
      "loanId": 123,
      "accountNo": "000000123",
      "clientName": "John Doe",
      "principal": 50000,
      "totalOverdue": 5000,
      "maxDaysOverdue": 95,
      "riskScore": 68,
      "actions": [
        {
          "stage": "LEGAL_ACTION",
          "action": "Initiate legal proceedings",
          "priority": "CRITICAL",
          "description": "File lawsuit for loan recovery",
          "recommendedAction": "File civil suit, seek judgment and asset seizure",
          "estimatedLegalCost": 2000
        }
      ]
    }
  ]
}
```

## Risk Scoring

Each loan receives a risk score (0-100) based on:
- Percentage of amount overdue
- Number of days overdue
- Payment history patterns

Higher scores indicate greater default risk and urgency for action.

## Mifos/Fineract APIs Used

The loan scanner leverages these Mifos/Fineract APIs to record collection actions:

### Notes API
The primary mechanism for recording collection actions.

**Loan Notes:**
```
POST /api/v1/loans/{loanId}/notes
{
  "note": "Collection action details...",
  "locale": "en",
  "dateFormat": "dd MM yyyy"
}
```

**Client Notes:**
```
POST /api/v1/clients/{clientId}/notes
{
  "note": "Client collection action...",
  "locale": "en",
  "dateFormat": "dd MM yyyy"
}
```

**Supported Resource Types:**
- Loans (`/loans/{id}/notes`)
- Clients (`/clients/{id}/notes`)
- Groups (`/groups/{id}/notes`)
- Loan Transactions (`/loanTransactions/{id}/notes`)
- Savings Accounts (`/savingsaccounts/{id}/notes`)

### Delinquency Actions API (Optional)
Structured tracking for loan delinquency (availability depends on Fineract version).

```
POST /api/v1/loans/{loanId}/delinquency-actions
{
  "action": "LEGAL_ACTION",
  "startDate": "11 02 2026",
  "locale": "en",
  "dateFormat": "dd MM yyyy"
}
```

```
GET /api/v1/loans/{loanId}/delinquency-actions
```

The scanner attempts to use this API but gracefully falls back to notes-only if unavailable.

## Configuration

Edit the CONFIG object in each file to customize:

### seed.js
```javascript
const CONFIG = {
  baseUrl: 'https://localhost:8443/fineract-provider/api/v1',
  username: 'mifos',
  password: 'password',
  tenantId: 'default',
  numberOfClients: 500,
  yearsOfHistory: 10
};
```

### loan-actions.js
```javascript
const CONFIG = {
  baseUrl: 'https://localhost:8443/fineract-provider/api/v1',
  username: 'mifos',
  password: 'password',
  tenantId: 'default'
};
```

## Legal Considerations

The legal action recommendations are guidelines only. Always consult with:
- Legal counsel before initiating lawsuits
- Local regulations regarding collection practices
- Consumer protection laws in your jurisdiction
- Cost-benefit analysis (legal costs vs. recovery potential)

For loans with principal < $5,000, consider small claims court or write-off if legal costs exceed recovery potential.

## Example Output

```
================================================================================
LOAN ACTION SCANNER - MIFOS BANKING DATA
================================================================================
Date: 2/11/2026, 10:30:15 AM
Mode: LIVE (actions will be recorded)

Options:
  Dry Run: NO
  Record Loan Notes: YES
  Record Client Notes: NO
  Record Delinquency Actions: YES

[INFO] Testing connection to Mifos...
[SUCCESS] Connected to Mifos API

[INFO] Fetching all loans...
[SUCCESS] Found 350 loans

[INFO] Analyzing loans and recording actions...
[PROGRESS] Processed 50/350 loans...
  Actions recorded: 12 loan notes, 0 client notes
[PROGRESS] Processed 100/350 loans...
  Actions recorded: 28 loan notes, 0 client notes
...
[SUCCESS] Analyzed 350 loans
[SUCCESS] Recorded 87 loan notes

================================================================================
SUMMARY STATISTICS
================================================================================
Total Loans: 350
Current (No Action Required): 263
Requires Action: 87
Total Amount at Risk: $1,234,567.89
Average Risk Score: 23.4/100

Actions Recorded:
  Loan Notes: 87
  Delinquency Actions: 45
  Errors: 0

Action Stages:
  Reminder (1-7 days):         15
  Collection Call (8-15 days): 12
  Warning Letter (16-30 days): 18
  Demand Letter (31-60 days):  20
  Pre-Legal (61-90 days):      12
  Legal Action (90+ days):     10

Priority Distribution:
  LOW:      15
  MEDIUM:   30
  HIGH:     32
  CRITICAL: 10

================================================================================
[SUCCESS] Detailed report saved to: ./loan-actions-report.json
================================================================================
```

## License

MIT
