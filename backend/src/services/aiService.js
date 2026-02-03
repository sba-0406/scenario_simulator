const { GoogleGenerativeAI } = require("@google/generative-ai");
const OpenAI = require('openai');
const Anthropic = require('@anthropic-ai/sdk');
const Groq = require('groq-sdk');

// Advanced Prompt Templates
const SUMMARIZE_TEMPLATE = `
Analyze the following professional simulation transcript. 
Extract 3-5 concise, evidence-based bullet points of what the user DID.
Focus on actions, specific decisions, and tone.
Example: 'Used a collaborative tone when unblocking developers.'
Transcript:
`;

const IMPACT_ANALYZE_TEMPLATE = (role) => `
You are a Senior Executive evaluating a ${role}. Analyse the transcript.
Return ONLY a JSON object:
{
  "scores": [
    { "competency": "string", "score": number, "evidence": "string" }
  ],
  "overallFeedback": "string"
}
Transcript:
`;

const extractJSON = (text) => {
  try {
    const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/) || [null, text];
    const candidate = jsonMatch[1].trim();
    return JSON.parse(candidate);
  } catch (err) {
    try {
      const start = text.indexOf('{') !== -1 ? text.indexOf('{') : text.indexOf('[');
      const end = text.lastIndexOf('}') !== -1 ? text.lastIndexOf('}') : text.lastIndexOf(']');
      if (start !== -1 && end !== -1) {
        return JSON.parse(text.substring(start, end + 1));
      }
    } catch (innerErr) {
      console.error("[AI DEBUG] JSON Parse Failure. Text:", text);
      throw new Error("Invalid AI Response Format");
    }
    throw err;
  }
};

class GroqAIService {
  constructor(apiKey) {
    this.groq = new Groq({ apiKey });
    this.models = ["llama-3.3-70b-versatile", "llama3-70b-8192", "mixtral-8x7b-32768"];
    this.currentModelIndex = 0;
    this.activeModel = "None";
  }

  async generateContent(prompt, isJson = false) {
    while (this.currentModelIndex < this.models.length) {
      const modelName = this.models[this.currentModelIndex];
      try {
        const response = await this.groq.chat.completions.create({
          model: modelName,
          messages: [{ role: "user", content: prompt }],
          ...(isJson ? { response_format: { type: "json_object" } } : {})
        });
        this.activeModel = modelName;
        return response.choices[0].message.content;
      } catch (err) {
        if (err.status === 429 || err.status === 401) throw err;
        console.warn(`[AI SERVICE] Groq Model ${modelName} failed. Trying next...`);
        this.currentModelIndex++;
      }
    }
    this.currentModelIndex = 0;
    throw new Error("All Groq models failed");
  }
}

class ClaudeAIService {
  constructor(apiKey) {
    this.anthropic = new Anthropic({ apiKey });
    this.models = ["claude-3-5-sonnet-latest", "claude-3-haiku-20240307"];
    this.currentModelIndex = 0;
    this.activeModel = "None";
  }

  async generateContent(prompt, isJson = false) {
    while (this.currentModelIndex < this.models.length) {
      const modelName = this.models[this.currentModelIndex];
      try {
        const response = await this.anthropic.messages.create({
          model: modelName,
          max_tokens: 1500,
          messages: [{ role: "user", content: prompt + (isJson ? " (Return ONLY raw JSON)" : "") }],
        });
        this.activeModel = modelName;
        return response.content[0].text;
      } catch (err) {
        if (err.status === 429 || err.status === 401) throw err;
        console.warn(`[AI SERVICE] Claude Model ${modelName} failed. Trying next...`);
        this.currentModelIndex++;
      }
    }
    this.currentModelIndex = 0;
    throw new Error("All Claude models failed");
  }
}

class GeminiAIService {
  constructor(apiKey) {
    this.genAI = new GoogleGenerativeAI(apiKey);
    this.models = ["gemini-2.0-flash", "gemini-2.0-flash-lite", "gemini-1.5-flash", "gemini-1.5-pro"];
    this.currentModelIndex = 0;
    this.activeModel = "None";
  }

  async generateContent(prompt) {
    while (this.currentModelIndex < this.models.length) {
      const modelName = this.models[this.currentModelIndex];
      try {
        const model = this.genAI.getGenerativeModel({ model: modelName });
        const result = await model.generateContent(prompt);
        this.activeModel = modelName;
        return result.response.text();
      } catch (err) {
        if (err.status === 429 || err.status === 401) throw err;
        console.warn(`[AI SERVICE] Gemini Model ${modelName} failed. Trying next...`);
        this.currentModelIndex++;
      }
    }
    this.currentModelIndex = 0;
    throw new Error("All Gemini models failed");
  }
}

class OpenAI_AIService {
  constructor(apiKey) {
    this.openai = new OpenAI({ apiKey });
    this.models = ["gpt-4o-mini", "gpt-4o"];
    this.currentModelIndex = 0;
    this.activeModel = "None";
  }

