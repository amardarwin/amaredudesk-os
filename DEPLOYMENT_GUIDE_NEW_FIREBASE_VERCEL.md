# 🚀 Fresh Deployment Guide: New Firebase Project + GitHub + Vercel (₹0 Zero Cost)

Follow these 4 clean steps to launch **AmaREduDesk All-In-One School App v6** on a brand-new isolated Firebase project (completely separate from any older app):

---

## Step 1: Create a Brand-New Firebase Project (₹0 Spark Plan)
1. Go to [https://console.firebase.google.com/](https://console.firebase.google.com/) and click **Create a project**.
2. Name it e.g. `smartedudesk-multischool-v6` (disable Google Analytics if not needed) → **Create**.
3. In the left menu:
   - **Build → Authentication → Get started** → Enable **Email/Password** sign-in.
   - **Build → Firestore Database → Create database** → Choose **Asia-South1 (Mumbai)** for fastest speed in Punjab/India → Start in **Production mode**.
4. Go to **Firestore Database → Rules** tab:
   - Copy the entire contents of `firestore.rules` from this ZIP and click **Publish**.
   - This enforces strict **Multi-School Tenant Isolation** (`belongsToSchool(schoolId)`) so thousands of schools stay 100% private.
5. Go to **Project Settings (⚙️) → General → Your apps → Add Web App (`</>`)**:
   - Register app name `SmartEduDesk Web` and copy the 6 `firebaseConfig` values.

---

## Step 2: Push Code to a New GitHub Repository
1. Unzip `AmaREduDesk_Complete_AllInOne_School_App_v6.zip` on your computer.
2. Create a new empty repository on [https://github.com/new](https://github.com/new) (e.g., `smartedudesk-school-v6`).
3. Upload the files (or run in terminal inside the unzipped folder):
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Multi-School v6 with 1-Page Auto-Fit PDF"
   git branch -M main
   git remote add origin https://github.com/<YOUR_USERNAME>/smartedudesk-school-v6.git
   git push -u origin main
   ```

---

## Step 3: Deploy on Vercel (₹0 Hobby Plan)
1. Go to [https://vercel.com/new](https://vercel.com/new) and import your new GitHub repository (`smartedudesk-school-v6`).
2. Framework Preset will auto-detect **Vite**.
3. Open **Environment Variables** and add the 6 keys from your NEW Firebase project (see `.env.example`):
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
4. Click **Deploy**! Within ~60 seconds your live HTTPS URL is ready.

---

## Step 4: Authorize Your Vercel Domain in Firebase
1. Copy your live Vercel URL (e.g., `smartedudesk-school-v6.vercel.app`).
2. In Firebase Console → **Authentication → Settings → Authorized domains** → Click **Add domain** and paste your Vercel domain.
3. Open your live app → Click **"New School? Register with UDISE / School Code"** to register your first school! Any other school can also register independently with their own UDISE code.
