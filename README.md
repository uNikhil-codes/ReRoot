# ReRoot 🌱

**Plant a tree. Take care of it. Earn rewards when it stays alive!**

Many people plant baby trees on Day 1, take one selfie, and forget to water them. **ReRoot** fixes that in a simple way:

> **No care = ₹0. Keep the tree alive = Earn virtual rewards!**

**HERE'S THE WORKING LIVE DEMO  : https://gentle-bonbon-1d36c5.netlify.app/ **
---

## Screenshots

### Home Dashboard (with rotating 3D tree!)
![ReRoot Home Dashboard](docs/screenshots/dashboard.png)

### Login (New Profile or Demo Mode)
![ReRoot Login](docs/screenshots/login.png)

### Tree Timeline
![ReRoot Milestone Timeline](docs/screenshots/timeline.png)

### Withdraw (UPI or Bank Transfer — Demo)
![ReRoot Withdraw Modal](docs/screenshots/withdraw.png)

---

## How It Works (Easy Steps)

![ReRoot User Workflow](docs/screenshots/workflow.png)

1. **Sign in** — Make a fresh profile, or try the **Demo Account**.
2. **Add your tree** — Pick **Plant new** or **Adopt existing**.
3. **Day-00 photo** — Upload a starter photo. Our 5 checks turn the tree **active** (`₹0`).
4. **Day-30 check** — Add a new photo after 30 days *(Demo mode has a skip-to-Day-30 button!)*. Get **`+₹20`** once.
5. **Need help watering?** — Lock **`₹10`** in a piggy bank (**escrow**) for a helper.
   - Your wallet goes **`₹20 → ₹10`**.
   - Helper uploads watering proof.
   - Tap **Approve** → Helper gets **`₹10`**, and you **still keep `₹10`**!
6. **Withdraw & Report** — Test **UPI / Bank Transfer** withdrawal and download your tree report.

---

## What's Inside

![ReRoot System Architecture](docs/screenshots/architecture.png)

- **3D Opening Movie** — Smoky city → `CO₂` clouds → living green forest waterfall & leaf (Three.js + WebGL).
- **Real 3D Tree Diorama** — Spin the floating tree island using free CC0 models from [Poly Haven](https://polyhaven.com/).
- **Works Offline** — Everything saves right inside your browser (`localStorage` + `IndexedDB`).

---

## Run On Your Computer

```bash
npm install
npm run dev
```

Or build for deployment:

```bash
npm run build
npm run preview
```

---

## Honest Note

This is a **Community Social Project (CSP)** student prototype.
Login, photo checks, helpers, wallet credits, and UPI/Bank withdrawals are **simulated locally** in your browser — no real money or backend server is used.

## Built With

React · TypeScript · Vite · Tailwind CSS · Framer Motion · Three.js · Poly Haven (CC0)