  async generateContent(prompt, isJson = false) {
    while (this.currentModelIndex < this.models.length) {
      const modelName = this.models[this.currentModelIndex];
      try {
        const response = await this.openai.chat.completions.create({
          model: modelName,
          messages: [{ role: "user", content: prompt }],
          ...(isJson ? { response_format: { type: "json_object" } } : {})
        });
        this.activeModel = modelName;
        return response.choices[0].message.content;
      } catch (err) {
        if (err.status === 429 || err.status === 401) throw err;
        console.warn(`[AI SERVICE] OpenAI Model ${modelName} failed. Trying next...`);
        this.currentModelIndex++;
      }
    }
    this.currentModelIndex = 0;
    throw new Error("All OpenAI models failed");
  }
}

class SmartMockAIService {
  async generateContent(prompt) {
    const lower = prompt.toLowerCase();
    if (lower.includes('scenario titles')) {
      return JSON.stringify({ suggestions: [{ title: "Navigating Conflict", confidence: 0.9 }, { title: "Strategic Shift", confidence: 0.9 }] });
    }
    if (lower.includes('scenario description')) {
      return JSON.stringify({ description: "A complex scenario involving stakeholders and tight deadlines.", confidence: 0.95 });
    }
    if (lower.includes('questions')) {
      return JSON.stringify({ questions: [{ text: "How do you handle the pressure?", confidence: 0.9 }] });
    }
    if (lower.includes('options')) {
      return JSON.stringify({ options: [{ text: "Proactive fix", reasoning: "Good", suggestedScore: 9 }] });
    }
    return JSON.stringify({
      totalScore: 7,
      reasoning: "Evaluation based on professional standards.",
      confidence: 0.8,
      evidence: ["Professional judgment applied."],
      breakdown: [],
      scores: [
        { competency: "Professionalism", score: 7, evidence: "Maintained a constructive tone." }
      ],
      overallFeedback: "Solid foundation shown."
    });
  }

  async summarize(text) {
    return ["Communicated clearly with stakeholders.", "Identified root cause effectively.", "Balanced technical needs with business goals."];
  }

  async analyzeImpact(transcript, role) {
    return {
      scores: [
        { competency: "Decision Making", score: 8, evidence: "Promptly chose a path forward." },
        { competency: "Communication", score: 7, evidence: "Professional tone throughout." }
      ],
      overallFeedback: "Strong performance with clear leadership potential."
    };
  }

  async scoreTextResponse(userText, prompt, rubricCriteria) {
    return {
      totalScore: 7,
      confidence: 0.8,
      evidence: ["Demonstrated clarity in communication."],
      breakdown: []
    };
  }
}

class ResilientAIService {
  constructor() {
    this.groqPool = [];
    this.claudePool = [];
    this.geminiPool = [];
    this.openaiPool = [];
    this.mock = new SmartMockAIService();
    this.extractJSON = extractJSON;
    this.activeSource = { provider: 'Initial Connection...', model: 'Checking...', status: 'Pending' };

    console.log(`[AI DEBUG] GROQ_API_KEY present: ${!!process.env.GROQ_API_KEY}`);
    if (process.env.GROQ_API_KEY) {
      console.log(`[AI DEBUG] GROQ_API_KEY starts with: ${process.env.GROQ_API_KEY.substring(0, 4)}...`);
    }

    // Load Groq (Free & Fast)
    const groqKeys = [process.env.GROQ_API_KEY].filter(k => k && !k.includes('placeholder'));
    groqKeys.forEach(k => this.groqPool.push(new GroqAIService(k)));
    console.log(`[AI INITIALIZE] Groq Keys Loaded: ${this.groqPool.length}`);

    // Load Anthropic (Paid/Reliable)
    const claudeKeys = [process.env.ANTHROPIC_API_KEY].filter(k => k && !k.includes('placeholder'));
    claudeKeys.forEach(k => this.claudePool.push(new ClaudeAIService(k)));
    console.log(`[AI INITIALIZE] Claude Keys Loaded: ${this.claudePool.length}`);

    // Load Gemini (Free Tier)
    const geminiKeys = [
      process.env.GEMINI_API_KEY,
      process.env.GEMINI_API_KEY_2,
      process.env.GEMINI_API_KEY_3
    ].filter(k => k && !k.includes('placeholder'));
    geminiKeys.forEach(k => this.geminiPool.push(new GeminiAIService(k)));
    console.log(`[AI INITIALIZE] Gemini Keys Loaded: ${this.geminiPool.length}`);

    // Load OpenAI (Paid/Standard)
    const openaiKeys = [
      process.env.OPENAI_API_KEY,
      process.env.OPENAI_API_KEY_2
    ].filter(k => k && !k.includes('placeholder'));
    openaiKeys.forEach(k => this.openaiPool.push(new OpenAI_AIService(k)));
    console.log(`[AI INITIALIZE] OpenAI Keys Loaded: ${this.openaiPool.length}`);

    this.currentGroqIndex = 0;
    this.currentClaudeIndex = 0;
    this.currentGeminiIndex = 0;
    this.currentOpenAIIndex = 0;
  }

  getSource() { return this.activeSource; }

