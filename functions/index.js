const functions = require('firebase-functions');
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.firestore();

/**
 * HTTPS Callable Function: generateAttendanceSummary
 * Connects to Vertex AI Gemini to generate AI insights
 * about a student's or class's attendance patterns.
 */
exports.generateAttendanceSummary = functions.https.onCall(async (data, context) => {
  // Auth check
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'Must be logged in.');
  }

  const { classId, studentId, role } = data;

  try {
    // Gather attendance data from Firestore
    let attendanceSummary = '';
    let insights = [];
    let suggestions = [];

    if (role === 'student' && studentId) {
      // Fetch sessions for this student
      const sessionsSnap = await db
        .collection('attendance')
        .where('classId', '==', classId)
        .orderBy('date', 'desc')
        .limit(30)
        .get();

      let total = 0;
      let present = 0;
      const recentDates = [];

      sessionsSnap.forEach((doc) => {
        const sess = doc.data();
        const record = (sess.records || []).find((r) => r.studentId === studentId);
        if (record) {
          total++;
          if (record.status === 'present') {
            present++;
            recentDates.push(sess.date);
          }
        }
      });

      const percentage = total > 0 ? Math.round((present / total) * 100) : 0;
      attendanceSummary = `Student attendance: ${present}/${total} classes attended (${percentage}%).`;

      // Rule-based insights (fallback if Vertex AI unavailable)
      if (percentage < 60) {
        insights.push({ type: 'warning', message: `Critical: Attendance is at ${percentage}%. Immediate action required.` });
        suggestions.push('Attend all remaining classes without fail.');
        suggestions.push('Meet with your faculty advisor to discuss attendance issues.');
        suggestions.push('Review any medical or personal issues affecting attendance.');
      } else if (percentage < 75) {
        insights.push({ type: 'warning', message: `Low attendance: ${percentage}%. Below the 75% minimum threshold.` });
        suggestions.push('Plan to attend at least the next 5 classes to raise percentage.');
        suggestions.push('Avoid any optional absences for the rest of the semester.');
      } else if (percentage >= 90) {
        insights.push({ type: 'success', message: `Excellent attendance: ${percentage}%! You are in the top tier.` });
        suggestions.push('Maintain this consistency for best academic outcomes.');
        suggestions.push('Consider helping peers who may be struggling with attendance.');
      } else {
        insights.push({ type: 'info', message: `Good attendance: ${percentage}%. You are above the minimum threshold.` });
        suggestions.push('Aim for 85%+ for better academic performance correlation.');
      }

      try {
        // Try Vertex AI Gemini integration
        const { VertexAI } = require('@google-cloud/vertexai');
        const vertexAI = new VertexAI({
          project: process.env.GCLOUD_PROJECT,
          location: 'us-central1',
        });

        const model = vertexAI.getGenerativeModel({ model: 'gemini-1.0-pro' });

        const prompt = `You are an academic attendance advisor AI for a college system.

Analyze this student's attendance data:
- ${attendanceSummary}
- Recent attended dates: ${recentDates.slice(0, 5).join(', ') || 'None'}

Provide:
1. A 2-3 sentence summary of the student's attendance situation
2. 3 specific, actionable improvement suggestions

Format your response as JSON: 
{
  "summary": "...",
  "suggestions": ["...", "...", "..."]
}`;

        const result = await model.generateContent(prompt);
        const response = result.response;
        const text = response.candidates[0].content.parts[0].text;

        // Extract JSON from response
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          return {
            summary: parsed.summary || attendanceSummary,
            insights,
            suggestions: parsed.suggestions || suggestions,
          };
        }
      } catch (vertexError) {
        // Vertex AI not available or quota exceeded - use rule-based fallback
        console.log('Vertex AI fallback used:', vertexError.message);
      }

      return { summary: attendanceSummary, insights, suggestions };

    } else if (role === 'faculty' && classId) {
      // Class-level summary for faculty
      const sessionsSnap = await db
        .collection('attendance')
        .where('classId', '==', classId)
        .orderBy('date', 'desc')
        .limit(20)
        .get();

      let totalPresent = 0;
      let totalAbsent = 0;

      sessionsSnap.forEach((doc) => {
        const sess = doc.data();
        totalPresent += sess.totalPresent || 0;
        totalAbsent += sess.totalAbsent || 0;
      });

      const overallRate =
        totalPresent + totalAbsent > 0
          ? Math.round((totalPresent / (totalPresent + totalAbsent)) * 100)
          : 0;

      return {
        summary: `Class attendance over ${sessionsSnap.size} sessions: ${overallRate}% average attendance rate. Total: ${totalPresent} present, ${totalAbsent} absent.`,
        insights: [
          overallRate < 70
            ? { type: 'warning', message: `Class has low engagement. Only ${overallRate}% average attendance.` }
            : { type: 'success', message: `Class attendance is healthy at ${overallRate}%.` },
        ],
        suggestions: [
          overallRate < 70
            ? 'Consider following up with consistently absent students.'
            : 'Continue current teaching methods that encourage attendance.',
          'Send weekly attendance reports to department head.',
          'Identify students below 75% and send automated alerts.',
        ],
      };
    }

    throw new functions.https.HttpsError('invalid-argument', 'Invalid role or missing identifiers.');
  } catch (error) {
    if (error instanceof functions.https.HttpsError) throw error;
    console.error('generateAttendanceSummary error:', error);
    throw new functions.https.HttpsError('internal', 'Failed to generate summary.');
  }
});

/**
 * Firestore Trigger: Auto-expire QR sessions
 * Runs whenever a QR session is created to schedule expiry.
 */
exports.scheduleQRExpiry = functions.firestore
  .document('qrSessions/{sessionId}')
  .onCreate(async (snap, context) => {
    const data = snap.data();
    const expiresAt = data.expiresAt.toDate();
    const delay = Math.max(0, expiresAt.getTime() - Date.now());

    // Schedule deactivation (Firebase Functions v2 would use Cloud Tasks for precision)
    setTimeout(async () => {
      try {
        await snap.ref.update({ active: false });
      } catch {}
    }, delay);

    return null;
  });
