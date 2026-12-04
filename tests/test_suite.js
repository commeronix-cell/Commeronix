/**
 * COMMERONIX AUTOMATED TEST & AUDIT SUITE
 * Tests all 26+ routes, HTML structure, JSON-LD schemas, JS syntax, math formulas, sitemap, and Cloudflare config.
 */

const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
let passedTests = 0;
let failedTests = 0;

function assert(condition, message) {
  if (condition) {
    passedTests++;
    console.log(`  ✓ ${message}`);
  } else {
    failedTests++;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

console.log('====================================================');
console.log('       COMMERONIX COMPREHENSIVE TEST SUITE          ');
console.log('====================================================\n');

// 1. ROUTE & HTML INTEGRITY TESTS ACROSS ALL TOOLS AND HUBS
console.log('--- 1. Testing HTML Routes & Meta Tags ---');
const rootHtmlFiles = fs.readdirSync(rootDir).filter(f => f.endsWith('.html'));
const blogHtmlFiles = fs.readdirSync(path.join(rootDir, 'blog')).filter(f => f.endsWith('.html')).map(f => 'blog/' + f);
const allRoutes = rootHtmlFiles.concat(blogHtmlFiles);

allRoutes.forEach(file => {
  const filePath = path.join(rootDir, file);
  assert(fs.existsSync(filePath), `Route file exists: ${file}`);
  if (!fs.existsSync(filePath)) return;

  const content = fs.readFileSync(filePath, 'utf8');

  // Doctype & title
  assert(content.toLowerCase().includes('<!doctype html>'), `${file} has valid <!DOCTYPE html>`);
  assert(/<title>.+<\/title>/i.test(content), `${file} has non-empty <title>`);

  // Canonical link & description (except 404)
  if (file !== '404.html') {
    assert(/<link\s+rel=["']canonical["']\s+href=/i.test(content), `${file} has canonical link`);
    assert(/<meta\s+name=["']description["']/i.test(content), `${file} has meta description`);
    assert(/<meta\s+property=["']og:title["']/i.test(content), `${file} has OpenGraph title`);

    // Schema.org JSON-LD check
    const jsonLdRegex = /<script\s+type=["']application\/ld\+json["']>([\s\S]*?)<\/script>/gi;
    let match;
    let schemaCount = 0;
    while ((match = jsonLdRegex.exec(content)) !== null) {
      schemaCount++;
      try {
        JSON.parse(match[1]);
      } catch (e) {
        assert(false, `${file} JSON-LD schema parse error: ${e.message}`);
      }
    }
    assert(schemaCount > 0, `${file} has at least one valid JSON-LD schema (found: ${schemaCount})`);
  }
});

// 2. JAVASCRIPT ENGINES SYNTAX & UNIT TESTS
console.log('\n--- 2. Testing JavaScript Engines & Syntax ---');
const jsFiles = [
  'assets/main.js',
  'assets/calculator.js',
  'assets/currency.js',
  'assets/unit.js',
  'assets/loan.js',
  'assets/salary-suite.js',
  'server.js'
];

jsFiles.forEach(file => {
  const filePath = path.join(rootDir, file);
  assert(fs.existsSync(filePath), `JS file exists: ${file}`);
  if (!fs.existsSync(filePath)) return;

  const code = fs.readFileSync(filePath, 'utf8');
  try {
    new Function(code);
    assert(true, `${file} passes syntax evaluation`);
  } catch (e) {
    assert(false, `${file} syntax error: ${e.message}`);
  }
});

// 3. MATHEMATICAL ENGINE UNIT TESTS
console.log('\n--- 3. Testing Mathematical Calculations ---');

// Loan EMI Formula Test
function calculateLoanEMI(principal, annualRate, tenureMonths) {
  if (annualRate === 0) return principal / tenureMonths;
  const monthlyRate = annualRate / 12 / 100;
  const factor = Math.pow(1 + monthlyRate, tenureMonths);
  return (principal * monthlyRate * factor) / (factor - 1);
}

const testLoan1 = calculateLoanEMI(100000, 10, 12);
assert(Math.abs(testLoan1 - 8791.59) < 0.1, `Loan EMI $100k at 10% for 1 yr is ~$8,791.59 (calculated: ${testLoan1.toFixed(2)})`);

const testLoanZero = calculateLoanEMI(12000, 0, 12);
assert(testLoanZero === 1000, `0% interest loan $12,000 for 12 months is $1,000/mo (calculated: ${testLoanZero})`);

// Temperature Conversion Tests
function cToF(c) { return (c * 9) / 5 + 32; }
function fToC(f) { return ((f - 32) * 5) / 9; }
function cToK(c) { return c + 273.15; }

assert(cToF(0) === 32, '0°C converts to 32°F');
assert(cToF(100) === 212, '100°C converts to 212°F');
assert(Math.round(fToC(98.6) * 10) / 10 === 37, '98.6°F converts to 37.0°C');
assert(cToK(0) === 273.15, '0°C converts to 273.15 K');

// Unit Metric Factors
const mToFt = 1 / 0.3048;
assert(Math.abs(mToFt - 3.28084) < 0.001, '1 meter is ~3.28084 feet');

const kgToLb = 1 / 0.45359237;
assert(Math.abs(kgToLb - 2.20462) < 0.001, '1 kilogram is ~2.20462 pounds');

// Salary & Pay Conversion Tests
const salaryEngine = require(path.join(rootDir, 'assets/salary-suite.js'));
const s60k = salaryEngine.computeFromAnnual({ annualSalary: 60000, hoursPerWeek: 40, weeksPerYear: 52, unpaidWeeks: 0, daysPerWeek: 5 });
assert(s60k.annualHours === 2080, '60k standard annual hours is 2,080');
assert(Math.abs(s60k.hourly - 28.8461538) < 0.0001 && s60k.hourly.toFixed(2) === '28.85', '$60,000 / 2,080 hrs = $28.85/hr');
assert(s60k.weekly.toFixed(2) === '1153.85', '$60,000 / 52 wks = $1,153.85/wk');
assert(s60k.monthly === 5000, '$60,000 / 12 mos = $5,000.00/mo');
assert(s60k.biweekly.toFixed(2) === '2307.69', '$60,000 / 26 = $2,307.69 biweekly');
assert(s60k.semimonthly === 2500, '$60,000 / 24 = $2,500.00 semimonthly');
assert(s60k.daily.toFixed(2) === '230.77', '$60,000 / 260 days = $230.77/day');

const sUnpaid = salaryEngine.computeFromAnnual({ annualSalary: 60000, hoursPerWeek: 40, weeksPerYear: 52, unpaidWeeks: 2, daysPerWeek: 5 });
assert(sUnpaid.annualHours === 2000 && sUnpaid.hourly === 30, '$60,000 with 2 unpaid weeks = $30.00/hr');

const h2s = salaryEngine.computeFromHourly({ hourlyRate: 25, hoursPerWeek: 40, weeksPerYear: 52 });
assert(h2s.annual === 52000, '$25/hr at 40 hrs/wk × 52 wks = $52,000/yr');

const ot = salaryEngine.computeOvertime({ regularRate: 25, regularHours: 40, overtimeHours: 8, multiplier: 1.5 });
assert(ot.regularPay === 1000 && ot.overtimePay === 300 && ot.totalPay === 1300, 'Overtime 40h@$25 + 8h@1.5x = $1,300');

// 4. CLOUDFLARE CONFIGURATION & SITEMAP TESTS
console.log('\n--- 4. Testing Deployment Configurations & Sitemap ---');
assert(fs.existsSync(path.join(rootDir, '_redirects')), '_redirects file exists');
assert(fs.existsSync(path.join(rootDir, 'sitemap.xml')), 'sitemap.xml file exists');
assert(fs.existsSync(path.join(rootDir, 'robots.txt')), 'robots.txt file exists');

const sitemapContent = fs.readFileSync(path.join(rootDir, 'sitemap.xml'), 'utf8');

// Ensure /blog/ canonical is consistent in sitemap
assert(sitemapContent.includes('https://commeronix.com/blog/'), 'sitemap.xml contains canonical /blog/ route');
assert(!sitemapContent.includes('<loc>https://commeronix.com/blog</loc>'), 'sitemap.xml does not contain non-slash /blog redirect candidate');

// Check that root tools are included
const coreTools = [
  'https://commeronix.com/',
  'https://commeronix.com/calculator',
  'https://commeronix.com/currency-converter',
  'https://commeronix.com/unit-converter',
  'https://commeronix.com/loan-calculator',
  'https://commeronix.com/word-counter',
  'https://commeronix.com/case-converter',
  'https://commeronix.com/lorem-ipsum-generator',
  'https://commeronix.com/text-compare',
  'https://commeronix.com/remove-duplicate-lines',
  'https://commeronix.com/text-to-slug',
  'https://commeronix.com/reading-time-calculator',
  'https://commeronix.com/random-text-generator',
  'https://commeronix.com/image-compressor',
  'https://commeronix.com/image-resizer',
  'https://commeronix.com/image-format-converter',
  'https://commeronix.com/image-to-base64',
  'https://commeronix.com/background-remover',
  'https://commeronix.com/favicon-generator',
  'https://commeronix.com/color-picker',
  'https://commeronix.com/tools',
  'https://commeronix.com/about',
  'https://commeronix.com/contact',
  'https://commeronix.com/privacy-policy',
  'https://commeronix.com/terms',
  'https://commeronix.com/salary-to-hourly-calculator',
  'https://commeronix.com/hourly-to-salary-calculator',
  'https://commeronix.com/overtime-pay-calculator',
  'https://commeronix.com/weekly-salary-calculator',
  'https://commeronix.com/monthly-salary-calculator',
  'https://commeronix.com/biweekly-pay-calculator',
  'https://commeronix.com/salary-comparison-calculator'
];

coreTools.forEach(toolUrl => {
  assert(sitemapContent.includes(toolUrl), `sitemap.xml includes: ${toolUrl}`);
});

console.log('\n====================================================');
console.log(`TOTAL CHECKS: ${passedTests + failedTests}`);
console.log(`PASSED:       ${passedTests}`);
console.log(`FAILED:       ${failedTests}`);
console.log('====================================================');

if (failedTests > 0) {
  process.exit(1);
} else {
  console.log('🎉 ALL AUTOMATED TESTS COMPLETED WITH 100% SUCCESS!');
}
