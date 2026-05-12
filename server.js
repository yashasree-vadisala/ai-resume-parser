require('dotenv').config();

const express = require('express');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const fs = require('fs');
const path = require('path');
const Groq = require('groq-sdk');

const app = express();

const port = process.env.PORT || 3000;

// ======================
// GROQ SETUP
// ======================

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});

if (!process.env.GROQ_API_KEY) {

  console.error('❌ Missing GROQ_API_KEY in .env');

  process.exit(1);

}

console.log('✅ Groq API Loaded');

// ======================
// STATIC FILES
// ======================

app.use(express.static(__dirname));

// ======================
// CREATE UPLOADS FOLDER
// ======================

if (!fs.existsSync('uploads')) {

  fs.mkdirSync('uploads');

}

// ======================
// MULTER SETUP
// ======================

const upload = multer({

  dest: 'uploads/',

  limits: {
    fileSize: 10 * 1024 * 1024
  }

});

// ======================
// MAIN API
// ======================

app.post('/api/parse', upload.single('resume'), async (req, res) => {

  if (!req.file) {

    return res.status(400).json({
      error: 'No file uploaded'
    });

  }

  const filePath = req.file.path;

  const originalName = req.file.originalname.toLowerCase();

  let extractedText = '';

  try {

    console.log(`Processing file: ${originalName}`);

    // ======================
    // PDF
    // ======================

    if (
      originalName.endsWith('.pdf') &&
      req.file.mimetype === 'application/pdf'
    ) {

      console.log('PDF detected');

      const dataBuffer = fs.readFileSync(filePath);

      const pdfData = await pdfParse(dataBuffer);

      extractedText = pdfData.text;

      console.log(`PDF text extracted: ${extractedText.length} chars`);

    }

    // ======================
    // DOCX
    // ======================

    else if (
      originalName.endsWith('.docx') &&
      req.file.mimetype ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ) {

      console.log('DOCX detected');

      const result = await mammoth.extractRawText({
        path: filePath
      });

      extractedText = result.value;

      console.log(`DOCX text extracted: ${extractedText.length} chars`);

    }

    // ======================
    // INVALID FILE
    // ======================

    else {

      fs.unlinkSync(filePath);

      return res.status(400).json({
        error: 'Only PDF and DOCX files are allowed'
      });

    }

    // ======================
    // DELETE FILE
    // ======================

    fs.unlinkSync(filePath);

    // ======================
    // EMPTY CHECK
    // ======================

    if (!extractedText.trim()) {

      return res.status(400).json({
        error: 'Could not extract text from resume'
      });

    }

    // ======================
    // AI PROMPT
    // ======================

    const prompt = `
Extract information from this resume.

Return ONLY valid JSON.

Do not explain anything.
Do not use markdown.
Do not use backticks.

JSON format:

{
  "fullName": "",
  "email": "",
  "phone": "",
  "skills": [],
  "education": [],
  "experience": []
}

Resume Text:
${extractedText}
`;

    // ======================
    // GROQ AI CALL
    // ======================

    const completion = await groq.chat.completions.create({

      model: 'llama-3.1-8b-instant',

      messages: [
        {
          role: 'user',
          content: prompt
        }
      ],

      temperature: 0.2

    });

    let aiResponse =
      completion.choices[0]?.message?.content || '';

    aiResponse = aiResponse
      .replace(/```json/g, '')
      .replace(/```/g, '')
      .trim();

    console.log('AI RESPONSE:');
    console.log(aiResponse);

    // ======================
    // PARSE JSON
    // ======================

    let parsedData;

    try {

      parsedData = JSON.parse(aiResponse);

    }

    catch (jsonError) {

      console.error('Invalid JSON from AI');

      return res.status(500).json({
        error: 'AI returned invalid JSON',
        raw: aiResponse
      });

    }

    // ======================
    // RESUME SCORE
    // ======================

    let score = 0;

    if (parsedData.fullName) score += 10;

    if (parsedData.email) score += 10;

    if (parsedData.phone) score += 10;

    if (
      parsedData.skills &&
      parsedData.skills.length > 0
    ) {

      score += Math.min(
        parsedData.skills.length * 5,
        30
      );

    }

    if (
      parsedData.education &&
      parsedData.education.length > 0
    ) {

      score += Math.min(
        parsedData.education.length * 10,
        20
      );

    }

    if (
      parsedData.experience &&
      parsedData.experience.length > 0
    ) {

      score += Math.min(
        parsedData.experience.length * 10,
        20
      );

    }

    parsedData.resumeScore = score;

    // ======================
    // SEND RESPONSE
    // ======================

    res.json(parsedData);

  }

  // ======================
  // ERROR HANDLING
  // ======================

  catch (error) {

    console.error('SERVER ERROR:');
    console.error(error);

    if (fs.existsSync(filePath)) {

      fs.unlinkSync(filePath);

    }

    res.status(500).json({

      error: 'Failed to analyze resume',

      details: error.message

    });

  }

});

// ======================
// START SERVER
// ======================

app.listen(port, () => {

  console.log(`✅ Server running at: http://localhost:${port}`);

});
