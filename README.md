<div align="center">

<img src="https://res.cloudinary.com/dlsf5iyct/image/upload/v1771428505/ChatGPT_Image_Feb_18_2026_08_53_28_PM_asdfghjk_bmefnx.png" alt="TravelHub India Logo" width="100" style="border-radius: 16px;" />

# 🇮🇳 TravelHub India

**A complete travel booking web app — buses, trains & flights across India.**  
No backend. No framework. Just HTML, CSS, and JavaScript.

[![HTML](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/HTML)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=for-the-badge)](LICENSE)

[View Demo](#-getting-started) · [Report Bug](https://github.com/ssrssudharshanreddy/Travel-Hub-India/issues) · [Request Feature](https://github.com/ssrssudharshanreddy/Travel-Hub-India/issues)

</div>

---

## 📌 Table of Contents

- [About the Project](#-about-the-project)
- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [User Flow](#-user-flow)
- [Pages Overview](#-pages-overview)
- [Admin Panel](#-admin-panel)
- [Contributing](#-contributing)
- [Contact](#-contact)
- [License](#-license)

---

## 📖 About the Project

**TravelHub India** is a fully client-side travel booking platform built with pure HTML, Tailwind CSS, and Vanilla JavaScript. It simulates a real-world travel portal where users can:

- Search buses, trains, and flights between Indian cities
- Select seats or passenger count
- Fill passenger details and proceed through a payment flow
- View and manage their booking history

All data is stored in the browser using `localStorage` and `sessionStorage` — no server or database required.

> ⚡ Great for learning, portfolio projects, or as a frontend template for a travel app.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🔍 Multi-modal Search | Search buses, trains & flights with from/to city and date |
| 💺 Seat Selection | Interactive seat map for buses; class & passenger count for trains/flights |
| 👤 Passenger Details | Per-passenger form with name, age, gender validation |
| 💳 Payment Flow | Simulated payment with fare breakdown (base + GST + convenience fee) |
| ✅ Booking Confirmation | Booking ID generation and success screen |
| 📋 My Bookings | Full history with status (confirmed / cancelled) |
| 🔐 Authentication | Sign up, log in, and password reset — all client-side |
| 👨‍💼 Admin Dashboard | View all bookings, manage routes, monitor activity |
| 📱 Responsive Design | Mobile-first layout using Tailwind CSS |
| 📄 Policy Pages | Help Center, Terms, Privacy, Refund Policy, Contact |

---

## 🛠 Tech Stack

| Technology | Role |
|---|---|
| **HTML5** | Page structure and content |
| **Tailwind CSS** (CDN) | Utility-first styling and responsive layout |
| **Font Awesome** (CDN) | Icons |
| **Vanilla JavaScript** | Interactivity, routing, form validation |
| **`auth.js`** | Client-side authentication using `localStorage` |
| **`database.js`** | In-browser data layer — users, bookings, routes |
| **`sessionStorage`** | Passes search params and booking data between pages |

> 🚫 No Node.js · No React · No backend · No build step required

---

## 📁 Project Structure

```
Travel-Hub-India/
│
├── 📄 index.html              # Landing page
├── 📄 login.html              # Login
├── 📄 signup.html             # Registration
├── 📄 reset-password.html     # Password reset
│
├── 📄 home.html               # Dashboard — search + recent bookings
├── 📄 search-results.html     # Bus / Train / Flight results
├── 📄 booking.html            # Seat selection + passenger details
├── 📄 payment.html            # Payment summary & confirmation
├── 📄 booking-success.html    # Post-booking success screen
├── 📄 booking-details.html    # Single booking detail view
├── 📄 my-bookings.html        # Booking history
├── 📄 profile.html            # User account management
│
├── 📄 admin.html              # Admin dashboard
│
├── 📄 blog.html               # Travel blog
├── 📄 careers.html            # Careers page
├── 📄 contact.html            # Contact form
├── 📄 help-center.html        # FAQ & help
├── 📄 terms.html              # Terms & Conditions
├── 📄 privacy.html            # Privacy Policy
├── 📄 refund-policy.html      # Refund Policy
│
├── ⚙️  auth.js                # Auth logic (login, signup, session guards)
└── ⚙️  database.js            # Data layer (bookings, routes, users)
```

---

## 🚀 Getting Started

No installation or build process needed.

### Option 1 — Open directly in browser

```bash
git clone https://github.com/ssrssudharshanreddy/Travel-Hub-India.git
cd Travel-Hub-India
# Double-click index.html, or open it in any browser
```

### Option 2 — Serve locally (recommended)

Using Python:
```bash
python -m http.server 8000
```

Using Node.js:
```bash
npx serve .
```

Then open **http://localhost:8000** in your browser.

---

## 🔄 User Flow

```
index.html  ──►  signup.html / login.html
                        │
                        ▼
                   home.html  (auth-guarded)
                        │
             ┌──────────┼──────────┐
             ▼          ▼          ▼
           Buses      Trains    Flights
             └──────────┼──────────┘
                        │
                        ▼
              search-results.html
                        │
                        ▼
                  booking.html
               (seats + passengers)
                        │
                        ▼
                  payment.html
                        │
                        ▼
             booking-success.html
                        │
                        ▼
               my-bookings.html
```

---

## 📄 Pages Overview

| Page | Description |
|---|---|
| `index.html` | Public landing / welcome page |
| `login.html` | User login form |
| `signup.html` | New user registration |
| `reset-password.html` | Password recovery |
| `home.html` | Main dashboard with search bar and recent bookings |
| `search-results.html` | Filtered list of available buses / trains / flights |
| `booking.html` | Seat selector (bus) or passenger count + class (train/flight), passenger details form |
| `payment.html` | Fare breakdown with GST, convenience fee, and total |
| `booking-success.html` | Booking confirmation with booking ID |
| `booking-details.html` | Detailed view of a single booking |
| `my-bookings.html` | Full booking history with status |
| `profile.html` | Manage account info |
| `admin.html` | Admin panel — all bookings, routes, analytics |

---

## 🛡 Admin Panel

Access `admin.html` directly to use the admin dashboard. It provides:

- 📊 Overview of all bookings across all users
- 🗺 Popular routes and revenue data
- 🚌 Transport listing management

> In a production setup, this page would be protected by role-based access control.

---

## 🤝 Contributing

Contributions are welcome! Here's how:

1. **Fork** this repository
2. **Create** a branch: `git checkout -b feature/your-feature`
3. **Commit** your changes: `git commit -m "Add: your feature description"`
4. **Push** to your fork: `git push origin feature/your-feature`
5. **Open** a Pull Request

Please keep each PR focused on a single feature or fix.

---

## 📬 Contact

Built by **[@ssrssudharshanreddy](https://github.com/ssrssudharshanreddy)**

- 📧 support@travelhub.in
- 📞 1800-123-4567

Feel free to open an [issue](https://github.com/ssrssudharshanreddy/Travel-Hub-India/issues) for bugs or feature requests.

---

## 📜 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

<div align="center">
  Made with ❤️ for travelers across India 🇮🇳
  <br/>
  <sub>⭐ Star this repo if you found it helpful!</sub>
</div>
