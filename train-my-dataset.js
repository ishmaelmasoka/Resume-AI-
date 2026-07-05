const fs = require('fs');

console.log('\n' + '='.repeat(60));
console.log('🎯 TRAINING AI WITH YOUR DATASET');
console.log('='.repeat(60) + '\n');

class CustomDatasetTrainer {
    constructor() {
        this.trainingData = [];
        this.skillWeights = {};
        this.scoreDistribution = {};
        this.acceptCount = 0;
        this.rejectCount = 0;
    }

    // Load and parse your CSV
    loadDataset(csvFile) {
        console.log(`📂 Loading dataset: ${csvFile}\n`);
        
        if (!fs.existsSync(csvFile)) {
            console.log(`❌ File not found: ${csvFile}`);
            return false;
        }
        
        const content = fs.readFileSync(csvFile, 'utf8');
        const lines = content.split('\n').filter(line => line.trim());
        
        if (lines.length < 2) {
            console.log('❌ Dataset is empty');
            return false;
        }
        
        const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
        console.log(`📋 Headers found: ${headers.join(', ')}\n`);
        
        // Parse each row
        for (let i = 1; i < lines.length; i++) {
            const values = this.parseCSVLine(lines[i]);
            const record = {};
            
            headers.forEach((header, idx) => {
                let value = values[idx] ? values[idx].trim().replace(/^"|"$/g, '') : '';
                
                // Map different possible column names
                if (header.includes('resume') || header.includes('text') || header.includes('cv')) {
                    record.resume = value;
                }
                else if (header.includes('requirement') || header.includes('skill') || header.includes('keyword')) {
                    record.requirements = value.split(/[;,]/).map(s => s.trim());
                }
                else if (header.includes('score') || header.includes('match') || header.includes('rating')) {
                    record.score = parseInt(value) || 0;
                }
                else if (header.includes('decision') || header.includes('status') || header.includes('result')) {
                    record.decision = value.toUpperCase();
                }
            });
            
            // Create default if missing
            if (!record.resume) record.resume = values.join(' ').substring(0, 200);
            if (!record.requirements) record.requirements = [];
            if (!record.score) record.score = record.decision === 'ACCEPT' ? 80 : 40;
            if (!record.decision) record.decision = record.score >= 70 ? 'ACCEPT' : 'REJECT';
            
            if (record.resume && record.resume.length > 10) {
                this.trainingData.push(record);
                
                if (record.decision === 'ACCEPT') this.acceptCount++;
                else this.rejectCount++;
                
                const scoreRange = `${Math.floor(record.score / 10) * 10}-${Math.floor(record.score / 10) * 10 + 9}`;
                this.scoreDistribution[scoreRange] = (this.scoreDistribution[scoreRange] || 0) + 1;
            }
        }
        
        console.log(`✅ Loaded ${this.trainingData.length} records`);
        console.log(`   ACCEPT: ${this.acceptCount}`);
        console.log(`   REJECT: ${this.rejectCount}`);
        
        return true;
    }

    // Parse CSV line (handles quoted fields)
    parseCSVLine(line) {
        const result = [];
        let current = '';
        let inQuotes = false;
        
        for (let i = 0; i < line.length; i++) {
            const char = line[i];
            
            if (char === '"') {
                inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
                result.push(current);
                current = '';
            } else {
                current += char;
            }
        }
        result.push(current);
        
        return result;
    }

    // Train the AI
    train() {
        console.log('\n🧠 Training AI Model...\n');
        
        if (this.trainingData.length === 0) {
            console.log('❌ No training data available');
            return false;
        }
        
        // Calculate skill importance weights
        const skillScores = {};
        const skillCounts = {};
        
        for (const data of this.trainingData) {
            const skills = data.requirements;
            const score = data.score;
            
            for (const skill of skills) {
                const skillLower = skill.toLowerCase();
                if (!skillScores[skillLower]) {
                    skillScores[skillLower] = 0;
                    skillCounts[skillLower] = 0;
                }
                skillScores[skillLower] += score;
                skillCounts[skillLower]++;
            }
        }
        
        // Calculate weights (normalized)
        for (const skill in skillScores) {
            const avgScore = skillScores[skill] / skillCounts[skill];
            this.skillWeights[skill] = avgScore / 100;
        }
        
        console.log(`✅ Trained on ${this.trainingData.length} examples`);
        console.log(`✅ Learned ${Object.keys(this.skillWeights).length} unique skills\n`);
        
        // Show top skills by importance
        const topSkills = Object.entries(this.skillWeights)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 15);
        
        console.log('🏆 Top 15 Most Important Skills:');
        console.log('='.repeat(40));
        topSkills.forEach(([skill, weight], i) => {
            const percentage = (weight * 100).toFixed(1);
            const bar = '█'.repeat(Math.floor(percentage / 5));
            console.log(`${(i + 1).toString().padStart(2)}. ${skill.padEnd(20)} ${percentage}% ${bar}`);
        });
        