  async callAI(fnName, ...args) {
    const prompt = args[0];
    const isJson = args[1] === true;

    // Stage 0: Groq (FREE, LIGHTNING FAST, RELIABLE LLAMA 3)
    while (this.currentGroqIndex < this.groqPool.length) {
      const service = this.groqPool[this.currentGroqIndex];
      try {
        const res = await service.generateContent(prompt, isJson);
        this.activeSource = { provider: 'Groq Cloud', model: service.activeModel, keyIndex: this.currentGroqIndex + 1, status: 'Active (Free)' };
        console.log(`[AI CONNECTED] ${this.activeSource.provider} (${this.activeSource.model})`);
        return res;
      } catch (e) {
        console.warn(`[AI ROTATE] Groq Key ${this.currentGroqIndex + 1} Error: ${e.message}.`);
        this.currentGroqIndex++;
      }
    }

    // Stage 1: Claude
    while (this.currentClaudeIndex < this.claudePool.length) {
      const service = this.claudePool[this.currentClaudeIndex];
      try {
        const res = await service.generateContent(prompt, isJson);
        this.activeSource = { provider: 'Anthropic Claude', model: service.activeModel, keyIndex: this.currentClaudeIndex + 1, status: 'Active (Paid)' };
        console.log(`[AI CONNECTED] ${this.activeSource.provider} (${this.activeSource.model})`);
        return res;
      } catch (e) {
        console.warn(`[AI ROTATE] Claude Key ${this.currentClaudeIndex + 1} Error: ${e.message}.`);
        this.currentClaudeIndex++;
      }
    }

    // Stage 2: Gemini
    while (this.currentGeminiIndex < this.geminiPool.length) {
      const service = this.geminiPool[this.currentGeminiIndex];
      try {
        const res = (fnName === 'generateContent') ? await service.generateContent(prompt) : await service.generateContent(prompt);
        this.activeSource = { provider: 'Google Gemini', model: service.activeModel, keyIndex: this.currentGeminiIndex + 1, status: 'Active (Free)' };
        console.log(`[AI CONNECTED] ${this.activeSource.provider} (${this.activeSource.model})`);
        return res;
      } catch (e) {
        console.warn(`[AI ROTATE] Gemini Key ${this.currentGeminiIndex + 1} Error: ${e.message}.`);
        this.currentGeminiIndex++;
      }
    }

    // Stage 3: OpenAI
    while (this.currentOpenAIIndex < this.openaiPool.length) {
      const service = this.openaiPool[this.currentOpenAIIndex];
      try {
        const res = await service.generateContent(prompt, isJson);
        this.activeSource = { provider: 'OpenAI', model: service.activeModel, keyIndex: this.currentOpenAIIndex + 1, status: 'Active' };
        console.log(`[AI CONNECTED] ${this.activeSource.provider} (${this.activeSource.model})`);
        return res;
      } catch (e) {
        console.warn(`[AI ROTATE] OpenAI Key ${this.currentOpenAIIndex + 1} Error: ${e.message}.`);
        this.currentOpenAIIndex++;
      }
    }

    // Stage 4: Mock
    this.activeSource = { provider: 'Smart Mock', model: 'Rule-Based Local Engine', keyIndex: 0, status: 'Fallback' };
    console.log(`[AI CONNECTED] ${this.activeSource.provider}`);
    if (this.mock[fnName]) return await this.mock[fnName](...args);
    return await this.mock.generateContent(prompt);
  }

  async generateContent(prompt, isJson = false) { return this.callAI('generateContent', prompt, isJson); }

  async summarize(text) {
    try {
      const res = await this.generateContent(SUMMARIZE_TEMPLATE + text);
      if (this.activeSource.provider === 'Smart Mock') return this.mock.summarize(text);
      return res.split('\n').filter(l => l.trim().length > 0).map(s => s.replace(/^[- \d.]+/, '').trim());
    } catch (e) { return this.mock.summarize(text); }
  }

  async analyzeImpact(transcript, role) {
    try {
      const res = await this.generateContent(IMPACT_ANALYZE_TEMPLATE(role) + transcript, true);
      if (this.activeSource.provider === 'Smart Mock') return this.mock.analyzeImpact(transcript, role);
      const data = extractJSON(res);
      if (!data.scores) data.scores = [];
      return data;
    } catch (e) { return this.mock.analyzeImpact(transcript, role); }
  }

  async scoreTextResponse(userText, prompt, rubricCriteria) {
    const criteriaText = rubricCriteria.map(c => `- ${c.criterion} (${c.maxPoints} pts)`).join('\n');
    const p = `Score this response:\nPROMPT: ${prompt}\nRESPONSE: ${userText}\nRUBRIC:\n${criteriaText}\nReturn JSON with totalScore, confidence, evidence, breakdown.`;

    try {
      const res = await this.generateContent(p, true);
      if (this.activeSource.provider === 'Smart Mock') return this.mock.scoreTextResponse(userText, prompt, rubricCriteria);
      return extractJSON(res);
    } catch (e) { return this.mock.scoreTextResponse(userText, prompt, rubricCriteria); }
  }
}

const ai = new ResilientAIService();
module.exports = ai;
