const express = require('express');
const cors = require('cors');
const { YoutubeTranscript } = require('youtube-transcript');
const { getSubtitles } = require('youtube-captions-scraper');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const axios = require('axios');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Default API Key (can be overridden by user)
const DEFAULT_API_KEY = process.env.GEMINI_API_KEY;

// Middleware
app.use(cors());
app.use(express.json());

// Helper function to extract video ID from URL
function extractVideoId(url) {
    try {
        const input = url.trim();
        
        // If it's already a video ID (11 characters)
        if (/^[a-zA-Z0-9_-]{11}$/.test(input)) {
            return input;
        }
        
        // Extract from youtu.be URLs
        if (input.includes('youtu.be/')) {
            const match = input.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
            if (match) return match[1];
        }
        
        // Extract from youtube.com URLs
        if (input.includes('youtube.com')) {
            const match = input.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
            if (match) return match[1];
        }
        
        return input; // Try as-is
    } catch (error) {
        return null;
    }
}

// New Method: Fetch captions list from YouTube API and download directly
async function fetchTranscriptViaYouTubeAPI(videoId, apiKey) {
    try {
        console.log('   Trying via YouTube Data API v3...');
        
        // Get captions list
        const captionsListUrl = `https://www.googleapis.com/youtube/v3/captions?part=snippet&videoId=${videoId}&key=${apiKey}`;
        const captionsResponse = await axios.get(captionsListUrl);
        
        if (!captionsResponse.data.items || captionsResponse.data.items.length === 0) {
            throw new Error('No captions available for this video');
        }
        
        // Find English caption or first available
        let captionTrack = captionsResponse.data.items.find(item => 
            item.snippet.language === 'en' || item.snippet.language.startsWith('en')
        ) || captionsResponse.data.items[0];
        
        console.log(`   Found caption track: ${captionTrack.snippet.language}`);
        
        // Note: Downloading captions requires OAuth2, so this method won't work for direct download
        throw new Error('YouTube API requires OAuth2 for caption download');
    } catch (error) {
        throw new Error(`YouTube API failed: ${error.message}`);
    }
}

// New Method: Using a proxy API that works more reliably
async function fetchTranscriptViaProxyAPI(videoId) {
    try {
        console.log('   Trying via proxy API...');
        const response = await axios.get(`https://youtube-transcript3.p.rapidapi.com/transcript`, {
            params: { videoId: videoId },
            headers: {
                'X-RapidAPI-Key': 'DEMO', // Using demo mode
                'X-RapidAPI-Host': 'youtube-transcript3.p.rapidapi.com'
            },
            timeout: 10000
        });
        
        if (response.data && Array.isArray(response.data)) {
            const transcript = response.data.map(item => item.text || item.snippet).join(' ').replace(/\s+/g, ' ').trim();
            if (transcript.length > 0) {
                return transcript;
            }
        }
        throw new Error('No transcript data from proxy API');
    } catch (error) {
        throw new Error(`Proxy API failed: ${error.message}`);
    }
}

