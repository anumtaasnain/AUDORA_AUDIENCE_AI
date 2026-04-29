const { GoogleGenerativeAI } = require('@google/generative-ai');

/**
 * Analyze attendee relevance using Gemini AI.
 * @param {Object} profile - Attendee profile details
 * @param {Object} event - Event details
 * @returns {Promise<Object>} - AI analysis result
 */
exports.analyzeAttendeeRelevance = async (profile, event) => {
  try {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    const prompt = `
      You are an expert event curator and audience intelligence analyst for "Audora AI".
      Your task is to analyze an attendee's professional profile and determine their relevance to a specific event.

      ### Attendee Profile:
      - Name: ${profile.firstName} ${profile.lastName}
      - Job Title: ${profile.jobTitle}
      - Company: ${profile.company}
      - Industry: ${profile.industryIds?.map(i => i.name).join(', ') || 'N/A'}
      - Company Size: ${profile.companySize}
      - Interests: ${profile.interestIds?.map(i => i.name).join(', ') || 'N/A'}

      ### Event Details:
      - Title: ${event.title}
      - Description: ${event.description}
      - Event Type: ${event.eventType || 'N/A'}
      - Industry: ${event.industryId?.name || 'N/A'}

      ### Instructions:
      1. Provide a **relevanceScore** between 0 and 100.
      2. Provide a short **analysis** (max 2 sentences) explaining why the attendee is relevant or not.
      3. Classify **relevanceStatus** as "high" (score >= 80), "moderate" (60-79), or "low" (< 60).
      4. Estimate **engagementPrediction** as a percentage (0-100).

      Return ONLY a valid JSON object in this format:
      {
        "relevanceScore": number,
        "relevanceStatus": "high" | "moderate" | "low",
        "analysis": "string",
        "engagementPrediction": number
      }
    `;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    // Clean JSON if needed (sometimes LLMs wrap in ```json)
    const jsonStr = text.replace(/```json|```/g, '').trim();
    return JSON.parse(jsonStr);
  } catch (error) {
    console.error('Gemini Analysis Error:', error);
    throw error;
  }
};

/**
 * Intelligent Lead Assignment Assistant using Gemini AI.
 * @param {Object} organizerProfile - Organizer requirements
 * @param {number} requiredLeadsCount - Number of leads to assign
 * @param {Array} leadsDatabase - List of available leads
 * @param {boolean} paymentVerified - Status of payment verification
 * @returns {Promise<Object>} - Assignment package
 */
exports.assignLeadsAI = async (organizerProfile, requiredLeadsCount, leadsDatabase, paymentVerified) => {
  try {
    // Rule: If payment_verified is false or missing -> STOP
    if (!paymentVerified) {
      return {
        success: false,
        error: "Payment not verified. Lead assignment cannot proceed.",
        payment_verified: false
      };
    }

    // Rule: If required_leads_count is 0 or null -> STOP
    if (!requiredLeadsCount || requiredLeadsCount <= 0) {
      return {
        success: false,
        error: "Invalid lead count.",
        payment_verified: true
      };
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    const prompt = `
      You are an intelligent lead assignment assistant for an event management platform "Audora AI".
      Your job is to process lead assignment requests from organizers and match them with the most suitable leads from the database.

      ---

      ## CONTEXT
      - Organizers pay for a package and receive a set number of leads.
      - Admin manages a database of leads.
      - Payment has been verified for this request.

      ---

      ## INPUT DATA
      1. **Organizer Profile**: 
         - Name: ${organizerProfile.name || organizerProfile.title}
         - Niche/Industry: ${organizerProfile.industryName || 'N/A'}
         - Location: ${organizerProfile.location || 'N/A'}
         - Description: ${organizerProfile.description || 'N/A'}
         - Required Lead Count: ${requiredLeadsCount}

      2. **Leads Database** (Only Available Leads):
         ${JSON.stringify(leadsDatabase.map(l => ({
           id: l.userId,
           name: `${l.firstName} ${l.lastName}`,
           jobTitle: l.jobTitle,
           company: l.company,
           industry: l.industryIds?.map(i => i.name).join(', '),
           companySize: l.companySize,
           interests: l.interestIds?.map(i => i.name).join(', ')
         })))}

      ---

      ## YOUR TASK

      ### Step 1 — Score All Available Leads
      Calculate a match score (0–100) based on:
      - Niche/industry alignment → weight: 35%
      - Location match → weight: 25%
      - Budget compatibility (use company size as proxy) → weight: 20%
      - Availability/responsiveness → weight: 10%
      - Additional matching attributes (seniority, profile completeness) → weight: 10%

      ### Step 2 — Select Top Matches
      - Sort leads by match score (descending).
      - Select EXACTLY ${requiredLeadsCount} leads from the top of the sorted list.
      - If fewer available leads exist than required, fulfilling the count with all available and flagging it as partial.

      ### Step 3 — Format the Output
      Return ONLY a valid JSON object in this format:
      {
        "organizer_id": "${organizerProfile.organizerId}",
        "organizer_name": "${organizerProfile.name || organizerProfile.title}",
        "payment_verified": true,
        "required_leads": ${requiredLeadsCount},
        "assigned_leads": [
          {
            "lead_id": "string",
            "name": "string",
            "match_score": number,
            "match_reasons": ["string", "string"]
          }
        ],
        "assignment_status": "success" | "partial" | "error",
        "notes": "string"
      }

      ---

      ## RULES
      - Always assign EXACTLY ${requiredLeadsCount} leads unless fewer exist.
      - Always include match_reasons.
      - If no leads match above 30, still fulfill the count with best available, flagging low-confidence in notes.
    `;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    const jsonStr = text.replace(/```json|```/g, '').trim();
    return JSON.parse(jsonStr);
  } catch (error) {
    console.error('Gemini Assignment Error:', error);
    // Fallback error structure matching instructions
    return {
      assignment_status: "error",
      notes: "Internal AI processing error.",
      payment_verified: true
    };
  }
};
