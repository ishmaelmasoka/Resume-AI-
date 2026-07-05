import fs from 'fs/promises';
import path from 'path';

export class TextExtractor {
  async extractFromBuffer(fileName, buffer) {
    const extension = path.extname(fileName).toLowerCase();
    
    try {
      // For PDF files
      if (extension === '.pdf') {
        const pdfParse = await import('pdf-parse');
        const pdfData = await pdfParse.default(buffer);
        return pdfData.text;
      }
      
      // For DOCX files
      if (extension === '.docx') {
        const mammoth = await import('mammoth');
        const result = await mammoth.extractRawText({ buffer });
        return result.value;
      }
      
      // For TXT files or any text
      return buffer.toString('utf-8');
      
    } catch (error) {
      console.error('Extraction error:', error);
      return buffer.toString('utf-8');
    }
  }
  
  async extractFromFile(filePath) {
    const buffer = await fs.readFile(filePath);
    return this.extractFromBuffer(path.basename(filePath), buffer);
  }
}