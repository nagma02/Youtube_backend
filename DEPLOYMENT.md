# YouTube Learning Assistant - Backend Deployment

## 🚀 Backend Deployment Guide

The backend is a Node.js Express server that handles YouTube transcript extraction and AI-powered content generation.

### Prerequisites

- Git and GitHub account
- A Gemini API key from https://makersuite.google.com/app/apikey

### Environment Variables

Create a `.env` file in the `backend/` directory with:

```env
PORT=5000
GEMINI_API_KEY=your_gemini_api_key_here
```

---

## Deployment Options

### Option 1: Deploy to Render (Recommended - Free Tier Available)

1. **Create Render Account**
   - Go to https://render.com
   - Sign up with GitHub

2. **Create New Web Service**
   - Click "New +" → "Web Service"
   - Connect your GitHub repository
   - Configure:
     - **Name**: `youtube-learning-backend`
     - **Root Directory**: `backend`
     - **Environment**: `Node`
     - **Build Command**: `npm install`
     - **Start Command**: `node server.js`

3. **Add Environment Variables**
   - In Render dashboard, go to "Environment"
   - Add: `GEMINI_API_KEY` with your API key
   - Add: `PORT` = `5000` (optional, Render sets this automatically)

4. **Deploy**
   - Click "Create Web Service"
   - Your backend will be live at: `https://your-app-name.onrender.com`

---

### Option 2: Deploy to Railway

1. **Create Railway Account**
   - Go to https://railway.app
   - Sign up with GitHub

2. **New Project**
   - Click "New Project" → "Deploy from GitHub repo"
   - Select your repository
   - Railway will auto-detect Node.js

3. **Configure**
   - Set root directory to `backend`
   - Add environment variable: `GEMINI_API_KEY`

4. **Deploy**
   - Railway will automatically deploy
   - Get your URL from the deployment settings

---

### Option 3: Deploy to Heroku

1. **Install Heroku CLI**
   ```bash
   curl https://cli-assets.heroku.com/install.sh | sh
   ```

2. **Login to Heroku**
   ```bash
   heroku login
   ```

3. **Create Heroku App**
   ```bash
   heroku create youtube-learning-backend
   ```

4. **Set Environment Variables**
   ```bash
   heroku config:set GEMINI_API_KEY=your_api_key_here
   ```

5. **Deploy**
   ```bash
   git push heroku main
   ```

---

### Option 4: Deploy to Vercel

1. **Install Vercel CLI** (optional)
   ```bash
   npm install -g vercel
   ```

2. **Deploy via Vercel Dashboard**
   - Go to https://vercel.com
   - Import your GitHub repository
   - Vercel will use the `vercel.json` configuration
   - Add `GEMINI_API_KEY` in environment variables

3. **Or Deploy via CLI**
   ```bash
   cd backend
   vercel
   ```

---

## Testing Your Deployment

Once deployed, test your backend:

```bash
# Replace YOUR_BACKEND_URL with your deployment URL
curl -X POST YOUR_BACKEND_URL/api/transcript \
  -H "Content-Type: application/json" \
  -d '{"videoUrl": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"}'
```

---

## Connecting Frontend to Backend

After deploying, update your frontend configuration:

1. In `frontend/src/App.js` or wherever the API URL is defined
2. Change:
   ```javascript
   const API_URL = 'YOUR_BACKEND_URL';
   ```

---

## Troubleshooting

### CORS Issues
If you get CORS errors, ensure backend has:
```javascript
app.use(cors());
```

### Port Issues
Make sure your backend uses `process.env.PORT`:
```javascript
const PORT = process.env.PORT || 5000;
```

### API Key Issues
- Verify `GEMINI_API_KEY` is set in environment variables
- Check API key is valid at https://makersuite.google.com/app/apikey

---

## Monitoring

- **Render**: Check logs in the dashboard
- **Railway**: View logs in project dashboard
- **Heroku**: `heroku logs --tail`
- **Vercel**: Check function logs in dashboard

---

## Cost

- **Render**: Free tier available (sleeps after inactivity)
- **Railway**: Free $5/month credit
- **Heroku**: Free tier discontinued, starts at $7/month
- **Vercel**: Free for hobby projects

**Recommended**: Start with Render or Railway for free hosting.
