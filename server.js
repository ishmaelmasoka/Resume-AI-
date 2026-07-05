const express = require('express');
const multer = require('multer');
const mammoth = require('mammoth');
const path = require('path');
const fs = require('fs');

// Fix for pdf-parse
const pdf = require('pdf-parse');

const app = express();
const port = 3000;

// Configure multer for file uploads
const upload = multer({ 
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 }
});

// Load trained AI model if it exists
let trainedModel = null;
let skillWeights = {};

try {
    if (fs.existsSync('trained-ai-model.json')) {
        const modelData = fs.readFileSync('trained-ai-model.json', 'utf8');
        trainedModel = JSON.parse(modelData);
        skillWeights = trainedModel.skillWeights || {};
        console.log('\n✅ Loaded trained AI model');
        console.log(`   📊 Trained on: ${trainedModel.totalExamples || '?'} examples`);
        console.log(`   🎯 Learned: ${Object.keys(skillWeights).length} skills`);
    } else {
        console.log('\n⚠️ No trained model found. Using basic keyword matching.');
    }
} catch (error) {
    console.log('\n⚠️ Error loading model:', error.message);
}

// Custom AI Evaluation Function
function evaluateWithAI(resumeText, requirementsText) {
    const requirements = requirementsText.split(',').map(r => r.trim().toLowerCase());
    const resumeLower = resumeText.toLowerCase();
    
    // Use trained model if available
    if (trainedModel && Object.keys(skillWeights).length > 0) {
        let weightedScore = 0;
        let totalWeight = 0;
        const matched = [];
        const missing = [];
        
        for (const req of requirements) {
            const weight = skillWeights[req] || 0.5;
            totalWeight += weight;
            
            if (resumeLower.includes(req)) {
                weightedScore += weight;
                matched.push(req);
            } else {
                missing.push(req);
            }
        }
        
        const matchScore = totalWeight > 0 ? (weightedScore / totalWeight) * 100 : 0;
        const decision = matchScore >= 70 ? 'ACCEPT' : 'REJECT';
        
        let reasoning = '';
        if (matchScore >= 80) {
            reasoning = `Excellent match! Based on ${trainedModel.totalExamples || 'trained'} examples. Matched ${matched.length}/${requirements.length} requirements.`;
        } else if (matchScore >= 60) {
            reasoning = `Good match. Matches ${matched.length}/${requirements.length} requirements.`;
        } else if (matchScore >= 40) {
            reasoning = `Partial match. Only ${matched.length}/${requirements.length} requirements met.`;
        } else {
            reasoning = `Poor match. Only ${matched.length}/${requirements.length} requirements met.`;
        }
        
        return {
            decision: decision,
            matchScore: Math.round(matchScore),
            reasoning: reasoning,
            keyStrengths: matched.slice(0, 5),
            gaps: missing.slice(0, 5),
            aiVersion: `Trained Model`
        };
    }
    
    // Fallback: Basic keyword matching
    const matched = requirements.filter(req => resumeLower.includes(req));
    const missing = requirements.filter(req => !resumeLower.includes(req));
    const matchScore = requirements.length > 0 ? (matched.length / requirements.length) * 100 : 0;
    const decision = matchScore >= 70 ? "ACCEPT" : "REJECT";
    
    return {
        decision: decision,
        matchScore: Math.round(matchScore),
        reasoning: `Basic match: ${matched.length}/${requirements.length} requirements met.`,
        keyStrengths: matched.slice(0, 5),
        gaps: missing.slice(0, 5),
        aiVersion: "Basic Mode"
    };
}

// Extract text from PDF
async function extractPDFText(buffer) {
    try {
        const data = await pdf(buffer);
        return data.text;
    } catch (error) {
        throw new Error(`PDF parsing failed: ${error.message}`);
    }
}

// Extract text from DOCX
async function extractDOCXText(buffer) {
    try {
        const result = await mammoth.extractRawText({ buffer: buffer });
        return result.value;
    } catch (error) {
        throw new Error(`DOCX parsing failed: ${error.message}`);
    }
}

