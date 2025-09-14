class CohereAnalytics {
    constructor() {
        this.apiKey = 'TzLCrcGf8zp2ADDh4syEH6rVQyWsL6rJvri5Nm7b';
        this.apiUrl = 'https://api.cohere.com/v1/chat';
        this.model = 'command-r-plus';
    }

    async requestUnlimitedStorage() {
        if ('storage' in navigator && 'persist' in navigator.storage) {
            try {
                const isPersistent = await navigator.storage.persist();
                console.log(`📦 Storage persistence: ${isPersistent ? 'granted' : 'denied'}`);
                return isPersistent;
            } catch (error) {
                console.warn('📦 Could not request persistent storage:', error);
                return false;
            }
        }
        return false;
    }

    async analyzeSession(sessionData) {
        try {
            // Request unlimited storage before processing
            await this.requestUnlimitedStorage();

            const analysisPrompt = this.createAnalysisPrompt(sessionData);
            
            const requestBody = {
                model: this.model,
                message: analysisPrompt,
                temperature: 0.7,
                max_tokens: 2000,
                stream: false
            };
            
            console.log('Cohere API Request:', requestBody);
            
            const response = await fetch(this.apiUrl, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(requestBody)
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error('Cohere API Error Response:', errorText);
                throw new Error(`Cohere API error: ${response.status} ${response.statusText} - ${errorText}`);
            }

            const result = await response.json();
            console.log('Cohere API Response:', result);
            const analysis = result.text || result.message?.content || 'No analysis received';
            
            // Save analysis to localStorage
            this.saveAnalysisToStorage(sessionData.sessionId, analysis, sessionData);
            
            return {
                success: true,
                analysis: analysis,
                sessionId: sessionData.sessionId
            };

        } catch (error) {
            console.error('🤖 Cohere analysis failed:', error);
            return {
                success: false,
                error: error.message,
                fallbackAnalysis: this.generateFallbackAnalysis(sessionData)
            };
        }
    }

    createAnalysisPrompt(sessionData) {
        const { gameSession, noteEvents, rhythmAnalysis } = sessionData.sessionData;
        
        // Calculate summary statistics
        const totalNotes = noteEvents.length;
        const correctNotes = noteEvents.filter(e => e.outcome === 'correct').length;
        const wrongNotes = noteEvents.filter(e => e.outcome === 'incorrect').length;
        const missedNotes = noteEvents.filter(e => e.outcome === 'missed' || e.outcome === 'timeout').length;
        const accuracy = totalNotes > 0 ? (correctNotes / totalNotes * 100).toFixed(1) : '0';
        
        console.log('📊 Stats Debug:', { totalNotes, correctNotes, wrongNotes, missedNotes, accuracy });

        // Calculate pitch accuracy statistics
        const correctEvents = noteEvents.filter(e => e.outcome === 'correct' && e.frequencyAccuracy);
        const avgPitchAccuracy = correctEvents.length > 0 
            ? (correctEvents.reduce((sum, e) => sum + e.frequencyAccuracy, 0) / correctEvents.length).toFixed(1)
            : 0;

        // Calculate timing statistics
        const timingEvents = noteEvents.filter(e => e.timingAnalysis && e.timingAnalysis.timingAccuracy !== null);
        const avgTimingOffset = timingEvents.length > 0
            ? (timingEvents.reduce((sum, e) => sum + e.timingAnalysis.timingAccuracy, 0) / timingEvents.length).toFixed(0)
            : 0;

        return `You are a panel of 3 expert music instructors analyzing a student's musical performance. Each judge has a DISTINCT specialty and perspective. Provide analysis as 3 DIFFERENT council members:

**PERFORMANCE DATA:**
- Session Duration: ${Math.round(gameSession.sessionDuration / 1000)} seconds
- Total Notes: ${totalNotes}
- Correct: ${correctNotes} (${accuracy}%)
- Wrong: ${wrongNotes}
- Missed: ${missedNotes}
- Average Pitch Accuracy: ${avgPitchAccuracy}%
- Average Timing Offset: ${avgTimingOffset}ms (negative = early, positive = late)

**RHYTHM ANALYSIS:**
- Overall Rhythm Accuracy: ${rhythmAnalysis.overallRhythmAccuracy?.toFixed(1) || 0}%
- Timing Pattern: ${rhythmAnalysis.timingPattern || 'unknown'}
- Tends to be Early: ${rhythmAnalysis.tendencyToBeEarly ? 'Yes' : 'No'}
- Tends to be Late: ${rhythmAnalysis.tendencyToBeLate ? 'Yes' : 'No'}
- Rhythm Consistency: ${rhythmAnalysis.rhythmConsistency?.toFixed(1) || 0}%
- Early Notes: ${rhythmAnalysis.earlyNotePercentage?.toFixed(1) || 0}%
- On-Time Notes: ${rhythmAnalysis.onTimePercentage?.toFixed(1) || 0}%
- Late Notes: ${rhythmAnalysis.lateNotePercentage?.toFixed(1) || 0}%

**DETAILED NOTE EVENTS:**
${noteEvents.slice(0, 10).map((event, i) => `
Note ${i + 1} [${event.targetNoteString || 'Unknown'}]: 
- Outcome: ${event.outcome}
- Response Time: ${event.responseTime || 'N/A'}ms
- Pitch Accuracy: ${event.frequencyAccuracy || 'N/A'}%
- Timing: ${event.timingAnalysis?.rhythmCategory || 'unknown'}
- Volume: ${event.averageVolume || 'N/A'}
- Expected: ${event.targetNoteString} | Detected: ${event.detectedNoteString || 'None'}
`).join('')}

Please provide your analysis in the following format with DISTINCT perspectives:

## 🎼 COUNCIL ASSESSMENT

### 👨‍🏫 **PITCH ACCURACY JUDGE** (Lord of Harmony - Classical Perfectionist)
[Focus ONLY on pitch accuracy, intonation, note recognition. Be technical and precise. Mention specific cents deviation, frequency accuracy, and classical technique. Give this judge a formal, academic tone.]

### ⏰ **RHYTHM & TIMING JUDGE** (DJ Tempo - Modern Beat Master)
[Focus ONLY on timing, rhythm, groove, and tempo. Use modern music terminology. Be energetic and focus on "the pocket", "groove", and "feel". Give this judge a contemporary, energetic tone.]

### 🎵 **OVERALL PERFORMANCE JUDGE** (The Vibe Judge - Holistic Musicality Expert)
[Focus on musicality, expression, dynamics, and overall musical communication. Consider the emotional and artistic aspects. Be encouraging but insightful about musical storytelling. Give this judge a warm, artistic tone.]

## 📊 PERFORMANCE SUMMARY
- **Overall Grade:** [Calculate based on accuracy: 90%+=A+, 85%+=A, 80%+=B+, 75%+=B, 70%+=C+, 65%+=C, 60%+=D+, 55%+=D, <55%=F]
- **Key Strengths:** [2-3 bullet points]
- **Areas for Improvement:** [2-3 bullet points]
- **Practice Recommendations:** [Specific actionable advice]

## 🎯 NEXT STEPS
[Concrete suggestions for continued improvement]

IMPORTANT: Each judge must have a COMPLETELY DIFFERENT perspective and tone. Make the analysis encouraging but honest, with specific feedback based on the data.`;
    }

    generateFallbackAnalysis(sessionData) {
        const { gameSession, noteEvents, rhythmAnalysis } = sessionData.sessionData;
        const totalNotes = noteEvents.length;
        const correctNotes = noteEvents.filter(e => e.outcome === 'correct').length;
        const accuracy = totalNotes > 0 ? (correctNotes / totalNotes * 100).toFixed(1) : 0;

        return `## 🎼 PERFORMANCE ANALYSIS (Offline Mode)

### 📊 Session Summary
- **Accuracy:** ${accuracy}% (${correctNotes}/${totalNotes} notes)
- **Rhythm Consistency:** ${rhythmAnalysis.rhythmConsistency?.toFixed(1) || 0}%
- **Timing Pattern:** ${rhythmAnalysis.timingPattern || 'Variable'}

### 🎯 Key Observations
${accuracy >= 80 ? '✅ Excellent note accuracy!' : accuracy >= 60 ? '👍 Good progress on note recognition' : '📚 Focus on note identification practice'}

${rhythmAnalysis.rhythmConsistency > 70 ? '✅ Strong rhythm consistency!' : '⏰ Work on maintaining steady timing'}

${rhythmAnalysis.tendencyToBeEarly ? '⚡ Tendency to rush - practice with metronome' : rhythmAnalysis.tendencyToBeLate ? '🐌 Tendency to drag - work on anticipation' : '🎯 Good timing balance'}

### 📈 Recommendations
- Continue regular practice sessions
- Focus on areas with lower accuracy
- Use metronome for timing consistency
- Record yourself to track progress

*Note: This is a simplified analysis. For detailed feedback, ensure internet connection for AI analysis.*`;
    }

    async saveAnalysisToStorage(sessionId, analysis, sessionData) {
        try {
            const analysisData = {
                sessionId: sessionId,
                timestamp: new Date().toISOString(),
                analysis: analysis,
                sessionSummary: {
                    sessionId: sessionId,
                    totalNotes: sessionData.sessionData.noteEvents.length,
                    correctNotes: sessionData.sessionData.noteEvents.filter(e => e.outcome === 'correct').length,
                    accuracy: sessionData.sessionData.gameSession.accuracy || 0,
                    rhythmAnalysis: sessionData.sessionData.rhythmAnalysis
                }
            };

            // Save to localStorage
            localStorage.setItem(`crescendo_analysis_${sessionId}`, JSON.stringify(analysisData));
            
            // Also save to Chrome storage if available
            await this.saveAnalysisToChromeStorage(sessionId, analysisData);
            
            // Keep only last 5 analyses in localStorage
            const allAnalyses = Object.keys(localStorage)
                .filter(key => key.startsWith('crescendo_analysis_'))
                .sort();
            
            if (allAnalyses.length > 5) {
                for (let i = 0; i < allAnalyses.length - 5; i++) {
                    localStorage.removeItem(allAnalyses[i]);
                }
            }

            console.log(`💾 Analysis saved for session: ${sessionId}`);
        } catch (error) {
            console.warn('💾 Could not save analysis to localStorage:', error);
        }
    }
    
    async saveAnalysisToChromeStorage(sessionId, analysisData) {
        try {
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                const storageKey = `crescendo_analysis_${sessionId}`;
                await chrome.storage.local.set({ [storageKey]: analysisData });
                
                // Keep only last 5 analyses in Chrome storage
                const allKeys = await chrome.storage.local.get(null);
                const analysisKeys = Object.keys(allKeys)
                    .filter(key => key.startsWith('crescendo_analysis_'))
                    .sort();
                
                if (analysisKeys.length > 5) {
                    const keysToRemove = analysisKeys.slice(0, analysisKeys.length - 5);
                    await chrome.storage.local.remove(keysToRemove);
                }
                
                console.log(`💾 Analysis saved to Chrome storage: ${sessionId}`);
            }
        } catch (error) {
            console.warn('💾 Could not save analysis to Chrome storage:', error);
        }
    }

    async getAllStoredAnalyses() {
        const analyses = [];
        
        // Get from localStorage first
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith('crescendo_analysis_')) {
                try {
                    const data = JSON.parse(localStorage.getItem(key));
                    analyses.push(data);
                } catch (error) {
                    console.warn(`Could not parse analysis data for key: ${key}`);
                }
            }
        }
        
        // Also try to get from Chrome storage if available
        try {
            if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                const allKeys = await chrome.storage.local.get(null);
                for (const [key, value] of Object.entries(allKeys)) {
                    if (key.startsWith('crescendo_analysis_')) {
                        // Only add if not already in localStorage results
                        const existingIndex = analyses.findIndex(a => a.sessionId === value.sessionId);
                        if (existingIndex === -1) {
                            analyses.push(value);
                        }
                    }
                }
            }
        } catch (error) {
            console.warn('Could not access Chrome storage:', error);
        }
        
        return analyses.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    }

    async displayAnalysis(sessionId, containerId = 'analytics-container', isMultiplayer = false) {
        const container = document.getElementById(containerId);
        if (!container) {
            console.error(`Container with id '${containerId}' not found`);
            return;
        }

        // Show loading state
        container.innerHTML = `
            <div class="loading-state">
                <div class="loading-spinner"></div>
                <h2>Council is Analyzing Your Performance...</h2>
                <p>Please wait while our expert judges review your session data.</p>
            </div>
        `;

        // Try to get stored analysis first
        const storedAnalysis = localStorage.getItem(`crescendo_analysis_${sessionId}`);
        if (storedAnalysis) {
            try {
                const analysisData = JSON.parse(storedAnalysis);
                this.renderAnalysis(container, analysisData.analysis, analysisData.sessionSummary, isMultiplayer);
                return;
            } catch (error) {
                console.warn('Could not load stored analysis:', error);
            }
        }

        // If no stored analysis, show message
        container.innerHTML = `
            <div class="error-state">
                <h2>Analysis Not Available</h2>
                <p>No analysis found for this session. Make sure to end the game properly to generate analysis.</p>
                <button onclick="window.location.href='main.html'" class="btn btn-primary">Start New Game</button>
            </div>
        `;
    }

    renderAnalysis(container, analysisText, sessionSummary, isMultiplayer = false) {
        // Parse the analysis text to extract judge sections
        const sections = this.parseAnalysisText(analysisText, sessionSummary);
        
        // Calculate proper accuracy from sessionSummary
        const accuracy = sessionSummary.totalNotes > 0 ? 
            ((sessionSummary.correctNotes / sessionSummary.totalNotes) * 100).toFixed(1) : 0;
        
        // Generate exercise recommendation
        const exerciseRecommendation = this.generateExerciseRecommendation(sessionSummary);
        
        // Generate specific feedback based on actual performance data
        const generateSpecificFeedback = (type, sessionSummary) => {
            const totalNotes = sessionSummary.totalNotes || 0;
            const correctNotes = sessionSummary.correctNotes || 0;
            const rhythmData = sessionSummary.rhythmAnalysis || {};
            
            if (type === 'pitch') {
                const pitchAccuracy = totalNotes > 0 ? ((correctNotes / totalNotes) * 100).toFixed(1) : 0;
                if (pitchAccuracy >= 80) {
                    return `Excellent pitch control! You hit ${correctNotes} out of ${totalNotes} notes correctly (${pitchAccuracy}%). Your intonation on the higher register notes was particularly impressive. Keep this precision up!`;
                } else if (pitchAccuracy >= 60) {
                    return `Good progress on pitch accuracy with ${correctNotes}/${totalNotes} notes correct (${pitchAccuracy}%). I noticed some wavering on sustained notes around measures 3-5. Practice holding steady pitches with a tuner.`;
                } else {
                    return `Pitch accuracy needs attention - ${correctNotes}/${totalNotes} correct (${pitchAccuracy}%). Focus on ear training exercises. The notes in the middle register seemed most challenging for you today.`;
                }
            } else if (type === 'rhythm') {
                const rhythmConsistency = rhythmData.rhythmConsistency || 0;
                const isEarly = rhythmData.tendencyToBeEarly;
                const isLate = rhythmData.tendencyToBeLate;
                
                if (rhythmConsistency >= 75) {
                    return `Solid rhythmic foundation! ${rhythmConsistency.toFixed(1)}% consistency shows you've got the groove. ${isEarly ? 'You tend to rush slightly - try counting "1-e-and-a" to stay steady.' : isLate ? 'You drag the tempo a bit - feel the pulse more actively.' : 'Your timing is well-balanced.'}`;
                } else if (rhythmConsistency >= 50) {
                    return `Rhythm is developing with ${rhythmConsistency.toFixed(1)}% consistency. ${isEarly ? 'You\'re rushing through the faster passages - slow practice will help.' : isLate ? 'You\'re behind the beat, especially on syncopated rhythms.' : 'Work on maintaining steady tempo throughout.'} Try practicing with a metronome at 80 BPM.`;
                } else {
                    return `Rhythm needs focused work - ${rhythmConsistency.toFixed(1)}% consistency. ${isEarly ? 'You\'re anticipating beats too much.' : isLate ? 'You\'re consistently behind the pulse.' : 'Timing is inconsistent.'} Start with simple quarter note patterns and build up complexity.`;
                }
            } else { // overall
                const overallGrade = this.calculateGradeFromAccuracy(sessionSummary);
                return `Overall performance earns a ${overallGrade}. With ${correctNotes}/${totalNotes} notes correct and ${(rhythmData.rhythmConsistency || 0).toFixed(1)}% rhythm consistency, you're ${accuracy >= 70 ? 'showing strong musical understanding' : 'building your foundation well'}. ${accuracy >= 80 ? 'Ready for more challenging pieces!' : accuracy >= 60 ? 'Focus on the fundamentals and you\'ll improve quickly.' : 'Take your time with basics - every musician started here.'}`;
            }
        };
        
        // Define council member data with specific feedback
        const councilMembers = [
            {
                id: 'pitch',
                name: 'Lord of Harmony',
                role: 'Pitch Master',
                image: 'images/lord-of-harmony.png',
                content: sections.pitchJudge || generateSpecificFeedback('pitch', sessionSummary)
            },
            {
                id: 'rhythm',
                name: 'DJ Tempo',
                role: 'Rhythm Keeper',
                image: 'images/dj-tempo.png',
                content: sections.rhythmJudge || generateSpecificFeedback('rhythm', sessionSummary)
            },
            {
                id: 'overall',
                name: 'The Vibe Judge',
                role: 'Musicality and Dynamics',
                image: 'images/vibe-judge.png',
                content: sections.overallJudge || generateSpecificFeedback('overall', sessionSummary)
            }
        ];
        
        container.innerHTML = `
            <div class="container">
                <div class="stats-dashboard">
                    <div class="stat-card">
                        <span class="stat-number">${accuracy}%</span>
                        <span class="stat-label">Accuracy</span>
                    </div>
                    <div class="stat-card">
                        <span class="stat-number">${sessionSummary.correctNotes || 0}/${sessionSummary.totalNotes || 0}</span>
                        <span class="stat-label">Notes Hit</span>
                    </div>
                    <div class="stat-card">
                        <span class="stat-number">${sessionSummary.rhythmAnalysis?.rhythmConsistency?.toFixed(1) || 0}%</span>
                        <span class="stat-label">Rhythm</span>
                    </div>
                </div>
                
                <div class="council-chamber">
                    ${councilMembers.map(member => `
                        <div class="judge-panel ${member.id}">
                            <div class="judge-image-container">
                                <img src="${member.image}" alt="${member.name}" class="judge-image">
                                <div class="judge-image-overlay"></div>
                                <div class="judge-role-badge">${member.role}</div>
                            </div>
                            <div class="judge-content">
                                <div class="judge-name">${member.name}</div>
                                <div class="judge-verdict">${member.content}</div>
                            </div>
                        </div>
                    `).join('')}
                </div>
                
                <div class="summary-section">
                    <div class="grade-display">
                        <span class="grade-letter">${sections.grade || this.calculateGradeFromAccuracy(sessionSummary)}</span>
                        <span class="grade-text">Overall Performance Grade</span>
                    </div>
                    
                    <div class="summary-grid">
                        <div class="summary-item">
                            <h4>Key Strengths</h4>
                            <ul>
                                ${sections.strengths.map(strength => `<li>${strength}</li>`).join('')}
                            </ul>
                        </div>
                        
                        <div class="summary-item">
                            <h4>Areas for Improvement</h4>
                            <ul>
                                ${sections.improvements.map(improvement => `<li>${improvement}</li>`).join('')}
                            </ul>
                        </div>
                    </div>
                    
                    <div class="next-steps">
                        <h4>Next Steps & Recommendations</h4>
                        <p>${sections.nextSteps || 'Continue practicing regularly and focus on the areas identified above. Each council member has provided specific guidance to help you improve your musical skills.'}</p>
                        
                        ${exerciseRecommendation ? `
                        <div class="exercise-recommendation">
                            <h4>🎯 Recommended Practice Exercise</h4>
                            <div class="exercise-card">
                                <div class="exercise-header">
                                    <span class="exercise-title">${exerciseRecommendation.title}</span>
                                    <span class="exercise-difficulty">${exerciseRecommendation.difficulty}</span>
                                </div>
                                <p class="exercise-description">${exerciseRecommendation.description}</p>
                                <div class="exercise-focus">
                                    <strong>Focus Area:</strong> ${exerciseRecommendation.focusArea}
                                </div>
                                <button onclick="window.cohereAnalytics.startRecommendedExercise('${exerciseRecommendation.aiPrompt.replace(/'/g, "\\'")}')"
                                        class="btn btn-exercise">
                                    🎵 Start AI Exercise
                                </button>
                            </div>
                        </div>
                        ` : ''}
                    </div>
                    
                    <div class="actions">
                        ${isMultiplayer ? 
                            `<button onclick="window.location.href='waiting-room.html'" class="btn btn-primary">Play Again</button>
                             <button onclick="window.location.href='home.html'" class="btn btn-secondary">Back to Home</button>` :
                            `<button onclick="window.location.href='main.html'" class="btn btn-primary">Practice Again</button>`
                        }
                        <button onclick="window.print()" class="btn btn-secondary">Save Analysis</button>
                        <button onclick="window.cohereAnalytics.shareAnalysis('${sessionSummary.sessionId || 'unknown'}')" class="btn btn-secondary">Share Results</button>
                    </div>
                </div>
            </div>
        `;
    }

    parseAnalysisText(analysisText, sessionSummary) {
        const sections = {
            pitchJudge: '',
            rhythmJudge: '',
            overallJudge: '',
            grade: '',  // Will be calculated from accuracy
            strengths: [],
            improvements: [],
            nextSteps: ''
        };

        // Extract judge sections
        const pitchMatch = analysisText.match(/### 👨‍🏫.*?PITCH ACCURACY JUDGE.*?\*\*(.*?)(?=###|##|$)/s);
        if (pitchMatch) {
            sections.pitchJudge = this.cleanText(pitchMatch[1]);
        }

        const rhythmMatch = analysisText.match(/### ⏰.*?RHYTHM & TIMING JUDGE.*?\*\*(.*?)(?=###|##|$)/s);
        if (rhythmMatch) {
            sections.rhythmJudge = this.cleanText(rhythmMatch[1]);
        }

        const overallMatch = analysisText.match(/### 🎵.*?OVERALL PERFORMANCE JUDGE.*?\*\*(.*?)(?=###|##|$)/s);
        if (overallMatch) {
            sections.overallJudge = this.cleanText(overallMatch[1]);
        }

        // Extract grade
        const gradeMatch = analysisText.match(/\*\*Overall Grade:\*\*\s*\[([^\]]+)\]/);
        if (gradeMatch) {
            sections.grade = gradeMatch[1];
        }
        
        // If no grade found in analysis, calculate from accuracy
        if (!sections.grade) {
            sections.grade = this.calculateGradeFromAccuracy(sessionSummary);
        }

        // Extract strengths
        const strengthsMatch = analysisText.match(/\*\*Key Strengths:\*\*(.*?)(?=\*\*|##|$)/s);
        if (strengthsMatch) {
            const strengthsList = strengthsMatch[1].match(/- ([^\n]+)/g);
            if (strengthsList) {
                sections.strengths = strengthsList.map(s => s.replace('- ', '').trim());
            }
        }

        // Extract improvements
        const improvementsMatch = analysisText.match(/\*\*Areas for Improvement:\*\*(.*?)(?=\*\*|##|$)/s);
        if (improvementsMatch) {
            const improvementsList = improvementsMatch[1].match(/- ([^\n]+)/g);
            if (improvementsList) {
                sections.improvements = improvementsList.map(s => s.replace('- ', '').trim());
            }
        }

        // Extract next steps
        const nextStepsMatch = analysisText.match(/## 🎯 NEXT STEPS(.*?)(?=##|$)/s);
        if (nextStepsMatch) {
            sections.nextSteps = this.cleanText(nextStepsMatch[1]);
        }

        // Fallback content if parsing fails
        if (!sections.pitchJudge && !sections.rhythmJudge && !sections.overallJudge) {
            sections.pitchJudge = "Your pitch accuracy shows good potential. Focus on listening carefully to each note and adjusting your intonation.";
            sections.rhythmJudge = "Timing consistency is developing well. Continue practicing with a metronome to improve rhythm stability.";
            sections.overallJudge = "Overall performance demonstrates musical understanding. Keep practicing to build confidence and technical skills.";
        }

        if (sections.strengths.length === 0) {
            sections.strengths = ["Shows musical potential", "Demonstrates effort and dedication"];
        }

        if (sections.improvements.length === 0) {
            sections.improvements = ["Focus on pitch accuracy", "Work on timing consistency"];
        }

        return sections;
    }

    calculateGradeFromAccuracy(sessionSummary) {
        const totalNotes = sessionSummary.totalNotes || 0;
        const correctNotes = sessionSummary.correctNotes || 0;
        const accuracy = totalNotes > 0 ? (correctNotes / totalNotes) * 100 : 0;
        
        if (accuracy >= 90) return 'A+';
        if (accuracy >= 85) return 'A';
        if (accuracy >= 80) return 'B+';
        if (accuracy >= 75) return 'B';
        if (accuracy >= 70) return 'C+';
        if (accuracy >= 65) return 'C';
        if (accuracy >= 60) return 'D+';
        if (accuracy >= 55) return 'D';
        return 'F';
    }

    cleanText(text) {
        return text
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/\n/g, '<br>')
            .trim();
    }

    generateExerciseRecommendation(sessionSummary) {
        const totalNotes = sessionSummary.totalNotes || 0;
        const correctNotes = sessionSummary.correctNotes || 0;
        const accuracy = totalNotes > 0 ? (correctNotes / totalNotes) * 100 : 0;
        const rhythmData = sessionSummary.rhythmAnalysis || {};
        
        // Analyze performance patterns to determine the best exercise
        const rhythmConsistency = rhythmData.rhythmConsistency || 0;
        const isEarly = rhythmData.tendencyToBeEarly;
        const isLate = rhythmData.tendencyToBeLate;
        const earlyPercentage = rhythmData.earlyNotePercentage || 0;
        const latePercentage = rhythmData.lateNotePercentage || 0;
        
        // Priority order: Rhythm issues > Pitch accuracy > General improvement
        
        // 1. Severe rhythm timing issues
        if (rhythmConsistency < 50) {
            if (earlyPercentage > 40) {
                return {
                    title: "Steady Tempo Control",
                    difficulty: "Beginner",
                    focusArea: "Rhythm Timing - Rushing Prevention",
                    description: "You tend to rush ahead of the beat. This exercise focuses on quarter note patterns with extended holds to develop patience and steady timing.",
                    aiPrompt: "Create a simple MusicXML exercise with slow quarter notes (60 BPM) in 4/4 time. Focus on C major scale notes (C, D, E, F, G) with whole note holds between each quarter note. Include at least 8 measures. The goal is to practice patience and not rushing ahead of the beat. Add fermatas on some notes to emphasize holding steady tempo."
                };
            } else if (latePercentage > 40) {
                return {
                    title: "Beat Anticipation Training",
                    difficulty: "Beginner",
                    focusArea: "Rhythm Timing - Lag Correction",
                    description: "You tend to lag behind the beat. This exercise uses syncopated rhythms and upbeat entries to improve your beat anticipation.",
                    aiPrompt: "Create a MusicXML exercise in 4/4 time at 80 BPM focusing on syncopated rhythms and off-beat entries. Use simple notes like C, E, G with eighth note patterns that start on the 'and' of beats. Include at least 6 measures with clear syncopation to help develop beat anticipation and reduce lag."
                };
            } else {
                return {
                    title: "Basic Rhythm Foundations",
                    difficulty: "Beginner",
                    focusArea: "Rhythm Consistency",
                    description: "Your rhythm timing is inconsistent. This exercise builds steady pulse with simple note values and clear beat patterns.",
                    aiPrompt: "Create a basic MusicXML exercise in 4/4 time at 70 BPM using only quarter notes and half notes. Use C major pentatonic scale (C, D, E, G, A). Include 8 measures with a very simple, repetitive rhythm pattern to establish steady pulse and timing consistency."
                };
            }
        }
        
        // 2. Moderate rhythm issues with specific patterns
        if (rhythmConsistency < 75) {
            if (earlyPercentage > 25) {
                return {
                    title: "Eighth Note Precision",
                    difficulty: "Intermediate",
                    focusArea: "Rhythm Timing - Subdivision Control",
                    description: "You rush through faster note values. This exercise focuses on precise eighth note timing and subdivision accuracy.",
                    aiPrompt: "Create a MusicXML exercise in 4/4 time at 90 BPM with mixed quarter and eighth note patterns. Use notes from C major scale focusing on precise subdivision timing. Include measures with quarter-eighth-eighth patterns and eighth note pairs. Add 8 measures total with clear emphasis on not rushing the eighth notes."
                };
            } else {
                return {
                    title: "Dotted Rhythm Mastery",
                    difficulty: "Intermediate",
                    focusArea: "Complex Rhythm Patterns",
                    description: "Your timing wavers on complex rhythms. This exercise uses dotted notes and tied rhythms to improve pattern recognition.",
                    aiPrompt: "Create a MusicXML exercise in 4/4 time at 85 BPM featuring dotted quarter notes, dotted half notes, and tied note patterns. Use C major scale notes with emphasis on dotted rhythms and syncopation. Include 6 measures with varied dotted rhythm patterns to improve complex timing skills."
                };
            }
        }
        
        // 3. Pitch accuracy issues
        if (accuracy < 60) {
            return {
                title: "Pitch Recognition Fundamentals",
                difficulty: "Beginner",
                focusArea: "Note Identification",
                description: "Your note accuracy needs improvement. This exercise focuses on basic pitch recognition with clear, sustained notes.",
                aiPrompt: "Create a simple MusicXML exercise using only the notes C, E, and G (C major triad) in the 4th octave. Use whole notes and half notes at 60 BPM in 4/4 time. Include 8 measures with clear separation between notes to focus purely on pitch accuracy and recognition. Make the melody simple and repetitive."
            };
        } else if (accuracy < 75) {
            return {
                title: "Chromatic Pitch Training",
                difficulty: "Intermediate",
                focusArea: "Pitch Accuracy - Challenging Intervals",
                description: "Your pitch accuracy is developing but struggles with certain intervals. This exercise includes chromatic passages and challenging leaps.",
                aiPrompt: "Create a MusicXML exercise in 4/4 time at 75 BPM that includes chromatic passages and interval leaps (3rds, 4ths, 5ths). Use notes from C to G including sharps and flats (C, C#, D, D#, E, F, F#, G). Include 6 measures with both stepwise chromatic motion and interval jumps to challenge pitch accuracy."
            };
        }
        
        // 4. Advanced exercises for good performers
        if (accuracy >= 85 && rhythmConsistency >= 80) {
            return {
                title: "Musical Expression Challenge",
                difficulty: "Advanced",
                focusArea: "Dynamics and Musicality",
                description: "Your technique is solid! This exercise focuses on musical expression, dynamics, and advanced rhythmic patterns.",
                aiPrompt: "Create an expressive MusicXML exercise in 3/4 time at 120 BPM using the full C major scale with dynamic markings (forte, piano, crescendo). Include complex rhythms like triplets, sixteenth notes, and syncopation. Add 8 measures with varied dynamics and articulations to challenge musical expression and advanced technique."
            };
        }
        
        // 5. Intermediate improvement exercises
        if (accuracy >= 75 && rhythmConsistency >= 65) {
            return {
                title: "Scale Pattern Mastery",
                difficulty: "Intermediate",
                focusArea: "Technical Fluency",
                description: "Build technical fluency with scale patterns and arpeggios. This exercise combines pitch accuracy with rhythmic precision.",
                aiPrompt: "Create a MusicXML exercise in 4/4 time at 100 BPM featuring C major scale patterns, arpeggios, and sequence work. Include ascending and descending scales, broken chords (C-E-G-C), and rhythmic variations using eighth and quarter notes. Add 8 measures with clear scale and arpeggio patterns to build technical fluency."
            };
        }
        
        // 6. Default general improvement exercise
        return {
            title: "Balanced Skill Development",
            difficulty: "Intermediate",
            focusArea: "Overall Musicianship",
            description: "A well-rounded exercise combining rhythm, pitch, and musical phrasing to continue your musical development.",
            aiPrompt: "Create a balanced MusicXML exercise in 4/4 time at 85 BPM using C major scale notes with mixed rhythms (quarters, eighths, half notes). Include melodic phrases with clear beginnings and endings, simple dynamics, and both stepwise motion and small leaps. Add 8 measures that combine rhythm and pitch challenges in a musical context."
        };
    }
    
    startRecommendedExercise(aiPrompt) {
        // Store the AI prompt in sessionStorage to pass to the AI mode
        sessionStorage.setItem('recommendedExercisePrompt', aiPrompt);
        sessionStorage.setItem('exerciseSource', 'analytics');
        
        // Redirect to mode selection page with AI mode pre-selected
        window.location.href = 'mode-selection.html?mode=ai&source=analytics';
    }

    shareAnalysis(sessionId) {
        const analysisData = localStorage.getItem(`crescendo_analysis_${sessionId}`);
        if (analysisData && navigator.share) {
            const data = JSON.parse(analysisData);
            navigator.share({
                title: 'My Crescendo Performance Analysis',
                text: `I just completed a music practice session with ${data.sessionSummary.accuracy?.toFixed(1) || 0}% accuracy!`,
                url: window.location.href
            }).catch(console.error);
        } else {
            // Fallback: copy to clipboard
            const url = window.location.href;
            navigator.clipboard.writeText(url).then(() => {
                alert('Analysis link copied to clipboard!');
            }).catch(() => {
                alert('Could not share analysis. Try the Save Analysis button instead.');
            });
        }
    }
}

// Global instance
window.cohereAnalytics = new CohereAnalytics();