        return true;
    }

    // Validate accuracy
    validate() {
        console.log('\n🔍 Validating Model Accuracy...\n');
        
        let correct = 0;
        let totalError = 0;
        const testCount = Math.min(50, this.trainingData.length);
        
        for (let i = 0; i < testCount; i++) {
            const data = this.trainingData[i];
            const prediction = this.evaluate(data.resume, data.requirements);
            const expected = data.decision;
            
            const isCorrect = prediction.decision === expected;
            if (isCorrect) correct++;
            
            const error = Math.abs(prediction.matchScore - data.score);
            totalError += error;
        }
        
        const accuracy = (correct / testCount) * 100;
        const avgError = totalError / testCount;
        
        console.log(`✅ Accuracy: ${accuracy.toFixed(2)}%`);
        console.log(`✅ Average Error: ${avgError.toFixed(2)} points`);
        console.log(`✅ Tested on: ${testCount} samples`);
        
        return { accuracy, avgError };
    }

    // Evaluate a resume
    evaluate(resumeText, requirements) {
        const resumeLower = resumeText.toLowerCase();
        let weightedScore = 0;
        let totalWeight = 0;
        const matched = [];
        const missing = [];
        
        for (const req of requirements) {
            const reqLower = req.toLowerCase();
            const weight = this.skillWeights[reqLower] || 0.5;
            totalWeight += weight;
            
            if (resumeLower.includes(reqLower)) {
                weightedScore += weight;
                matched.push(req);
            } else {
                missing.push(req);
            }
        }
        
        const matchScore = totalWeight > 0 ? (weightedScore / totalWeight) * 100 : 0;
        const decision = matchScore >= 70 ? 'ACCEPT' : 'REJECT';
        
        return {
            decision: decision,
            matchScore: Math.round(matchScore),
            reasoning: `Based on ${this.trainingData.length} training examples. Matched ${matched.length}/${requirements.length} requirements.`,
            keyStrengths: matched,
            gaps: missing,
            confidence: Math.round(matchScore)
        };
    }

    // Test with sample resumes
    testExamples() {
        console.log('\n🧪 Testing with Examples from Dataset:\n');
        
        const testCases = this.trainingData.slice(0, 5);
        
        testCases.forEach((test, i) => {
            const result = this.evaluate(test.resume, test.requirements);
            console.log(`Example ${i + 1}:`);
            console.log(`  Expected: ${test.decision} (${test.score}%)`);
            console.log(`  AI Decision: ${result.decision} (${result.matchScore}%)`);
            console.log(`  Status: ${result.decision === test.decision ? '✅ CORRECT' : '❌ INCORRECT'}\n`);
        });
    }

    // Save trained model
    saveModel() {
        const model = {
            modelVersion: '2.0',
            trainedAt: new Date().toISOString(),
            totalExamples: this.trainingData.length,
            uniqueSkills: Object.keys(this.skillWeights).length,
            acceptCount: this.acceptCount,
            rejectCount: this.rejectCount,
            skillWeights: this.skillWeights,
            scoreDistribution: this.scoreDistribution
        };
        
        fs.writeFileSync('trained-ai-model.json', JSON.stringify(model, null, 2));
        console.log('\n💾 Trained model saved to: trained-ai-model.json');
    }

    // Generate report
    generateReport() {
        console.log('\n' + '='.repeat(60));
        console.log('📊 TRAINING REPORT');
        console.log('='.repeat(60));
        console.log(`Total Training Examples: ${this.trainingData.length}`);
        console.log(`ACCEPT Decisions: ${this.acceptCount}`);
        console.log(`REJECT Decisions: ${this.rejectCount}`);
        console.log(`Unique Skills Learned: ${Object.keys(this.skillWeights).length}`);
        console.log(`Score Distribution:`, this.scoreDistribution);
        console.log('='.repeat(60) + '\n');
    }
}

// Main execution
async function main() {
    const trainer = new CustomDatasetTrainer();
    
    // Load your dataset
    const datasetFile = process.argv[2] || 'resume_data_for_ranking.csv';
    const success = trainer.loadDataset(datasetFile);
    
    if (!success) {
        console.log('\n💡 Tips:');
        console.log('1. Make sure the CSV file exists in the current directory');
        console.log('2. Check that the file has headers like: resume, requirements, score, decision');
        console.log('3. Run: dir *.csv to see available CSV files\n');
        return;
    }
    
    // Train the model
    trainer.train();
    
    // Generate report
    trainer.generateReport();
    
    // Validate accuracy
    trainer.validate();
    
    // Test with examples
    trainer.testExamples();
    
    // Save model
    trainer.saveModel();
    
    console.log('\n✅ AI Training Complete!');
    console.log('🎯 Your model is ready to evaluate resumes\n');
}

// Run training
main().catch(console.error);