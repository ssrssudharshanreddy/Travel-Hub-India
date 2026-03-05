// TravelHub India - Authentication, Session, and Security Layer

const TH_SECURITY = {
    sessionTtlMs: 12 * 60 * 60 * 1000,
    inactivityTtlMs: 45 * 60 * 1000,
    maxFailedLogins: 5,
    lockoutMs: 15 * 60 * 1000
};

function readJson(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch {
        return fallback;
    }
}

function writeJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

function normalizeEmail(email) {
    return (email || "").trim().toLowerCase();
}

function sanitizeText(value) {
    return String(value || "").trim().replace(/\s+/g, " ");
}

function nowIso() {
    return new Date().toISOString();
}

function logSecurityEvent(type, payload = {}) {
    const logs = readJson("travelhub_audit_logs", []);
    logs.push({
        id: "LOG_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8),
        type,
        payload,
        createdAt: nowIso()
    });
    if (logs.length > 500) logs.splice(0, logs.length - 500);
    writeJson("travelhub_audit_logs", logs);
}

function initializeStorage() {
    const ADMIN_EMAIL = "admin@travelhub.in";
    const ADMIN_PASSWORD = "Nskipd@3";
    const users = readJson("travelhub_users", null);

    if (!users) {
        const seededUsers = [
            {
                id: generateId(),
                userName: "Admin User",
                firstName: "Admin",
                lastName: "User",
                userEmail: ADMIN_EMAIL,
                userPhone: "9876543210",
                userPassword: ADMIN_PASSWORD,
                role: "admin",
                registeredDate: nowIso(),
                isVerified: true,
                failedLogins: 0,
                lockedUntil: null,
                consentAcceptedAt: nowIso()
            }
        ];
        writeJson("travelhub_users", seededUsers);
    } else {
        let mutated = false;
        users.forEach((u) => {
            const normalized = normalizeEmail(u.userEmail);
            if (u.userEmail !== normalized) {
                u.userEmail = normalized;
                mutated = true;
            }
            if (!u.failedLogins && u.failedLogins !== 0) {
                u.failedLogins = 0;
                mutated = true;
            }
            if (u.lockedUntil === undefined) {
                u.lockedUntil = null;
                mutated = true;
            }
        });
        const admin = users.find((u) => u.role === "admin" && u.userEmail === ADMIN_EMAIL);
        if (admin && admin.userPassword !== ADMIN_PASSWORD) {
            admin.userPassword = ADMIN_PASSWORD;
            admin.passwordUpdatedAt = nowIso();
            mutated = true;
        }
        if (mutated) writeJson("travelhub_users", users);
    }

    if (!localStorage.getItem("travelhub_bookings")) writeJson("travelhub_bookings", []);
    if (!localStorage.getItem("travelhub_reset_tokens")) writeJson("travelhub_reset_tokens", []);
    if (!localStorage.getItem("travelhub_audit_logs")) writeJson("travelhub_audit_logs", []);
    if (!localStorage.getItem("travelhub_notifications")) writeJson("travelhub_notifications", []);
    if (!localStorage.getItem("travelhub_platform_settings")) {
        writeJson("travelhub_platform_settings", {
            platformName: "TravelHub India",
            supportEmail: "support@travelhub.in",
            supportPhone: "1800-123-4567",
            maintenanceMode: false,
            maintenanceMessage: "",
            lastUpdatedAt: nowIso()
        });
    }
}

function generateId() {
    return "TH_" + Date.now() + "_" + Math.random().toString(36).slice(2, 11);
}

function generateBookingId() {
    return "BK" + Date.now().toString().slice(-8) + Math.floor(Math.random() * 1000);
}

function registerUser(userData) {
    initializeStorage();
    const users = readJson("travelhub_users", []);

    const firstName = sanitizeText(userData.firstName);
    const lastName = sanitizeText(userData.lastName);
    const email = normalizeEmail(userData.email);
    const phone = sanitizeText(userData.phone).replace(/[^0-9]/g, "");
    const password = String(userData.password || "");

    if (users.some((user) => user.userEmail === email)) {
        return { success: false, message: "Email already registered. Please login or use forgot password." };
    }
    if (users.some((user) => String(user.userPhone || "").replace(/[^0-9]/g, "") === phone)) {
        return { success: false, message: "Phone number already registered." };
    }

    const user = {
        id: generateId(),
        userName: `${firstName} ${lastName}`.trim(),
        firstName,
        lastName,
        userEmail: email,
        userPhone: phone,
        userPassword: password,
        dateOfBirth: sanitizeText(userData.dob),
        gender: sanitizeText(userData.gender),
        state: sanitizeText(userData.state),
        role: "user",
        registeredDate: nowIso(),
        isVerified: true,
        profileComplete: true,
        failedLogins: 0,
        lockedUntil: null,
        consentAcceptedAt: nowIso()
    };

    users.push(user);
    writeJson("travelhub_users", users);
    logSecurityEvent("user_registered", { userId: user.id, email: user.userEmail });

    return {
        success: true,
        message: "Registration successful! Please login to continue.",
        user
    };
}