// API endpoint to get transcript
app.post('/api/transcript', async (req, res) => {
    try {
        const { videoUrl } = req.body;
        
        if (!videoUrl) {
            return res.status(400).json({ error: 'Video URL is required' });
        }

        const videoId = extractVideoId(videoUrl);
        
        if (!videoId) {
            return res.status(400).json({ error: 'Invalid YouTube URL' });
        }

        console.log(`📹 Attempting to fetch transcript for video ID: ${videoId}`);
        
        let transcript = null;
        let method = '';
        
        // Try Method 1: youtube-transcript library (most reliable)
        try {
            console.log('🔄 Method 1: Trying youtube-transcript library...');
            
            // First try without specifying language (gets default/first available)
            let transcriptData = null;
            try {
                console.log('   Trying default language...');
                transcriptData = await YoutubeTranscript.fetchTranscript(videoId);
                if (transcriptData && transcriptData.length > 0) {
                    console.log(`   ✅ Found transcript in default language`);
                }
            } catch (defaultError) {
                console.log(`   Default language failed, trying specific languages...`);
                
                // Try specific languages
                const languagesToTry = ['hi', 'en', 'hi-IN', 'en-US', 'en-GB', 'a.hi', 'a.en'];
                
                for (const lang of languagesToTry) {
                    try {
                        console.log(`   Trying ${lang}...`);
                        transcriptData = await YoutubeTranscript.fetchTranscript(videoId, {
                            lang: lang
                        });
                        if (transcriptData && transcriptData.length > 0) {
                            console.log(`   ✅ Found transcript in ${lang}`);
                            break;
                        }
                    } catch (e) {
                        // Silent fail, continue to next language
                    }
                }
            }
            
            console.log(`📊 Received ${transcriptData ? transcriptData.length : 0} transcript items`);
            
            if (transcriptData && transcriptData.length > 0) {
                transcript = transcriptData.map(item => item.text).join(' ').replace(/\s+/g, ' ').trim();
                method = 'youtube-transcript library';
                console.log('✅ Success with youtube-transcript library');
            } else {
                throw new Error('No transcript data from library');
            }
        } catch (libError) {
            console.log('❌ youtube-transcript library failed:', libError.message);
            
            // Try Method 2: youtube-captions-scraper with different languages
            try {
                console.log('🔄 Method 2: Trying youtube-captions-scraper...');
                let captions = null;
                
                // Try different language codes
                const languages = ['en', 'a.en', 'en-US', 'en-GB', 'hi', 'hi-IN'];
                
                for (const lang of languages) {
                    try {
                        console.log(`   Trying language: ${lang}`);
                        captions = await getSubtitles({
                            videoID: videoId,
                            lang: lang
                        });
                        if (captions && captions.length > 0) {
                            console.log(`   ✅ Found captions in ${lang}`);
                            break;
                        }
                    } catch (e) {
                        // Silent fail, try next language
                    }
                }
                
                // Try without language specification
                if (!captions || captions.length === 0) {
                    console.log('   Trying without language specification...');
                    try {
                        captions = await getSubtitles({ videoID: videoId });
                    } catch (e) {
                        // Silent fail
                    }
                }
                
                if (captions && captions.length > 0) {
                    transcript = captions.map(caption => caption.text).join(' ').replace(/\s+/g, ' ').trim();
                    method = 'youtube-captions-scraper';
                    console.log(`✅ Success with youtube-captions-scraper`);
                } else {
                    throw new Error('No captions found with any language');
                }
            } catch (captionError) {
                console.log('❌ youtube-captions-scraper failed:', captionError.message);
                
                // Try Method 3: Proxy API (fallback)
                try {
                    console.log('🔄 Method 3: Trying proxy API...');
                    transcript = await fetchTranscriptViaProxyAPI(videoId);
                    method = 'Proxy API';
                    console.log('✅ Success with proxy API');
                } catch (proxyError) {
                    console.log('❌ Proxy API failed:', proxyError.message);
                    
                    // Provide a detailed error message with suggestions
                    const errorMessage = `⚠️ Unable to fetch transcript automatically due to YouTube restrictions.

**Why this happens:**
YouTube has implemented strong anti-scraping measures that block automated transcript fetching.

**What you can do:**
1. Try these known working videos:
   - Khan Academy: https://www.youtube.com/watch?v=uhxtUt_-GyM
   - TED-Ed: https://www.youtube.com/watch?v=5MgBikgcWnY
   
2. Make sure the video:
   • Has captions/subtitles enabled (CC button available)
   • Is public and not age-restricted
   • Is not a live stream or premiere
   
3. Alternative: Use YouTube Data API with OAuth (requires setup)

**Technical details:** All methods (youtube-transcript, youtube-captions-scraper, proxy APIs) are currently blocked by YouTube.`;
                    
                    throw new Error(errorMessage);
                }
            }
        }

        if (!transcript || transcript.length === 0) {
            throw new Error('Transcript is empty');
        }

        console.log(`✅ Transcript fetched successfully using ${method} (${transcript.length} characters)`);
        
        res.json({ 
            success: true, 
            transcript,
            videoId,
            method
        });

    } catch (error) {
        console.error('❌ Transcript error:', error.message);
        res.status(500).json({ 
            error: error.message || 'Failed to fetch transcript',
            details: error.message 
        });
    }
});

