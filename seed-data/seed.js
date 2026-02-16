#!/usr/bin/env node

import axios from 'axios';
import https from 'https';

// Configuration
const CONFIG = {
  baseUrl: 'https://localhost:8443/fineract-provider/api/v1',
  username: 'mifos',
  password: 'password',
  tenantId: 'default',
  numberOfClients: 500,
  yearsOfHistory: 10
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
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomFloat(min, max, decimals = 2) {
  return parseFloat((Math.random() * (max - min) + min).toFixed(decimals));
}

function randomDate(startDate, endDate) {
  return new Date(startDate.getTime() + Math.random() * (endDate.getTime() - startDate.getTime()));
}

function formatDate(date) {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

function randomElement(array) {
  return array[Math.floor(Math.random() * array.length)];
}

// Generate random loan amount with proper increments
function randomLoanAmount(min, max, increment) {
  const steps = Math.floor((max - min) / increment);
  const randomStep = Math.floor(Math.random() * (steps + 1));
  return min + (randomStep * increment);
}

// Error handling wrapper
async function executeWithErrorHandling(description, fn) {
  try {
    console.log(`\n[INFO] ${description}...`);
    const result = await fn();
    console.log(`[SUCCESS] ${description}`);
    return result;
  } catch (error) {
    console.error(`\n[ERROR] Failed: ${description}`);
    if (error.response) {
      console.error('Response Status:', error.response.status);
      if (error.response.data) {
        console.error('Error:', error.response.data.defaultUserMessage || error.response.data.developerMessage);
        if (error.response.data.errors && error.response.data.errors.length > 0) {
          console.error('Details:');
          error.response.data.errors.forEach((err, idx) => {
            console.error(`  ${idx + 1}. ${err.defaultUserMessage || err.developerMessage}`);
            if (err.parameterName) console.error(`     Parameter: ${err.parameterName}`);
          });
        }
      }
    } else {
      console.error('Error:', error.message);
    }
    throw error; // Re-throw to abort
  }
}

// Helper function to find or create loan product
async function findOrCreateLoanProduct(shortName, payload, productInfo) {
  try {
    // Try to find existing product
    const allProducts = await api.get('/loanproducts');
    const existing = allProducts.data.find(p => p.shortName === shortName);
    if (existing) {
      console.log(`  [INFO] Found existing loan product: ${shortName} (ID: ${existing.id})`);
      return existing.id;
    }
  } catch (error) {
    // If error fetching, try to create anyway
  }
  
  // Try to create new product
  try {
    const response = await api.post('/loanproducts', payload);
    return response.data.resourceId;
  } catch (error) {
    // If creation fails, try to find it again (might have been created by another process)
    try {
      const allProducts = await api.get('/loanproducts');
      const existing = allProducts.data.find(p => p.shortName === shortName);
      if (existing) {
        console.log(`  [INFO] Found existing loan product after creation failure: ${shortName} (ID: ${existing.id})`);
        return existing.id;
      }
    } catch (e) {
      // Re-throw original error
    }
    throw error;
  }
}

// Helper function to find or create savings product
async function findOrCreateSavingsProduct(shortName, payload, productInfo) {
  console.log(`  [DEBUG] Looking for savings product with shortName: ${shortName}`);
  try {
    // Try to find existing product
    const allProducts = await api.get('/savingsproducts');
    console.log(`  [DEBUG] Found ${allProducts.data.length} savings products`);
    const existing = allProducts.data.find(p => p.shortName === shortName);
    if (existing) {
      console.log(`  [INFO] Found existing savings product: ${shortName} (ID: ${existing.id})`);
      return existing.id;
    }
    console.log(`  [DEBUG] Product ${shortName} not found in existing products, will try to create`);
  } catch (error) {
    console.log(`  [DEBUG] Error fetching products: ${error.message}`);
    // If error fetching, try to create anyway
  }
  
  // Try to create new product
  console.log(`  [DEBUG] Attempting to create savings product ${shortName}`);
  try {
    const response = await api.post('/savingsproducts', payload);
    console.log(`  [DEBUG] Successfully created product ${shortName}`);
    return response.data.resourceId;
  } catch (error) {
    console.log(`  [DEBUG] Creation failed: ${error.message}`);
    // If creation fails, try to find it again (might have been created by another process)
    try {
      const allProducts = await api.get('/savingsproducts');
      const existing = allProducts.data.find(p => p.shortName === shortName);
      if (existing) {
        console.log(`  [INFO] Found existing savings product after creation failure: ${shortName} (ID: ${existing.id})`);
        return existing.id;
      }
    } catch (e) {
      console.log(`  [DEBUG] Re-fetch also failed: ${e.message}`);
      // Re-throw original error
    }
    throw error;
  }
}

// Create Loan Products
async function createLoanProducts() {
  const products = [];
  
  // Speedy Loan (< 3 years)
  const speedyLoan = await executeWithErrorHandling(
    'Finding or Creating Speedy Loan Product',
    async () => {
      const payload = {
        name: 'Speedy Personal Loan',
        shortName: 'SPL',
        description: 'Short-term personal loan with quick approval',
        fundId: null,
        includeInBorrowerCycle: false,
        useBorrowerCycle: false,
        startDate: '01 01 2014',
        closeDate: null,
        currencyCode: 'USD',
        digitsAfterDecimal: 2,
        inMultiplesOf: 0,
        installmentAmountInMultiplesOf: 1,
        principal: 5000,
        minPrincipal: 1000,
        maxPrincipal: 10000,
        numberOfRepayments: 24,
        minNumberOfRepayments: 6,
        maxNumberOfRepayments: 36,
        isLinkedToFloatingInterestRates: false,
        interestRatePerPeriod: 17.5,
        minInterestRatePerPeriod: 10,
        maxInterestRatePerPeriod: 25,
        interestRateFrequencyType: 3,
        repaymentEvery: 1,
        repaymentFrequencyType: 2,
        amortizationType: 1,
        interestType: 0,
        interestCalculationPeriodType: 1,
        transactionProcessingStrategyCode: 'mifos-standard-strategy',
        daysInYearType: 1,
        daysInMonthType: 1,
        canDefineInstallmentAmount: false,
        graceOnArrearsAgeing: 3,
        overdueDaysForNPA: 90,
        accountMovesOutOfNPAOnlyOnArrearsCompletion: false,
        principalThresholdForLastInstallment: 50,
        allowVariableInstallments: false,
        canUseForTopup: false,
        isInterestRecalculationEnabled: false,
        holdGuaranteeFunds: false,
        multiDisburseLoan: false,
        allowAttributeOverrides: {
          amortizationType: true,
          interestType: true,
          transactionProcessingStrategyCode: true,
          interestCalculationPeriodType: true,
          inArrearsTolerance: true,
          repaymentEvery: true,
          graceOnPrincipalAndInterestPayment: true,
          graceOnArrearsAgeing: true
        },
        locale: 'en',
        dateFormat: 'dd MM yyyy',
        accountingRule: 1,
        charges: []
      };
      
      return await findOrCreateLoanProduct('SPL', payload);
    }
  );
  products.push({ id: speedyLoan, name: 'Speedy Personal Loan', maxTerm: 36 });
  
  // Long-term Loan (> 3 years)
  const longLoan = await executeWithErrorHandling(
    'Finding or Creating Long-term Loan Product',
    async () => {
      const payload = {
        name: 'Long-term Development Loan',
        shortName: 'LDL',
        description: 'Long-term loan for major investments',
        fundId: null,
        includeInBorrowerCycle: false,
        useBorrowerCycle: false,
        startDate: '01 01 2014',
        closeDate: null,
        currencyCode: 'USD',
        digitsAfterDecimal: 2,
        inMultiplesOf: 0,
        installmentAmountInMultiplesOf: 1,
        principal: 50000,
        minPrincipal: 10000,
        maxPrincipal: 100000,
        numberOfRepayments: 60,
        minNumberOfRepayments: 37,
        maxNumberOfRepayments: 100,
        isLinkedToFloatingInterestRates: false,
        interestRatePerPeriod: 25,
        minInterestRatePerPeriod: 15,
        maxInterestRatePerPeriod: 35,
        interestRateFrequencyType: 3,
        repaymentEvery: 1,
        repaymentFrequencyType: 2,
        amortizationType: 1,
        interestType: 0,
        interestCalculationPeriodType: 1,
        transactionProcessingStrategyCode: 'mifos-standard-strategy',
        daysInYearType: 1,
        daysInMonthType: 1,
        canDefineInstallmentAmount: false,
        graceOnArrearsAgeing: 3,
        overdueDaysForNPA: 90,
        accountMovesOutOfNPAOnlyOnArrearsCompletion: false,
        principalThresholdForLastInstallment: 50,
        allowVariableInstallments: false,
        canUseForTopup: false,
        isInterestRecalculationEnabled: false,
        holdGuaranteeFunds: false,
        multiDisburseLoan: false,
        allowAttributeOverrides: {
          amortizationType: true,
          interestType: true,
          transactionProcessingStrategyCode: true,
          interestCalculationPeriodType: true,
          inArrearsTolerance: true,
          repaymentEvery: true,
          graceOnPrincipalAndInterestPayment: true,
          graceOnArrearsAgeing: true
        },
        locale: 'en',
        dateFormat: 'dd MM yyyy',
        accountingRule: 1,
        charges: []
      };
      
      return await findOrCreateLoanProduct('LDL', payload);
    }
  );
  products.push({ id: longLoan, name: 'Long-term Development Loan', maxTerm: 120 });
  
  return products;
}

// Create Savings Products
async function createSavingsProducts() {
  const products = [];
  
  // Fixed Deposit (cannot break until end)
  const fixedDeposit = await executeWithErrorHandling(
    'Finding or Creating Fixed Deposit Product',
    async () => {
      const payload = {
        name: 'Fixed Term Deposit',
        shortName: 'FTD',
        description: 'Fixed deposit with penalty-free withdrawal only at maturity',
        currencyCode: 'USD',
        digitsAfterDecimal: 2,
        inMultiplesOf: 0,
        locale: 'en',
        nominalAnnualInterestRate: 6.5,
        interestCompoundingPeriodType: 4,
        interestPostingPeriodType: 4,
        interestCalculationType: 1,
        interestCalculationDaysInYearType: 365,
        minRequiredOpeningBalance: 1000,
        lockinPeriodFrequency: 12,
        lockinPeriodFrequencyType: 2,
        withdrawalFeeForTransfers: false,
        allowOverdraft: false,
        enforceMinRequiredBalance: false,
        withHoldTax: false,
        accountingRule: 1
      };
      
      return await findOrCreateSavingsProduct('FTD', payload);
    }
  );
  products.push({ 
    id: fixedDeposit, 
    name: 'Fixed Term Deposit', 
    type: 'fixed',
    rate: 6.5,
    lockInMonths: 12 
  });
  
  // Quarterly Flexible (can break every 3 months)
  const quarterlyFlexible = await executeWithErrorHandling(
    'Finding or Creating Quarterly Flexible Savings Product',
    async () => {
      const payload = {
        name: 'Quarterly Flexible Savings',
        shortName: 'QFS',
        description: 'Savings with withdrawal allowed every 3 months',
        currencyCode: 'USD',
        digitsAfterDecimal: 2,
        inMultiplesOf: 0,
        locale: 'en',
        nominalAnnualInterestRate: 4.5,
        interestCompoundingPeriodType: 4,
        interestPostingPeriodType: 4,
        interestCalculationType: 1,
        interestCalculationDaysInYearType: 365,
        minRequiredOpeningBalance: 500,
        lockinPeriodFrequency: 3,
        lockinPeriodFrequencyType: 2,
        withdrawalFeeForTransfers: false,
        allowOverdraft: false,
        enforceMinRequiredBalance: false,
        withHoldTax: false,
        accountingRule: 1
      };
      
      return await findOrCreateSavingsProduct('QFS', payload);
    }
  );
  products.push({ 
    id: quarterlyFlexible, 
    name: 'Quarterly Flexible Savings', 
    type: 'quarterly',
    rate: 4.5,
    lockInMonths: 3 
  });
  
  // Fully Flexible (no lock-in)
  const fullyFlexible = await executeWithErrorHandling(
    'Finding or Creating Fully Flexible Savings Product',
    async () => {
      const payload = {
        name: 'Fully Flexible Savings',
        shortName: 'FFS',
        description: 'Savings with anytime withdrawal',
        currencyCode: 'USD',
        digitsAfterDecimal: 2,
        inMultiplesOf: 0,
        locale: 'en',
        nominalAnnualInterestRate: 3.0,
        interestCompoundingPeriodType: 4,
        interestPostingPeriodType: 4,
        interestCalculationType: 1,
        interestCalculationDaysInYearType: 365,
        minRequiredOpeningBalance: 100,
        lockinPeriodFrequency: 0,
        lockinPeriodFrequencyType: 0,
        withdrawalFeeForTransfers: false,
        allowOverdraft: false,
        enforceMinRequiredBalance: false,
        withHoldTax: false,
        accountingRule: 1
      };
      
      return await findOrCreateSavingsProduct('FFS', payload);
    }
  );
  products.push({ 
    id: fullyFlexible, 
    name: 'Fully Flexible Savings', 
    type: 'flexible',
    rate: 3.0,
    lockInMonths: 0 
  });
  
  return products;
}

// Create a client
async function createClient(index) {
  const firstNames = ['John', 'Jane', 'Michael', 'Sarah', 'David', 'Emma', 'Robert', 'Emily', 
                      'William', 'Sophia', 'James', 'Olivia', 'Daniel', 'Ava', 'Matthew'];
  const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 
                     'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez'];
  
  const firstName = randomElement(firstNames);
  const lastName = randomElement(lastNames);
  const dateOfBirth = randomDate(new Date(1950, 0, 1), new Date(1995, 11, 31));
  
  const payload = {
    officeId: 1,
    legalFormId: 1,
    firstname: firstName,
    lastname: `${lastName}-${index}`,
    externalId: `CLIENT-${String(index).padStart(5, '0')}`,
    dateFormat: 'dd MM yyyy',
    locale: 'en',
    active: true,
    activationDate: '01 01 2014',
    dateOfBirth: formatDate(dateOfBirth),
    mobileNo: `555${String(randomInt(1000000, 9999999))}`
  };
  
  const response = await api.post('/clients', payload);
  return {
    id: response.data.resourceId,
    name: `${firstName} ${lastName}-${index}`,
    externalId: payload.externalId
  };
}

// Create loan for client
async function createLoan(clientId, loanProduct, startDate) {
  // Use proper increments: 500 for small loans, 5000 for large loans
  const isSpeedy = loanProduct.name.includes('Speedy');
  const principal = randomLoanAmount(
    isSpeedy ? 1000 : 10000,
    isSpeedy ? 10000 : 100000,
    isSpeedy ? 500 : 5000
  );
  
  const numberOfRepayments = randomInt(
    isSpeedy ? 6 : 37,
    isSpeedy ? 36 : 100
  );
  
  const payload = {
    dateFormat: 'dd MM yyyy',
    locale: 'en',
    clientId: clientId,
    productId: loanProduct.id,
    loanType: 'individual',
    principal: principal,
    loanTermFrequency: numberOfRepayments,
    loanTermFrequencyType: 2,
    numberOfRepayments: numberOfRepayments,
    repaymentEvery: 1,
    repaymentFrequencyType: 2,
    interestRatePerPeriod: randomFloat(
      isSpeedy ? 10 : 15,
      isSpeedy ? 25 : 35
    ),
    amortizationType: 1,
    interestType: 0,
    interestCalculationPeriodType: 1,
    transactionProcessingStrategyCode: 'mifos-standard-strategy',
    expectedDisbursementDate: formatDate(startDate),
    submittedOnDate: formatDate(startDate)
  };
  
  const createResponse = await api.post('/loans', payload);
  const loanId = createResponse.data.resourceId;
  
  // Approve loan
  await api.post(`/loans/${loanId}?command=approve`, {
    approvedOnDate: formatDate(startDate),
    locale: 'en',
    dateFormat: 'dd MM yyyy'
  });
  
  // Disburse loan
  await api.post(`/loans/${loanId}?command=disburse`, {
    actualDisbursementDate: formatDate(startDate),
    locale: 'en',
    dateFormat: 'dd MM yyyy'
  });
  
  return { loanId, principal, numberOfRepayments, startDate };
}

// Create savings account for client
async function createSavingsAccount(clientId, savingsProduct, startDate) {
  const nominalAnnualInterestRate = savingsProduct.rate;
  
  const payload = {
    clientId: clientId,
    productId: savingsProduct.id,
    submittedOnDate: formatDate(startDate),
    locale: 'en',
    dateFormat: 'dd MM yyyy',
    nominalAnnualInterestRate: nominalAnnualInterestRate
  };
  
  const createResponse = await api.post('/savingsaccounts', payload);
  const savingsId = createResponse.data.resourceId;
  
  // Approve savings
  await api.post(`/savingsaccounts/${savingsId}?command=approve`, {
    approvedOnDate: formatDate(startDate),
    locale: 'en',
    dateFormat: 'dd MM yyyy'
  });
  
  // Activate savings
  await api.post(`/savingsaccounts/${savingsId}?command=activate`, {
    activatedOnDate: formatDate(startDate),
    locale: 'en',
    dateFormat: 'dd MM yyyy'
  });
  
  return { savingsId, productType: savingsProduct.type, startDate };
}

// Generate loan repayment history
async function generateLoanHistory(loanId, loanInfo) {
  // Get loan schedule
  const loanDetails = await api.get(`/loans/${loanId}?associations=all`);
  const schedule = loanDetails.data.repaymentSchedule.periods.filter(p => p.period > 0); // Exclude period 0 (disbursement)
  
  // Determine payment behavior
  const behaviorType = randomElement(['regular', 'regular', 'regular', 'sometimes-late', 
                                     'sometimes-late', 'stopped-paying']);
  
  for (let i = 0; i < schedule.length; i++) {
    const installment = schedule[i];
    const dueDate = new Date(installment.dueDate);
    
    if (dueDate > new Date()) break; // Don't create future payments
    
    let shouldPay = true;
    let paymentDate = dueDate;
    let paymentAmount = installment.totalDueForPeriod;
    
    switch (behaviorType) {
      case 'regular':
        // Pay on time or slightly early
        paymentDate = new Date(dueDate.getTime() - randomInt(0, 5) * 24 * 60 * 60 * 1000);
        break;
        
      case 'sometimes-late':
        // 30% chance of late payment
        if (Math.random() < 0.3) {
          paymentDate = new Date(dueDate.getTime() + randomInt(1, 15) * 24 * 60 * 60 * 1000);
        }
        break;
        
      case 'stopped-paying':
        // Stop paying after 40-70% of term
        const stopPoint = randomInt(40, 70) / 100;
        if (i > schedule.length * stopPoint) {
          shouldPay = false;
        } else if (Math.random() < 0.2) {
          // Occasional late payment before stopping
          paymentDate = new Date(dueDate.getTime() + randomInt(1, 10) * 24 * 60 * 60 * 1000);
        }
        break;
    }
    
    if (shouldPay && paymentDate <= new Date() && paymentAmount > 0) {
      try {
        await api.post(`/loans/${loanId}/transactions?command=repayment`, {
          transactionDate: formatDate(paymentDate),
          transactionAmount: paymentAmount,
          locale: 'en',
          dateFormat: 'dd MM yyyy'
        });
      } catch (error) {
        // Continue on payment errors (might be schedule conflicts)
        if (error.response?.data) {
          const errMsg = error.response.data.defaultUserMessage || error.response.data.developerMessage;
          console.log(`  [WARN] Could not create payment for loan ${loanId}, installment ${i + 1}: ${errMsg}`);
          if (error.response.data.errors && error.response.data.errors.length > 0) {
            error.response.data.errors.forEach((err, idx) => {
              console.log(`         ${idx + 1}. ${err.defaultUserMessage || err.developerMessage}`);
              if (err.parameterName) console.log(`            Parameter: ${err.parameterName}`);
            });
          }
        } else {
          console.log(`  [WARN] Could not create payment for loan ${loanId}, installment ${i + 1}: ${error.message}`);
        }
      }
    }
  }
  
  return behaviorType;
}

// Generate savings deposit and withdrawal history
async function generateSavingsHistory(savingsId, savingsInfo) {
  const startDate = new Date(savingsInfo.startDate);
  const endDate = new Date();
  const monthsDiff = (endDate.getFullYear() - startDate.getFullYear()) * 12 + 
                     (endDate.getMonth() - startDate.getMonth());
  
  // Determine deposit pattern
  const depositPattern = randomElement(['one-time', 'regular', 'irregular']);
  let balance = 0;
  
  switch (depositPattern) {
    case 'one-time':
      // Single large deposit at start
      const amount = randomFloat(5000, 50000, 2);
      await api.post(`/savingsaccounts/${savingsId}/transactions?command=deposit`, {
        transactionDate: formatDate(startDate),
        transactionAmount: amount,
        locale: 'en',
        dateFormat: 'dd MM yyyy',
        paymentTypeId: 1
      });
      balance = amount;
      break;
      
    case 'regular':
      // Regular monthly deposits
      const monthlyAmount = randomFloat(200, 2000, 2);
      for (let month = 0; month < monthsDiff; month++) {
        const depositDate = new Date(startDate);
        depositDate.setMonth(depositDate.getMonth() + month);
        
        if (depositDate > new Date()) break;
        
        await api.post(`/savingsaccounts/${savingsId}/transactions?command=deposit`, {
          transactionDate: formatDate(depositDate),
          transactionAmount: monthlyAmount,
          locale: 'en',
          dateFormat: 'dd MM yyyy',
          paymentTypeId: 1
        });
        balance += monthlyAmount;
      }
      break;
      
    case 'irregular':
      // Irregular deposits (20-40% of months)
      const depositMonths = Math.floor(monthsDiff * randomFloat(0.2, 0.4));
      for (let i = 0; i < depositMonths; i++) {
        const randomMonth = randomInt(0, monthsDiff - 1);
        const depositDate = new Date(startDate);
        depositDate.setMonth(depositDate.getMonth() + randomMonth);
        depositDate.setDate(randomInt(1, 28));
        
        if (depositDate > new Date()) continue;
        
        const irregularAmount = randomFloat(100, 5000, 2);
        try {
          await api.post(`/savingsaccounts/${savingsId}/transactions?command=deposit`, {
            transactionDate: formatDate(depositDate),
            transactionAmount: irregularAmount,
            locale: 'en',
            dateFormat: 'dd MM yyyy',
            paymentTypeId: 1
          });
          balance += irregularAmount;
        } catch (error) {
          // Continue on error
        }
      }
      break;
  }
  
  // Generate withdrawals (20-30% chance per relevant period)
  if (balance > 1000) {
    const withdrawalCount = randomInt(1, Math.min(5, Math.floor(monthsDiff / 6)));
    for (let i = 0; i < withdrawalCount; i++) {
      const withdrawalMonth = randomInt(
        savingsInfo.productType === 'fixed' ? 12 : 
        savingsInfo.productType === 'quarterly' ? 3 : 0,
        monthsDiff - 1
      );
      
      const withdrawalDate = new Date(startDate);
      withdrawalDate.setMonth(withdrawalDate.getMonth() + withdrawalMonth);
      withdrawalDate.setDate(randomInt(1, 28));
      
      if (withdrawalDate > new Date()) continue;
      
      const withdrawAmount = Math.min(
        randomFloat(500, balance * 0.3, 2),
        balance - 100
      );
      
      if (withdrawAmount > 0) {
        try {
          await api.post(`/savingsaccounts/${savingsId}/transactions?command=withdrawal`, {
            transactionDate: formatDate(withdrawalDate),
            transactionAmount: withdrawAmount,
            locale: 'en',
            dateFormat: 'dd MM yyyy',
            paymentTypeId: 1
          });
          balance -= withdrawAmount;
        } catch (error) {
          // Continue on error (might be lock-in period violation)
        }
      }
    }
  }
  
  return depositPattern;
}

// Main execution
async function main() {
  console.log('='.repeat(60));
  console.log('FINERACT DATA SEEDING SCRIPT');
  console.log('='.repeat(60));
  console.log(`Target: ${CONFIG.baseUrl}`);
  console.log(`Clients to create: ${CONFIG.numberOfClients}`);
  console.log(`History period: ${CONFIG.yearsOfHistory} years`);
  console.log('='.repeat(60));
  
  try {
    // Test connection
    await executeWithErrorHandling('Testing Fineract connection', async () => {
      await api.get('/offices');
    });
    
    // Create products
    console.log('\n' + '='.repeat(60));
    console.log('CREATING PRODUCTS');
    console.log('='.repeat(60));
    
    const loanProducts = await createLoanProducts();
    const savingsProducts = await createSavingsProducts();
    
    console.log(`\nCreated ${loanProducts.length} loan products:`);
    loanProducts.forEach(p => console.log(`  - ${p.name} (ID: ${p.id})`));
    
    console.log(`\nCreated ${savingsProducts.length} savings products:`);
    savingsProducts.forEach(p => console.log(`  - ${p.name} (ID: ${p.id}, Rate: ${p.rate}%)`));
    
    // Create clients and accounts
    console.log('\n' + '='.repeat(60));
    console.log('CREATING CLIENTS AND ACCOUNTS');
    console.log('='.repeat(60));
    
    const startHistoryDate = new Date();
    startHistoryDate.setFullYear(startHistoryDate.getFullYear() - CONFIG.yearsOfHistory);
    
    const stats = {
      clients: 0,
      loans: 0,
      savings: 0,
      loanBehavior: { regular: 0, 'sometimes-late': 0, 'stopped-paying': 0 },
      savingsPattern: { 'one-time': 0, regular: 0, irregular: 0 }
    };
    
    for (let i = 1; i <= CONFIG.numberOfClients; i++) {
      try {
        // Try to create client, skip if already exists
        let client;
        try {
          client = await createClient(i);
          stats.clients++;
        } catch (error) {
          if (error.response?.status === 403 && error.response?.data?.errors?.[0]?.userMessageGlobalisationCode === 'error.msg.client.duplicate.externalId') {
            console.log(`\n[INFO] Client ${i} already exists, skipping...`);
            if (i % 10 === 0) {
              console.log(`[PROGRESS] Processed ${i}/${CONFIG.numberOfClients} clients...`);
            }
            continue;
          }
          throw error;
        }
        
        // Determine what products this client should have
        let hasLoan = Math.random() < 0.7; // 70% have loans
        let hasSavings = Math.random() < 0.8; // 80% have savings
        
        if (!hasLoan && !hasSavings) {
          // Ensure at least one product
          if (Math.random() < 0.5) {
            hasLoan = true;
          } else {
            hasSavings = true;
          }
        }
        
        const accountStartDate = randomDate(startHistoryDate, new Date());
        
        // Create loan
        if (hasLoan) {
          const loanProduct = randomElement(loanProducts);
          const loanInfo = await createLoan(client.id, loanProduct, accountStartDate);
          stats.loans++;
          
          // Generate history
          const behavior = await generateLoanHistory(loanInfo.loanId, loanInfo);
          stats.loanBehavior[behavior]++;
        }
        
        // Create savings
        if (hasSavings) {
          const savingsProduct = randomElement(savingsProducts);
          const savingsInfo = await createSavingsAccount(client.id, savingsProduct, accountStartDate);
          stats.savings++;
          
          // Generate history
          const pattern = await generateSavingsHistory(savingsInfo.savingsId, savingsInfo);
          stats.savingsPattern[pattern]++;
        }
        
        // Progress update
        if (i % 10 === 0) {
          console.log(`\n[PROGRESS] Created ${i}/${CONFIG.numberOfClients} clients...`);
          console.log(`  Loans: ${stats.loans}, Savings: ${stats.savings}`);
        }
        
      } catch (error) {
        console.error(`\n[ERROR] Failed to process client ${i}`);
        if (error.response) {
          console.error('Response Status:', error.response.status);
          if (error.response.data) {
            console.error('Error:', error.response.data.defaultUserMessage || error.response.data.developerMessage);
            if (error.response.data.errors && error.response.data.errors.length > 0) {
              console.error('Details:');
              error.response.data.errors.forEach((err, idx) => {
                console.error(`  ${idx + 1}. ${err.defaultUserMessage || err.developerMessage}`);
                if (err.parameterName) console.error(`     Parameter: ${err.parameterName}`);
              });
            }
          }
        } else {
          console.error('Error:', error.message);
          console.error('Stack:', error.stack);
        }
        throw error; // Abort on error
      }
    }
    
    // Final summary
    console.log('\n' + '='.repeat(60));
    console.log('SEEDING COMPLETED SUCCESSFULLY');
    console.log('='.repeat(60));
    console.log(`\nClients created: ${stats.clients}`);
    console.log(`Loans created: ${stats.loans}`);
    console.log(`Savings accounts created: ${stats.savings}`);
    console.log(`\nLoan payment behaviors:`);
    console.log(`  - Regular payers: ${stats.loanBehavior.regular}`);
    console.log(`  - Sometimes late: ${stats.loanBehavior['sometimes-late']}`);
    console.log(`  - Stopped paying: ${stats.loanBehavior['stopped-paying']}`);
    console.log(`\nSavings deposit patterns:`);
    console.log(`  - One-time deposit: ${stats.savingsPattern['one-time']}`);
    console.log(`  - Regular deposits: ${stats.savingsPattern.regular}`);
    console.log(`  - Irregular deposits: ${stats.savingsPattern.irregular}`);
    console.log('\n' + '='.repeat(60));
    
  } catch (error) {
    console.error('\n' + '='.repeat(60));
    console.error('SEEDING FAILED - ABORTING');
    console.error('='.repeat(60));
    process.exit(1);
  }
}

// Run the script
main();