function buildSession(user) {
    const now = Date.now();
    return {
        sessionId: "SESS_" + now + "_" + Math.random().toString(36).slice(2, 8),
        userId: user.id,
        userName: user.userName,
        userEmail: user.userEmail,
        userPhone: user.userPhone,
        role: user.role,
        loginTime: new Date(now).toISOString(),
        lastActivity: new Date(now).toISOString(),
        expiresAt: new Date(now + TH_SECURITY.sessionTtlMs).toISOString()
    };
}

function loginUser(email, password) {
    initializeStorage();
    const normalizedEmail = normalizeEmail(email);
    const users = readJson("travelhub_users", []);
    const userIndex = users.findIndex((u) => u.userEmail === normalizedEmail);

    if (userIndex === -1) {
        logSecurityEvent("login_failed_unknown_user", { email: normalizedEmail });
        return { success: false, message: "Invalid email or password. Please try again." };
    }

    const user = users[userIndex];
    const now = Date.now();
    const lockedUntilTs = user.lockedUntil ? new Date(user.lockedUntil).getTime() : 0;
    if (lockedUntilTs && lockedUntilTs > now) {
        const minsLeft = Math.max(1, Math.ceil((lockedUntilTs - now) / 60000));
        return { success: false, message: `Account is temporarily locked. Try again in ${minsLeft} minute(s).` };
    }

    if (user.userPassword !== String(password || "")) {
        const failedLogins = (user.failedLogins || 0) + 1;
        user.failedLogins = failedLogins;
        if (failedLogins >= TH_SECURITY.maxFailedLogins) {
            user.lockedUntil = new Date(now + TH_SECURITY.lockoutMs).toISOString();
            user.failedLogins = 0;
        }
        writeJson("travelhub_users", users);
        logSecurityEvent("login_failed_password", { userId: user.id, email: user.userEmail });
        return { success: false, message: "Invalid email or password. Please try again." };
    }

    user.failedLogins = 0;
    user.lockedUntil = null;
    user.lastLoginAt = nowIso();
    writeJson("travelhub_users", users);

    const session = buildSession(user);
    writeJson("travelhub_session", session);
    logSecurityEvent("login_success", { userId: user.id, role: user.role });

    return {
        success: true,
        message: "Login successful!",
        user,
        redirect: user.role === "admin" ? "admin.html" : "home.html"
    };
}

function isSessionExpired(session) {
    if (!session || !session.expiresAt || !session.lastActivity) return true;
    const now = Date.now();
    const expiry = new Date(session.expiresAt).getTime();
    const lastActivity = new Date(session.lastActivity).getTime();
    return now > expiry || now - lastActivity > TH_SECURITY.inactivityTtlMs;
}

function isLoggedIn() {
    const session = readJson("travelhub_session", null);
    if (!session) return false;
    if (isSessionExpired(session)) {
        localStorage.removeItem("travelhub_session");
        return false;
    }
    return true;
}

function getCurrentUser() {
    const session = readJson("travelhub_session", null);
    if (!session || isSessionExpired(session)) {
        localStorage.removeItem("travelhub_session");
        return null;
    }
    session.lastActivity = nowIso();
    writeJson("travelhub_session", session);
    return session;
}

function getUserDetails(userId) {
    const users = readJson("travelhub_users", []);
    return users.find((u) => u.id === userId);
}

function logoutUser() {
    const session = readJson("travelhub_session", null);
    if (session) logSecurityEvent("logout", { userId: session.userId });
    localStorage.removeItem("travelhub_session");
    window.location.href = "index.html";
}

function requireAuth() {
    const settings = readJson("travelhub_platform_settings", {});
    if (settings.maintenanceMode && window.location.pathname && !window.location.pathname.endsWith("admin.html")) {
        alert(settings.maintenanceMessage || "Platform is under maintenance. Please try again later.");
    }
    if (!isLoggedIn()) {
        localStorage.setItem("travelhub_post_auth_redirect", window.location.pathname.split("/").pop() || "home.html");
        window.location.href = "login.html";
        return false;
    }
    return true;
}

