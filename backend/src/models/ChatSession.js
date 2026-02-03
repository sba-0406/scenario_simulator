const mongoose = require('mongoose');

const ChatSessionSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    archetype: {
        role: { type: String, required: true }, // e.g. 'Manager'
        type: { type: String, required: true }, // e.g. 'CRISIS'
        goal: { type: String, required: true }, // e.g. 'De-escalate panic'
        intensity: { type: String, default: 'Medium' }
    },
    persona: {
        name: { type: String, required: true }, // e.g. 'Sarah'
        role: { type: String, required: true }, // e.g. 'Senior Developer'
        mood: { type: String, required: true }, // e.g. 'Frustrated'
        instructions: { type: String } // Hidden system prompt instructions
    },
    messages: [{
        sender: { type: String, enum: ['user', 'ai'], required: true },
        text: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
        analysis: { // The "Sidecar" analysis for this turn
            sentiment: { type: Number }, // 1-100 (Negative -> Positive)
            empathy: { type: Number }, // 1-100
            professionalism: { type: Number }, // 1-100
            notes: { type: String }
        }
    }],
    status: {
        type: String,
        enum: ['active', 'completed', 'abandoned'],
        default: 'active'
    },
    metrics: {
        averageEmpathy: { type: Number, default: 0 },
        averageProfessionalism: { type: Number, default: 0 },
        messageCount: { type: Number, default: 0 }
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('ChatSession', ChatSessionSchema);
