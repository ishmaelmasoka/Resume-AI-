const fs = require('fs');

console.log('\n========================================');
console.log('📊 CHECKING YOUR DATASET');
console.log('========================================\n');

const csvFile = 'resume_data_for_ranking.csv';

if (!fs.existsSync(csvFile)) {
    console.log(`❌ File not found: ${csvFile}`);
    console.log('Make sure the file is in the current directory:');
    console.log(`   ${__dirname}\\${csvFile}`);
    process.exit(1);
}

const content = fs.readFileSync(csvFile, 'utf8');
const lines = content.split('\n');
const headers = lines[0].split(',');

console.log(`✅ File found: ${csvFile}`);
console.log(`📄 Total rows: ${lines.length - 1}`);
console.log(`📋 Headers: ${headers.join(', ')}`);
console.log('\nFirst 3 rows preview:');
console.log('='.repeat(50));

for (let i = 1; i < Math.min(4, lines.length); i++) {
    console.log(`Row ${i}: ${lines[i].substring(0, 100)}...`);
}

console.log('\n💡 Dataset ready for training!\n');