function requireAdmin() {
    const user = getCurrentUser();
    if (!user || user.role !== "admin") {
        window.location.href = "home.html";
        return false;
    }
    return true;
}

function generateResetToken() {
    return Math.random().toString(36).slice(2, 11) + Date.now().toString(36);
}

function requestPasswordReset(email) {
    initializeStorage();
    const normalizedEmail = normalizeEmail(email);
    const users = readJson("travelhub_users", []);
    const user = users.find((u) => u.userEmail === normalizedEmail);
    if (!user) return { success: false, message: "No account found with this email address." };

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const resetTokens = readJson("travelhub_reset_tokens", []);
    const resetToken = {
        email: normalizedEmail,
        otp,
        token: generateResetToken(),
        createdAt: nowIso(),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        used: false
    };

    const filtered = resetTokens.filter((t) => t.email !== normalizedEmail || t.used);
    filtered.push(resetToken);
    writeJson("travelhub_reset_tokens", filtered);
    logSecurityEvent("password_reset_requested", { userId: user.id, email: user.userEmail });

    console.log(`Password Reset OTP for ${normalizedEmail}: ${otp}`);
    return { success: true, message: "OTP sent to your email address.", otp, token: resetToken.token };
}

function verifyResetOTP(email, otp) {
    initializeStorage();
    const normalizedEmail = normalizeEmail(email);
    const normalizedOtp = sanitizeText(otp);
    const resetTokens = readJson("travelhub_reset_tokens", []);

    const token = resetTokens.find((t) =>
        t.email === normalizedEmail &&
        t.otp === normalizedOtp &&
        !t.used &&
        new Date(t.expiresAt) > new Date()
    );
    if (!token) return { success: false, message: "Invalid or expired OTP. Please try again." };
    return { success: true, message: "OTP verified successfully.", token: token.token };
}

function resetPasswordWithToken(email, token, newPassword) {
    initializeStorage();
    const normalizedEmail = normalizeEmail(email);
    const normalizedToken = sanitizeText(token);
    const resetTokens = readJson("travelhub_reset_tokens", []);
    const tokenIndex = resetTokens.findIndex((t) =>
        t.email === normalizedEmail &&
        t.token === normalizedToken &&
        !t.used &&
        new Date(t.expiresAt) > new Date()
    );
    if (tokenIndex === -1) {
        return { success: false, message: "Invalid or expired token. Please restart the process." };
    }

    const users = readJson("travelhub_users", []);
    const userIndex = users.findIndex((u) => u.userEmail === normalizedEmail);
    if (userIndex === -1) return { success: false, message: "User not found." };

    resetTokens[tokenIndex].used = true;
    users[userIndex].userPassword = String(newPassword || "");
    users[userIndex].passwordUpdatedAt = nowIso();
    users[userIndex].failedLogins = 0;
    users[userIndex].lockedUntil = null;

    writeJson("travelhub_reset_tokens", resetTokens);
    writeJson("travelhub_users", users);
    logSecurityEvent("password_reset_success", { userId: users[userIndex].id });
    return { success: true, message: "Password reset successful! Please login with your new password." };
}

function updateUserProfile(userId, updates) {
    initializeStorage();
    const users = readJson("travelhub_users", []);
    const userIndex = users.findIndex((u) => u.id === userId);
    if (userIndex === -1) return { success: false, message: "User not found." };

    const allowedFields = ["userName", "firstName", "lastName", "userPhone", "dateOfBirth", "gender", "state"];
    allowedFields.forEach((field) => {
        if (updates[field] !== undefined && updates[field] !== null) {
            let value = sanitizeText(updates[field]);
            if (field === "userPhone") value = value.replace(/[^0-9]/g, "");
            users[userIndex][field] = value;
        }
    });

    users[userIndex].profileUpdatedAt = nowIso();
    writeJson("travelhub_users", users);

    const session = getCurrentUser();
    if (session && session.userId === userId) {
        session.userName = users[userIndex].userName;
        session.userPhone = users[userIndex].userPhone;
        writeJson("travelhub_session", session);
    }
    logSecurityEvent("profile_updated", { userId });

    return { success: true, message: "Profile updated successfully!", user: users[userIndex] };
}

