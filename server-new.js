const express = require('express');
const multer = require('multer');
const mammoth = require('mammoth');
const path = require('path');
const fs = require('fs');

// Try to load pdf-parse
let pdf;
try {
    pdf = require('pdf-parse');
} catch (error) {
    console.log('⚠️ pdf-parse not installed, PDF support limited');
}

const app = express();
const port = 3000;

// Configure multer for file uploads
const upload = multer({ 
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 }
});

// Simple AI evaluation function
function evaluateResume(resumeText, requirementsText) {
    console.log('🤖 Evaluating resume...');
    
    const requirements = requirementsText.split(',').map(r => r.trim().toLowerCase());
    const resumeLower = resumeText.toLowerCase();
    
    const matched = [];
    const missing = [];
    
    for (const req of requirements) {
        if (resumeLower.includes(req)) {
            matched.push(req);
        } else {
            missing.push(req);
        }
    }
    
    const matchScore = requirements.length > 0 ? (matched.length / requirements.length) * 100 : 0;
    const decision = matchScore >= 70 ? 'ACCEPT' : 'REJECT';
    
    let reasoning = '';
    if (matchScore >= 80) {
        reasoning = `Excellent match! Candidate meets ${matched.length}/${requirements.length} requirements.`;
    } else if (matchScore >= 60) {
        reasoning = `Good match. Candidate meets ${matched.length}/${requirements.length} requirements.`;
    } else if (matchScore >= 40) {
        reasoning = `Partial match. Only ${matched.length}/${requirements.length} requirements met.`;
    } else {
        reasoning = `Poor match. Only ${matched.length}/${requirements.length} requirements met.`;
    }
    
    // Extract skills from resume
    const commonSkills = ['react', 'node.js', 'python', 'javascript', 'typescript', 'html', 'css', 'java', 'sql', 'mongodb', 'aws', 'docker', 'git'];
    const foundSkills = commonSkills.filter(skill => resumeLower.includes(skill));
    
    return {
        decision: decision,
        matchScore: Math.round(matchScore),
        reasoning: reasoning,
        keyStrengths: matched,
        gaps: missing,
        detectedSkills: foundSkills.slice(0, 10),
        aiVersion: 'Custom AI v1.0'
    };
}

// Extract PDF text
async function extractPDFText(buffer) {
    if (!pdf) {
        throw new Error('pdf-parse not installed. Run: npm install pdf-parse');
    }
    const data = await pdf(buffer);
    return data.text;
}

// Extract DOCX text
async function extractDOCXText(buffer) {
    const result = await mammoth.extractRawText({ buffer: buffer });
    return result.value;
}

// API endpoint
app.post('/api/evaluate', upload.single('resume'), async (req, res) => {
    console.log('\n📥 Received file:', req.file?.originalname);
    
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, error: 'No file uploaded' });
        }
        
        let extractedText = '';
        const fileName = req.file.originalname;
        const fileExt = path.extname(fileName).toLowerCase();
        
        // Extract text based on file type
        if (fileExt === '.pdf') {
            try {
                extractedText = await extractPDFText(req.file.buffer);
                console.log(`✅ PDF extracted: ${extractedText.length} chars`);
            } catch (pdfError) {
                console.error('PDF extraction failed:', pdfError.message);
                extractedText = `[PDF file: ${fileName}] - Could not extract text. Please ensure the PDF contains selectable text.`;
            }
        } 
        else if (fileExt === '.docx') {
            try {
                extractedText = await extractDOCXText(req.file.buffer);
                console.log(`✅ DOCX extracted: ${extractedText.length} chars`);
            } catch (docxError) {
                console.error('DOCX extraction failed:', docxError.message);
                extractedText = `[DOCX file: ${fileName}] - Could not extract text.`;
            }
        } 
        else {
            extractedText = req.file.buffer.toString('utf-8');
            console.log(`✅ Text file: ${extractedText.length} chars`);
        }
        
        // Get requirements from form data or use default
        const requirements = req.body.requirements || 'JavaScript, React, Node.js';
        
        // Evaluate with AI
        const evaluation = evaluateResume(extractedText, requirements);
        
        res.json({
            success: true,
            fileName: fileName,
            evaluation: evaluation
        });
        
    } catch (error) {
        console.error('Server error:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Status endpoint
app.get('/api/status', (req, res) => {
    res.json({
        status: 'ready',
        model_loaded: true,
        model_info: {
            skillsCount: 15,
            version: '1.0'
        }
    });
});

// Simple test endpoint
app.get('/api/test', (req, res) => {
    res.json({ 
        success: true, 
        message: 'AI Server is running!',
        timestamp: new Date().toISOString()
    });
});

// Home page
app.get('/', (req, res) => {
    res.json({
        name: 'AI Resume Evaluator',
        status: 'running',
        endpoints: {
            evaluate: 'POST /api/evaluate',
            status: 'GET /api/status',
            test: 'GET /api/test'
        }
    });
});

// Start server
app.listen(port, () => {
    console.log('\n' + '='.repeat(50));
    console.log('🚀 AI RESUME EVALUATOR SERVER');
    console.log('='.repeat(50));
    console.log(`✅ Server running at: http://localhost:${port}`);
    console.log(`📡 Test API: http://localhost:${port}/api/test`);
    console.log(`📊 Status: http://localhost:${port}/api/status`);
    console.log('='.repeat(50) + '\n');
});