// API endpoint for resume evaluation
app.post('/api/evaluate', upload.single('resume'), async (req, res) => {
    try {
        console.log('\n📥 Received file:', req.file?.originalname);
        
        if (!req.file) {
            return res.status(400).json({ success: false, error: 'No file uploaded' });
        }
        
        // Extract text based on file type
        let extractedText = '';
        const fileName = req.file.originalname;
        const fileExt = path.extname(fileName).toLowerCase();
        
        console.log(`📄 Processing ${fileExt} file: ${fileName}`);
        
        if (fileExt === '.pdf') {
            extractedText = await extractPDFText(req.file.buffer);
            console.log(`✅ PDF extracted: ${extractedText.length} characters`);
        } 
        else if (fileExt === '.docx') {
            extractedText = await extractDOCXText(req.file.buffer);
            console.log(`✅ DOCX extracted: ${extractedText.length} characters`);
        } 
        else {
            extractedText = req.file.buffer.toString('utf-8');
            console.log(`✅ Text file read: ${extractedText.length} characters`);
        }
        
        if (!extractedText || extractedText.trim().length === 0) {
            return res.status(400).json({ success: false, error: 'No text could be extracted' });
        }
        
        // Get requirements
        const requirements = req.body.requirements || 'React, Node.js, Python';
        
        // Evaluate with AI
        const evaluation = evaluateWithAI(extractedText, requirements);
        
        res.json({
            success: true,
            fileName: fileName,
            fileType: fileExt,
            evaluation: evaluation
        });
        
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Test endpoint
app.get('/api/test', (req, res) => {
    res.json({ 
        status: "AI Server is running!", 
        modelStatus: trainedModel ? "Trained model active" : "Basic mode",
        skillsCount: Object.keys(skillWeights).length
    });
});

// HTML page
const htmlContent = `
<!DOCTYPE html>
<html>
<head>
    <title>AI Resume Evaluator</title>
    <meta charset="UTF-8">
    <style>
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            padding: 20px;
        }
        .container {
            max-width: 800px;
            margin: 0 auto;
            background: white;
            border-radius: 20px;
            padding: 30px;
            box-shadow: 0 20px 60px rgba(0,0,0,0.3);
        }
        h1 { color: #333; margin-bottom: 10px; }
        .badge {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 5px 15px;
            border-radius: 20px;
            display: inline-block;
            font-size: 12px;
            margin-bottom: 20px;
        }
        .info {
            background: #e3f2fd;
            padding: 15px;
            border-radius: 10px;
            margin-bottom: 20px;
            font-size: 14px;
        }
        input, textarea {
            width: 100%;
            padding: 12px;
            margin: 10px 0;
            border: 2px solid #ddd;
            border-radius: 8px;
            font-size: 14px;
        }
        button {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 12px 30px;
            border: none;
            border-radius: 8px;
            cursor: pointer;
            font-size: 16px;
            font-weight: bold;
            margin-top: 10px;
        }
        button:hover { transform: translateY(-2px); }
        .result {
            margin-top: 20px;
            padding: 20px;
            background: #f8f9fa;
            border-radius: 10px;
            display: none;
        }
        .accept { color: #28a745; font-weight: bold; font-size: 20px; }
        .reject { color: #dc3545; font-weight: bold; font-size: 20px; }
        .score {
            font-size: 48px;
            font-weight: bold;
            margin: 10px 0;
            text-align: center;
        }
        .skill-tag {
            background: #e9ecef;
            padding: 5px 12px;
            border-radius: 20px;
            display: inline-block;
            margin: 5px;
            font-size: 12px;
        }
        .loading { text-align: center; padding: 20px; }
        .spinner {
            border: 3px solid #f3f3f3;
            border-top: 3px solid #667eea;
            border-radius: 50%;
            width: 40px;
            height: 40px;
            animation: spin 1s linear infinite;
            margin: 0 auto;
        }
        @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>🤖 Custom AI Resume Evaluator</h1>
        <div class="badge">${trainedModel ? 'TRAINED AI ACTIVE' : 'BASIC MODE'}</div>
        
        <div class="info">
            <strong>📌 AI Status:</strong> ${trainedModel ? `Trained on ${trainedModel.totalExamples || 'multiple'} resumes with ${Object.keys(skillWeights).length} skills` : 'No trained model found. Run training first.'}
        </div>
        
        <form id="uploadForm">
            <div>
                <label>📄 Upload Resume:</label>
                <input type="file" id="resume" accept=".pdf,.docx,.txt" required>
                <div style="font-size: 12px; color: #666; margin-top: 5px;">Supported: PDF, DOCX, TXT (Max 10MB)</div>
            </div>
            
            <div>
                <label>💼 Job Requirements (comma-separated):</label>
                <textarea id="requirements" rows="3" placeholder="Example: React, Node.js, Python, MongoDB, AWS">React, Node.js, Python, MongoDB, AWS</textarea>
            </div>
            
            <button type="submit">🚀 Evaluate with AI</button>
        </form>
        
        <div id="result" class="result"></div>
    </div>

    <script>
        document.getElementById('uploadForm').onsubmit = async (e) => {
            e.preventDefault();
            
            const formData = new FormData();
            const file = document.getElementById('resume').files[0];
            if (!file) {
                alert('Please select a resume file');
                return;
            }
            
            formData.append('resume', file);
            formData.append('requirements', document.getElementById('requirements').value);
            
            const resultDiv = document.getElementById('result');
            resultDiv.style.display = 'block';
            resultDiv.innerHTML = '<div class="loading"><div class="spinner"></div><p>🤖 AI analyzing resume...</p></div>';
            
            try {
                const response = await fetch('/api/evaluate', {
                    method: 'POST',
                    body: formData
                });
                
                const data = await response.json();
                
                if (data.success) {
                    const evalData = data.evaluation;
                    const scoreColor = evalData.matchScore >= 70 ? '#28a745' : '#dc3545';
                    
                    resultDiv.innerHTML = '<h3>📊 AI Evaluation Results</h3>' +
                        '<div class="score" style="color: ' + scoreColor + '">' + evalData.matchScore + '%</div>' +
                        '<p><strong>Decision:</strong> <span class="' + (evalData.decision === 'ACCEPT' ? 'accept' : 'reject') + '">' + evalData.decision + '</span></p>' +
                        '<p><strong>🤖 AI Version:</strong> ' + evalData.aiVersion + '</p>' +
                        '<p><strong>💡 Reasoning:</strong> ' + evalData.reasoning + '</p>' +
                        '<p><strong>✅ Key Strengths:</strong></p>' +
                        '<div>' + (evalData.keyStrengths.map(s => '<span class="skill-tag">' + s + '</span>').join('') || 'None') + '</div>' +
                        '<p><strong>❌ Gaps:</strong> ' + (evalData.gaps.map(g => '<span class="skill-tag">' + g + '</span>').join('') || 'None') + '</p>' +
                        '<hr><p style="font-size: 12px; color: #666;">📄 File: ' + data.fileName + '</p>';
                } else {
                    resultDiv.innerHTML = '<div style="color: red;">❌ Error: ' + data.error + '</div>';
                }
            } catch (error) {
                resultDiv.innerHTML = '<div style="color: red;">❌ Error: ' + error.message + '</div>';
            }
        };
    </script>
</body>
</html>
`;

app.get('/', (req, res) => {
    res.send(htmlContent);
});

// Start server
app.listen(port, () => {
    console.log('\n' + '='.repeat(60));
    console.log('🚀 CUSTOM AI RESUME EVALUATOR - READY!');
    console.log('='.repeat(60));
    console.log(`✅ Server running at: http://localhost:${port}`);
    console.log(`📡 Test API: http://localhost:${port}/api/test`);
    console.log(`🤖 AI Mode: ${trainedModel ? 'TRAINED MODEL ACTIVE' : 'BASIC MODE'}`);
    console.log('\n📋 Features:');
    console.log('   • PDF file extraction');
    console.log('   • DOCX file extraction');
    console.log('   • TXT file extraction');
    console.log('   • No external APIs - Fully local');
    console.log('\n💡 Ready to evaluate resumes!');
    console.log('='.repeat(60) + '\n');
});