// API endpoint to generate summary
app.post('/api/summary', async (req, res) => {
    try {
        const { transcript, apiKey } = req.body;
        
        if (!transcript) {
            return res.status(400).json({ error: 'Transcript is required' });
        }

        // Use provided API key or fall back to default
        const key = apiKey || DEFAULT_API_KEY;

        const genAI = new GoogleGenerativeAI(key);
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
        
        const prompt = `Please provide a concise summary (2-3 paragraphs) of the following video transcript:\n\n${transcript}`;
        const result = await model.generateContent(prompt);
        const response = await result.response;
        const summary = response.text();
        
        console.log('✅ Summary generated');
        res.json({ success: true, summary });

    } catch (error) {
        console.error('Summary error:', error);
        res.status(500).json({ 
            error: 'Failed to generate summary',
            details: error.message 
        });
    }
});

// API endpoint to generate key points
app.post('/api/keypoints', async (req, res) => {
    try {
        const { transcript, apiKey } = req.body;
        
        if (!transcript) {
            return res.status(400).json({ error: 'Transcript is required' });
        }

        // Use provided API key or fall back to default
        const key = apiKey || DEFAULT_API_KEY;

        const genAI = new GoogleGenerativeAI(key);
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
        
        const prompt = `Extract the key points from this video transcript. Format as bullet points (•):\n\n${transcript}`;
        const result = await model.generateContent(prompt);
        const response = await result.response;
        const keyPoints = response.text();
        
        console.log('✅ Key points generated');
        res.json({ success: true, keyPoints });

    } catch (error) {
        console.error('Key points error:', error);
        res.status(500).json({ 
            error: 'Failed to generate key points',
            details: error.message 
        });
    }
});

// API endpoint to generate quiz
app.post('/api/quiz', async (req, res) => {
    try {
        const { transcript, apiKey } = req.body;
        
        if (!transcript) {
            return res.status(400).json({ error: 'Transcript is required' });
        }

        // Use provided API key or fall back to default
        const key = apiKey || DEFAULT_API_KEY;

        const genAI = new GoogleGenerativeAI(key);
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
        
        const prompt = `Create a quiz with 7 multiple choice questions based on this video transcript. Format each question as:
1. Question text?
   a) Option A
   b) Option B
   c) Option C
   **Answer:** correct_letter

Transcript:\n${transcript}`;
        const result = await model.generateContent(prompt);
        const response = await result.response;
        const quiz = response.text();
        
        console.log('✅ Quiz generated');
        res.json({ success: true, quiz });

    } catch (error) {
        console.error('Quiz error:', error);
        res.status(500).json({ 
            error: 'Failed to generate quiz',
            details: error.message 
        });
    }
});

// API endpoint to generate extra tips and insights
app.post('/api/insights', async (req, res) => {
    try {
        const { transcript, apiKey } = req.body;
        
        if (!transcript) {
            return res.status(400).json({ error: 'Transcript is required' });
        }

        // Use provided API key or fall back to default
        const key = apiKey || DEFAULT_API_KEY;

        const genAI = new GoogleGenerativeAI(key);
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
        
        const prompt = `Provide helpful tips and insights for learning the concepts discussed in this video transcript. Format as bullet points (•):\n\n${transcript}`;
        const result = await model.generateContent(prompt);
        const response = await result.response;
        const insights = response.text();
        
        console.log('✅ Insights generated');
        res.json({ success: true, insights });

    } catch (error) {
        console.error('Insights error:', error);
        res.status(500).json({ 
            error: 'Failed to generate insights',
            details: error.message 
        });
    }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'Backend is running!' });
});

app.listen(PORT, () => {
    console.log(`✅ Backend server running on http://localhost:${PORT}`);
});