function changePassword(userId, currentPassword, newPassword) {
    initializeStorage();
    const users = readJson("travelhub_users", []);
    const userIndex = users.findIndex((u) => u.id === userId);
    if (userIndex === -1) return { success: false, message: "User not found." };
    if (users[userIndex].userPassword !== String(currentPassword || "")) {
        return { success: false, message: "Current password is incorrect." };
    }
    users[userIndex].userPassword = String(newPassword || "");
    users[userIndex].passwordUpdatedAt = nowIso();
    users[userIndex].failedLogins = 0;
    users[userIndex].lockedUntil = null;
    writeJson("travelhub_users", users);
    logSecurityEvent("password_changed", { userId });
    return { success: true, message: "Password changed successfully!" };
}

function validateEmail(email) {
    const normalizedEmail = normalizeEmail(email);
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!normalizedEmail) return { isValid: false, message: "Email is required" };
    if (!emailRegex.test(normalizedEmail)) return { isValid: false, message: "Please enter a valid email address" };
    return { isValid: true };
}

function validatePhone(phone) {
    const phoneRegex = /^[6-9]\d{9}$/;
    const cleanPhone = sanitizeText(phone).replace(/[^0-9]/g, "");
    if (!cleanPhone) return { isValid: false, message: "Phone number is required" };
    if (!phoneRegex.test(cleanPhone)) {
        return { isValid: false, message: "Please enter a valid 10-digit Indian mobile number" };
    }
    return { isValid: true, cleanPhone };
}

function validatePassword(password) {
    const raw = String(password || "");
    const hasLength = raw.length >= 8;
    const hasUppercase = /[A-Z]/.test(raw);
    const hasLowercase = /[a-z]/.test(raw);
    const hasNumber = /[0-9]/.test(raw);
    const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(raw);
    const isValid = hasLength && hasUppercase && hasLowercase && hasNumber;

    let strength = 0;
    if (hasLength) strength++;
    if (hasUppercase) strength++;
    if (hasLowercase) strength++;
    if (hasNumber) strength++;
    if (hasSpecial) strength++;

    let message = "";
    if (!hasLength) message = "Password must be at least 8 characters";
    else if (!hasUppercase) message = "Password must contain an uppercase letter";
    else if (!hasLowercase) message = "Password must contain a lowercase letter";
    else if (!hasNumber) message = "Password must contain a number";

    return {
        isValid,
        strength,
        message,
        requirements: {
            length: hasLength,
            uppercase: hasUppercase,
            lowercase: hasLowercase,
            number: hasNumber,
            special: hasSpecial
        }
    };
}

function validateName(name, fieldName = "Name") {
    const normalizedName = sanitizeText(name);
    if (!normalizedName) return { isValid: false, message: `${fieldName} is required` };
    if (normalizedName.length < 2) return { isValid: false, message: `${fieldName} must be at least 2 characters` };
    if (!/^[a-zA-Z\s]+$/.test(normalizedName)) {
        return { isValid: false, message: `${fieldName} can only contain letters` };
    }
    return { isValid: true };
}

function getUserStats(userId) {
    const bookings = readJson("travelhub_bookings", []);
    const userBookings = bookings.filter((b) => b.userId === userId);
    return {
        totalBookings: userBookings.length,
        confirmedBookings: userBookings.filter((b) => b.status === "confirmed").length,
        cancelledBookings: userBookings.filter((b) => b.status === "cancelled").length,
        totalSpent: userBookings.reduce((sum, b) => sum + (b.totalAmount || 0), 0),
        recentBookings: userBookings.slice(-5).reverse()
    };
}

function getAdminStats() {
    const users = readJson("travelhub_users", []);
    const bookings = readJson("travelhub_bookings", []);
    const securityLogs = readJson("travelhub_audit_logs", []);
    return {
        totalUsers: users.filter((u) => u.role === "user").length,
        totalAdmins: users.filter((u) => u.role === "admin").length,
        totalBookings: bookings.length,
        confirmedBookings: bookings.filter((b) => b.status === "confirmed").length,
        cancelledBookings: bookings.filter((b) => b.status === "cancelled").length,
        totalRevenue: bookings
            .filter((b) => b.status === "confirmed")
            .reduce((sum, b) => sum + (b.totalAmount || 0), 0),
        failedLogins24h: securityLogs.filter((log) =>
            log.type.startsWith("login_failed") &&
            Date.now() - new Date(log.createdAt).getTime() <= 24 * 60 * 60 * 1000
        ).length,
        recentUsers: users.slice(-10).reverse(),
        recentBookings: bookings.slice(-10).reverse(),
        recentSecurityLogs: securityLogs.slice(-10).reverse()
    };
}

initializeStorage();
