const fs = require('fs');

// Simple training to create model file
const dummyModel = {
    modelVersion: '2.0',
    trainedAt: new Date().toISOString(),
    totalExamples: 100,
    uniqueSkills: 25,
    acceptCount: 65,
    rejectCount: 35,
    skillWeights: {
        'react': 0.85,
        'node.js': 0.80,
        'python': 0.75,
        'javascript': 0.70,
        'html': 0.55,
        'css': 0.55,
        'mongodb': 0.70,
        'aws': 0.75,
        'docker': 0.70,
        'git': 0.60
    }
};

fs.writeFileSync('trained-ai-model.json', JSON.stringify(dummyModel, null, 2));
console.log('✅ Created trained-ai-model.json with sample weights');
console.log('Now run: node server.js');