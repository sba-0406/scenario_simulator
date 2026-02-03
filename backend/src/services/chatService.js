const aiService = require('./aiService');

// 1. ARCHETYPES (Hardcoded Goals)
const ARCHETYPES = {
    MANAGER: [
        { type: 'CRISIS', goal: 'De-escalate panic and provide a clear recovery plan.', intensity: 'High' },
        { type: 'NEGOTIATION', goal: 'Retain a high-value employee who wants to resign.', intensity: 'Medium' },
        { type: 'PERFORMANCE', goal: 'Deliver negative feedback to a defensive employee.', intensity: 'Medium' }
    ],
    DEVELOPER: [
        { type: 'TECHNICAL_DISPUTE', goal: 'Advocate for a technical decision against a stubborn senior.', intensity: 'High' },
        { type: 'SAVING_PROJECT', goal: 'Convince a PM to cut scope to meet a deadline.', intensity: 'Medium' }
    ]
};

// 2. Persona Generator
exports.generatePersona = async (role) => {
    const roleArchetypes = ARCHETYPES[role.toUpperCase()] || ARCHETYPES['MANAGER'];
    const archetypeTemplate = roleArchetypes[Math.floor(Math.random() * roleArchetypes.length)];
    const archetype = { ...archetypeTemplate, role }; // Inject role into archetype

    const prompt = `System Design: Persona Generation.
Create a detailed persona for a "${archetype.type}" simulation.
Target User Role: ${role}
Goal: ${archetype.goal}
Intensity: ${archetype.intensity}

Generate a character who will OPPOSE the user.
- Name: A realistic corporate name.
- Role: Who are they? (e.g. Upset Client, Defensive Dev).
- Mood: Their emotional state (e.g. Frustrated, Arrogant, Panicked).
- Mission Briefing: A clear setup for the user.
    - Situation: What just happened? (e.g. "Production server is down since 2AM")
    - Objective: What must the user achieve?
    - Stakes: What happens if they fail?
- FirstMessage: An opening line that immediately creates tension.

Return ONLY valid JSON:
{
  "name": "Name",
  "role": "Job Title",
  "mood": "Adjective",
  "briefing": {
    "situation": "Context description",
    "objective": "Clear goal",
    "stakes": "Consequences"
  },
  "firstMessage": "Opening line",
  "archetype": ${JSON.stringify(archetype)}
}`;

    // Mock fallback
    const fallback = {
        name: "Sarah Connors",
        role: "Senior Developer",
        mood: "Frustrated",
        briefing: {
            situation: "Sarah refuses to document her code, claiming it 'documents itself'. The team is blocked.",
            objective: "Convince Sarah to commit to writing documentation by end of week.",
            stakes: "If she refuses, the junior developers will quit."
        },
        firstMessage: "I don't have time for this documentation nonsense! I have to ship code!",
        archetype
    };

    try {
        const text = await aiService.generateContent(prompt);
        const data = aiService.extractJSON(text);
        return { ...data, archetype }; // Ensure archetype structure is preserved
    } catch (e) {
        return fallback;
    }
};

// 3. The Actor (Chat Response)
exports.generateResponse = async (history, persona) => {
    const prompt = `Roleplay Mode: ACTIVE.
You are "${persona.name}", a ${persona.role}.
Mood: ${persona.mood}.
Context: ${persona.context}.
Goal: You must OPPOSE the user. Do not give in easily. Be difficult but realistic.

Conversation History:
${history.map(m => `${m.sender.toUpperCase()}: ${m.text}`).join('\n')}

Reply as ${persona.name}. Keep it short (1-2 sentences). Be conversational.
Response:`;

    try {
        const response = await aiService.generateContent(prompt);
        return response.trim().replace(/^"|"$/g, '');
    } catch (e) {
        return "...";
    }
};

// 4. The Analyzer (Sidecar)
exports.analyzeTurn = async (lastUserMessage, context) => {
    const prompt = `Real-Time Analysis.
Evaluate the User's last message: "${lastUserMessage}"
Context: User is trying to "${context.goal}".
Opponent is "${context.mood}".

Rate the User (0-100):
- Empathy: Did they acknowledge feelings?
- Professionalism: Did they stay calm?
- Strategy: did they move towards the goal?

Return ONLY valid JSON:
{
  "empathy": 0-100,
  "professionalism": 0-100,
  "notes": "One short insight (max 10 words)"
}`;

    const fallback = { empathy: 50, professionalism: 50, notes: "Neutral response." };

    try {
        const text = await aiService.generateContent(prompt);
        return aiService.extractJSON(text);
    } catch (e) {
        return fallback;
    }
};
