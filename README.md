# 🥗 Cut Diet Planner

Personalized 7-day cutting diet web app for me.

## 🌐 Live Site

[https://saidul-islam98.github.io/cut-diet/](https://saidul-islam98.github.io/cut-diet/)

## ✨ Features

- 📅 Clickable day-by-day planner for all 7 days
- 🍽️ Interactive meal cards with recipe details
- 🛒 Scrollable grocery list grouped by category
- ✅ Shopping-trip checklists saved in the browser
- 🥣 Real meal images from local assets
- 🔎 Search and protein filtering
- 📋 Meal prep, snacks, substitutions, and adjustment guidance
- 📱 Static responsive site suitable for GitHub Pages

## 🗂️ Project Structure

```text
.
├── index.html
├── styles.css
├── app.js
├── data/
│   └── plan.json
└── assets/
    └── meals/
```

## ▶️ Run Locally

From the project directory:

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

## 🧠 Notes

- The app is fully static and does not require a backend.
- Checklist state is stored in `localStorage` in the browser.
- The meal plan content is rendered from `data/plan.json`.

