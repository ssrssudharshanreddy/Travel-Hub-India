// TravelHub India - Booking, Inventory, and Admin Data Layer

const INDIAN_CITIES = {
    north: ["Delhi", "Jaipur", "Agra", "Chandigarh", "Lucknow", "Amritsar", "Dehradun", "Shimla"],
    south: ["Bangalore", "Chennai", "Hyderabad", "Kochi", "Coimbatore", "Mysore", "Vijayawada"],
    west: ["Mumbai", "Pune", "Ahmedabad", "Surat", "Nagpur", "Goa", "Indore"],
    east: ["Kolkata", "Bhubaneswar", "Patna", "Ranchi", "Guwahati"]
};

function dbRead(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch {
        return fallback;
    }
}

function dbWrite(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

function todayPlus(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
}

function normalizeStr(value) {
    return String(value || "").trim();
}

function pushAudit(type, payload) {
    if (typeof logSecurityEvent === "function") {
        logSecurityEvent(type, payload);
    }
}

function ensureTrainFareOptions(train) {
    const defaultsByCode = {
        SL: 1.0,
        "3A": 1.8,
        "2A": 2.6,
        "1A": 4.2,
        CC: 1.4,
        EC: 2.3
    };
    const classes = Array.isArray(train.classes) && train.classes.length
        ? train.classes
        : [train.category || "SL"];

    if (!train.classFares || typeof train.classFares !== "object") {
        train.classFares = {};
        classes.forEach((code) => {
            const factor = defaultsByCode[code] || 1.5;
            train.classFares[code] = Math.max(150, Math.round((train.price || 500) * factor));
        });
    }

    if (!train.classAvailability || typeof train.classAvailability !== "object") {
        train.classAvailability = {};
        const perClass = Math.max(1, Math.floor((train.availableSeats || train.capacity || 1) / classes.length));
        let remaining = train.availableSeats || train.capacity || perClass * classes.length;
        classes.forEach((code, idx) => {
            const value = idx === classes.length - 1 ? remaining : Math.min(perClass, remaining);
            train.classAvailability[code] = Math.max(0, value);
            remaining -= value;
        });
    } else {
        classes.forEach((code) => {
            if (train.classAvailability[code] === undefined) {
                train.classAvailability[code] = Math.max(0, Math.floor((train.availableSeats || 0) / classes.length));
            }
        });
    }

    train.availableSeats = Object.values(train.classAvailability).reduce((sum, n) => sum + Number(n || 0), 0);
    return train;
}

function ensureFlightFareOptions(flight) {
    const defaultCabins = ["Economy", "Premium Economy", "Business"];
    const base = Math.max(1200, Number(flight.price || 3000));
    if (!flight.cabinFares || typeof flight.cabinFares !== "object") {
        flight.cabinFares = {
            Economy: Math.round(base * 1.0),
            "Premium Economy": Math.round(base * 1.35),
            Business: Math.round(base * 2.0)
        };
    }
    if (!Array.isArray(flight.cabins) || !flight.cabins.length) {
        flight.cabins = defaultCabins.filter((c) => flight.cabinFares[c] !== undefined);
    }
    if (!flight.cabinAvailability || typeof flight.cabinAvailability !== "object") {
        const total = Number(flight.availableSeats || flight.capacity || 0);
        const eco = Math.max(0, Math.floor(total * 0.65));
        const prem = Math.max(0, Math.floor(total * 0.2));
        const biz = Math.max(0, total - eco - prem);
        flight.cabinAvailability = {
            Economy: eco,
            "Premium Economy": prem,
            Business: biz
        };
    } else {
        flight.cabins.forEach((c) => {
            if (flight.cabinAvailability[c] === undefined) flight.cabinAvailability[c] = 0;
        });
    }
    flight.availableSeats = Object.values(flight.cabinAvailability).reduce((sum, n) => sum + Number(n || 0), 0);
    return flight;
}

function initializeVehicleData() {
    if (!localStorage.getItem("travelhub_buses")) {
        const buses = [];
        dbWrite("travelhub_buses", buses);
    }

    if (!localStorage.getItem("travelhub_trains")) {
        const trains = [];
        dbWrite("travelhub_trains", trains);
    }

    if (!localStorage.getItem("travelhub_flights")) {
        const flights = [];
        dbWrite("travelhub_flights", flights);
    }

    if (!localStorage.getItem("travelhub_booking_intents")) {
        dbWrite("travelhub_booking_intents", []);
    }

    const existingTrains = dbRead("travelhub_trains", []);
    if (existingTrains.length) {
        dbWrite("travelhub_trains", existingTrains.map((t) => ensureTrainFareOptions({ ...t })));
    }
    const existingFlights = dbRead("travelhub_flights", []);
    if (existingFlights.length) {
        dbWrite("travelhub_flights", existingFlights.map((f) => ensureFlightFareOptions({ ...f })));
    }
}

function searchVehicles(from, to, date, type) {
    initializeVehicleData();
    const normalizedType = normalizeVehicleType(type);
    let vehicles = [];
    if (normalizedType === "buses") vehicles = dbRead("travelhub_buses", []);
    if (normalizedType === "trains") vehicles = dbRead("travelhub_trains", []);
    if (normalizedType === "flights") vehicles = dbRead("travelhub_flights", []);

    const fromKey = normalizeStr(from).toLowerCase();
    const toKey = normalizeStr(to).toLowerCase();
    let results = vehicles.filter((vehicle) => {
        const routeFrom = String(vehicle.from || "").toLowerCase();
        const routeTo = String(vehicle.to || "").toLowerCase();
        const matchFrom = !fromKey || routeFrom.includes(fromKey);
        const matchTo = !toKey || routeTo.includes(toKey);
        const matchDate = !date || vehicle.date === date;
        return matchFrom && matchTo && matchDate;
    });

    if (date && results.length === 0) {
        const routeOnly = vehicles.filter((vehicle) => {
            const routeFrom = String(vehicle.from || "").toLowerCase();
            const routeTo = String(vehicle.to || "").toLowerCase();
            return (!fromKey || routeFrom.includes(fromKey)) && (!toKey || routeTo.includes(toKey));
        });
        results = routeOnly.map((vehicle) => ({ ...vehicle, date }));
    }

    return results;
}

function getPopularRoutes() {
    return [
        { from: "Delhi", to: "Mumbai", type: "all" },
        { from: "Delhi", to: "Jaipur", type: "all" },
        { from: "Mumbai", to: "Bangalore", type: "all" },
        { from: "Bangalore", to: "Chennai", type: "all" },
        { from: "Delhi", to: "Kolkata", type: "all" },
        { from: "Mumbai", to: "Goa", type: "all" }
    ];
}

function validatePassenger(passenger, idx) {
    const name = normalizeStr(passenger?.name);
    const age = Number(passenger?.age || 0);
    const gender = normalizeStr(passenger?.gender);
    if (!name || name.length < 2) return `Passenger ${idx + 1}: name is required`;
    if (!age || age < 1 || age > 120) return `Passenger ${idx + 1}: valid age is required`;
    if (!gender) return `Passenger ${idx + 1}: gender is required`;
    return "";
}

function getStorageForType(normalizedType) {
    if (normalizedType === "bus") return "travelhub_buses";
    if (normalizedType === "train") return "travelhub_trains";
    if (normalizedType === "flight") return "travelhub_flights";
    return "";
}

function createBooking(bookingData) {
    const user = typeof getCurrentUser === "function" ? getCurrentUser() : dbRead("travelhub_session", null);
    if (!user) return { success: false, message: "Please login to book" };

    const vehicleId = normalizeStr(bookingData.vehicleId);
    const requestId = normalizeStr(bookingData.requestId);
    const vehicleType = normalizeVehicleType(bookingData.vehicleType, true);
    const seats = Array.isArray(bookingData.seats) ? bookingData.seats : [];
    const passengers = Array.isArray(bookingData.passengerDetails) ? bookingData.passengerDetails : [];
    const contactDetails = bookingData.contactDetails || {};
    const preferences = bookingData.preferences || {};
    const selectedClass = normalizeStr(bookingData.travelClass || preferences.travelClass || preferences.cabinClass || "");
    const paymentMethod = normalizeStr(bookingData.paymentMethod || "UPI").toUpperCase();
    const travelDate = normalizeStr(bookingData.travelDate);

    if (passengers.length === 0) return { success: false, message: "At least one passenger is required" };
    if (passengers.length > 6) return { success: false, message: "Maximum 6 passengers allowed per booking" };

    for (let i = 0; i < passengers.length; i++) {
        const err = validatePassenger(passengers[i], i);
        if (err) return { success: false, message: err };
    }

    const contactEmail = normalizeStr(contactDetails.email || user.userEmail).toLowerCase();
    const contactPhone = normalizeStr(contactDetails.phone || user.userPhone).replace(/[^0-9]/g, "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
        return { success: false, message: "Valid contact email is required" };
    }
    if (!/^[6-9]\d{9}$/.test(contactPhone)) {
        return { success: false, message: "Valid contact phone is required" };
    }

    const storageKey = getStorageForType(vehicleType);
    if (!storageKey) return { success: false, message: "Invalid vehicle type" };

    if (requestId) {
        const existing = dbRead("travelhub_bookings", []).find((b) => b.requestId && b.requestId === requestId && b.userId === user.userId);
        if (existing) {
            return { success: true, message: "Booking already confirmed", booking: existing };
        }
    }

    const vehicles = dbRead(storageKey, []);
    const index = vehicles.findIndex((v) => v.id === vehicleId);
    if (index === -1) return { success: false, message: "Vehicle not found" };
    const vehicle = vehicles[index];

    const unitsRequested = vehicleType === "bus" ? seats.length : passengers.length;
    if (unitsRequested <= 0) {
        return { success: false, message: vehicleType === "bus" ? "Please select at least one seat" : "Passenger count is required" };
    }
    if ((vehicle.availableSeats || 0) < unitsRequested) {
        return { success: false, message: `Only ${vehicle.availableSeats || 0} seats available` };
    }

    if (vehicleType === "bus") {
        const normalizedSeatNums = seats.map((s) => Number(s)).filter((n) => Number.isInteger(n) && n > 0);
        if (normalizedSeatNums.length !== seats.length) {
            return { success: false, message: "Invalid seat numbers selected" };
        }
        const existingBookings = dbRead("travelhub_bookings", []).filter((b) =>
            b.status === "confirmed" &&
            b.vehicleType === "bus" &&
            b.vehicleId === vehicleId &&
            b.travelDate === (travelDate || vehicle.date)
        );
        const takenSeats = new Set();
        existingBookings.forEach((b) => (b.seats || []).forEach((s) => {
            const n = Number(s);
            if (Number.isInteger(n)) takenSeats.add(n);
        }));
        const conflict = normalizedSeatNums.find((n) => takenSeats.has(n));
        if (conflict) {
            return { success: false, message: `Seat ${conflict} was just booked by another user. Please reselect seats.` };
        }
    }

    let unitFare = Number(vehicle.price || 0);
    let travelClass = selectedClass || "";
    if (vehicleType === "train") {
        vehicle.classes = Array.isArray(vehicle.classes) ? vehicle.classes : [];
        vehicle.classFares = vehicle.classFares || {};
        vehicle.classAvailability = vehicle.classAvailability || {};
        const fallbackClass = vehicle.classes[0] || Object.keys(vehicle.classFares)[0] || vehicle.category || "SL";
        travelClass = travelClass || fallbackClass;
        if (!vehicle.classAvailability.hasOwnProperty(travelClass)) {
            return { success: false, message: `Selected class ${travelClass} is not available for this train` };
        }
        if ((vehicle.classAvailability[travelClass] || 0) < unitsRequested) {
            return { success: false, message: `Only ${vehicle.classAvailability[travelClass] || 0} seats left in ${travelClass}` };
        }
        unitFare = Number(vehicle.classFares[travelClass] || unitFare);
    } else if (vehicleType === "flight") {
        vehicle.cabins = Array.isArray(vehicle.cabins) ? vehicle.cabins : [];
        vehicle.cabinFares = vehicle.cabinFares || {};
        vehicle.cabinAvailability = vehicle.cabinAvailability || {};
        const fallbackCabin = vehicle.cabins[0] || Object.keys(vehicle.cabinFares)[0] || vehicle.category || "Economy";
        travelClass = travelClass || fallbackCabin;
        if (!vehicle.cabinAvailability.hasOwnProperty(travelClass)) {
            return { success: false, message: `Selected cabin ${travelClass} is not available` };
        }
        if ((vehicle.cabinAvailability[travelClass] || 0) < unitsRequested) {
            return { success: false, message: `Only ${vehicle.cabinAvailability[travelClass] || 0} seats left in ${travelClass}` };
        }
        unitFare = Number(vehicle.cabinFares[travelClass] || unitFare);
    }

    const baseAmount = unitFare * unitsRequested;
    const gst = Math.round(baseAmount * 0.05);
    const convenienceFee = 50 * unitsRequested;
    const totalAmount = baseAmount + gst + convenienceFee;

    const assignedPassengers = passengers.map((p, idx) => {
        let assignedSeat = normalizeStr(p.seat || "-");
        if (vehicleType === "train") assignedSeat = generateTrainAssignment();
        if (vehicleType === "flight") assignedSeat = generateFlightAssignment();
        return {
            passengerId: generatePassengerId(idx),
            name: normalizeStr(p.name),
            age: Number(p.age),
            gender: normalizeStr(p.gender),
            seat: assignedSeat
        };
    });

    const primaryRef = vehicleType === "train" ? generateTrainPNR() : vehicleType === "flight" ? generateFlightPNR() : generateTicketReference();
    const now = new Date().toISOString();
    const booking = {
        id: "booking_" + Date.now(),
        bookingId: generateBookingId(),
        userId: user.userId,
        userName: user.userName,
        userEmail: contactEmail,
        userPhone: contactPhone,
        vehicleId: vehicle.id,
        vehicleNumber: vehicle.number,
        vehicleName: vehicle.name || vehicle.operator || vehicle.airline,
        vehicleType,
        category: travelClass || vehicle.category,
        travelClass: travelClass || vehicle.category || "",
        from: vehicle.from,
        to: vehicle.to,
        travelDate: travelDate || vehicle.date,
        startTime: vehicle.startTime,
        endTime: vehicle.endTime,
        distance: vehicle.distance,
        seats: vehicleType === "bus" ? seats : assignedPassengers.map((p) => p.seat),
        passengers: assignedPassengers,
        bookingReference: primaryRef,
        pnr: vehicleType === "train" || vehicleType === "flight" ? primaryRef : "",
        ticketNumber: vehicleType === "bus" ? primaryRef : "",
        preferences: { ...preferences, travelClass: travelClass || undefined },
        unitFare,
        baseAmount,
        gst,
        convenienceFee,
        totalAmount,
        status: "confirmed",
        paymentStatus: "paid",
        paymentMethod,
        requestId: requestId || "",
        bookingDate: now,
        timeline: [
            { status: "created", at: now, by: "system" },
            { status: "confirmed", at: now, by: "payment_gateway_mock" }
        ]
    };

    const bookings = dbRead("travelhub_bookings", []);
    bookings.push(booking);
    dbWrite("travelhub_bookings", bookings);

    if (vehicleType === "train" && travelClass) {
        vehicle.classAvailability[travelClass] = Math.max(0, (vehicle.classAvailability[travelClass] || 0) - unitsRequested);
        vehicle.availableSeats = Object.values(vehicle.classAvailability).reduce((sum, n) => sum + Number(n || 0), 0);
        vehicle.category = travelClass;
    } else if (vehicleType === "flight" && travelClass) {
        vehicle.cabinAvailability[travelClass] = Math.max(0, (vehicle.cabinAvailability[travelClass] || 0) - unitsRequested);
        vehicle.availableSeats = Object.values(vehicle.cabinAvailability).reduce((sum, n) => sum + Number(n || 0), 0);
        vehicle.category = travelClass;
    } else {
        vehicle.availableSeats = Math.max(0, (vehicle.availableSeats || 0) - unitsRequested);
    }
    vehicles[index] = vehicle;
    dbWrite(storageKey, vehicles);

    pushAudit("booking_created", {
        bookingId: booking.bookingId,
        userId: booking.userId,
        vehicleType: booking.vehicleType,
        amount: booking.totalAmount
    });

    return { success: true, message: "Booking confirmed successfully!", booking };
}

function cleanupExpiredBookingIntents() {
    const intents = dbRead("travelhub_booking_intents", []);
    const now = Date.now();
    const next = intents.map((i) => {
        if (i.status === "pending" && new Date(i.expiresAt).getTime() <= now) {
            return { ...i, status: "expired", expiredAt: new Date(now).toISOString() };
        }
        return i;
    });
    dbWrite("travelhub_booking_intents", next);
    return next;
}

function createBookingIntent(draft) {
    const user = typeof getCurrentUser === "function" ? getCurrentUser() : dbRead("travelhub_session", null);
    if (!user) return { success: false, message: "Please login to continue" };

    cleanupExpiredBookingIntents();
    const vehicle = draft?.vehicle || {};
    const searchParams = draft?.searchParams || {};
    const seats = Array.isArray(draft?.seats) ? draft.seats : [];
    const passengers = Array.isArray(draft?.passengers) ? draft.passengers : [];
    const contactDetails = draft?.contactDetails || {};
    const pricing = draft?.pricing || {};
    const travelClass = normalizeStr(draft?.travelClass || draft?.preferences?.travelClass || "");
    const vehicleType = normalizeVehicleType(searchParams.type, true);

    if (!vehicle.id) return { success: false, message: "Vehicle information missing" };
    if (!searchParams.date) return { success: false, message: "Travel date missing" };
    if (!passengers.length) return { success: false, message: "Passenger details missing" };
    if (!contactDetails.email || !contactDetails.phone) return { success: false, message: "Contact details missing" };
    if (!pricing.total || pricing.total <= 0) return { success: false, message: "Pricing invalid" };
    if ((vehicleType === "train" || vehicleType === "flight") && !travelClass) {
        return { success: false, message: "Please select a fare class" };
    }

    const storageKey = getStorageForType(vehicleType);
    const vehicles = dbRead(storageKey, []);
    const liveVehicle = vehicles.find((v) => v.id === vehicle.id);
    if (!liveVehicle) return { success: false, message: "Selected vehicle is no longer available" };
    if ((vehicleType === "train" || vehicleType === "flight")) {
        const map = vehicleType === "train" ? (liveVehicle.classAvailability || {}) : (liveVehicle.cabinAvailability || {});
        const available = Number(map[travelClass] || 0);
        if (available < passengers.length) {
            return { success: false, message: `Only ${available} seats left in ${travelClass}. Please choose another class.` };
        }
    }
    if (vehicleType === "bus") {
        const normalizedSeatNums = seats.map((s) => Number(s)).filter((n) => Number.isInteger(n) && n > 0);
        if (normalizedSeatNums.length !== seats.length) return { success: false, message: "Invalid seat selection" };
        const existingBookings = dbRead("travelhub_bookings", []).filter((b) =>
            b.status === "confirmed" &&
            b.vehicleType === "bus" &&
            b.vehicleId === vehicle.id &&
            b.travelDate === searchParams.date
        );
        const taken = new Set();
        existingBookings.forEach((b) => (b.seats || []).forEach((s) => {
            const n = Number(s);
            if (Number.isInteger(n)) taken.add(n);
        }));
        const conflict = normalizedSeatNums.find((n) => taken.has(n));
        if (conflict) return { success: false, message: `Seat ${conflict} is already booked. Please reselect.` };
    }

    const intents = dbRead("travelhub_booking_intents", []);
    const seatKey = (seats || []).map((s) => String(s)).sort().join(",");
    const existing = intents.find((i) =>
        i.userId === user.userId &&
        i.status === "pending" &&
        i.vehicleId === vehicle.id &&
        i.travelDate === searchParams.date &&
        normalizeStr(i.travelClass) === travelClass &&
        ((i.seats || []).map((s) => String(s)).sort().join(",")) === seatKey &&
        Number(i.pricing?.total || 0) === Number(pricing.total || 0)
    );
    if (existing) {
        return { success: true, message: "Booking intent ready", intent: existing };
    }

    const now = Date.now();
    const intent = {
        id: "INT_" + now + "_" + Math.random().toString(36).slice(2, 8),
        requestId: "REQ_" + now + "_" + Math.random().toString(36).slice(2, 8),
        userId: user.userId,
        vehicleId: vehicle.id,
        vehicleType: normalizeVehicleType(searchParams.type, true),
        travelDate: searchParams.date,
        seats,
        passengers,
        contactDetails,
        preferences: draft?.preferences || {},
        travelClass,
        pricing,
        status: "pending",
        createdAt: new Date(now).toISOString(),
        expiresAt: new Date(now + 10 * 60 * 1000).toISOString()
    };

    intents.push(intent);
    dbWrite("travelhub_booking_intents", intents);
    pushAudit("booking_intent_created", { intentId: intent.id, userId: user.userId, amount: pricing.total });
    return { success: true, message: "Booking intent created", intent };
}

function getBookingIntent(intentId) {
    if (!intentId) return null;
    cleanupExpiredBookingIntents();
    const intents = dbRead("travelhub_booking_intents", []);
    return intents.find((i) => i.id === intentId) || null;
}

function confirmBookingPayment(intentId, paymentMeta = {}) {
    const user = typeof getCurrentUser === "function" ? getCurrentUser() : dbRead("travelhub_session", null);
    if (!user) return { success: false, message: "Please login to continue" };

    cleanupExpiredBookingIntents();
    const intents = dbRead("travelhub_booking_intents", []);
    const index = intents.findIndex((i) => i.id === intentId);
    if (index === -1) return { success: false, message: "Booking session not found. Please restart booking." };

    const intent = intents[index];
    if (intent.userId !== user.userId) return { success: false, message: "Unauthorized booking intent access" };
    if (intent.status === "expired") return { success: false, message: "Booking session expired. Please restart booking." };
    if (intent.status === "confirmed" && intent.bookingId) {
        const existing = getBookingById(intent.bookingId);
        if (existing) return { success: true, message: "Booking already confirmed", booking: existing };
    }
    if (intent.status !== "pending") return { success: false, message: "Booking intent is not payable" };

    const result = createBooking({
        vehicleId: intent.vehicleId,
        vehicleType: intent.vehicleType,
        seats: intent.seats,
        passengerDetails: intent.passengers,
        travelDate: intent.travelDate,
        paymentMethod: paymentMeta.method || "UPI",
        preferences: intent.preferences,
        travelClass: intent.travelClass,
        contactDetails: intent.contactDetails,
        requestId: intent.requestId
    });

    if (!result.success) return result;

    const allBookings = dbRead("travelhub_bookings", []);
    const bookingIndex = allBookings.findIndex((b) => b.bookingId === result.booking.bookingId);
    if (bookingIndex !== -1) {
        allBookings[bookingIndex].paymentGateway = paymentMeta.gateway || "SIMULATED";
        allBookings[bookingIndex].paymentReference = paymentMeta.reference || "";
        allBookings[bookingIndex].transactionId = paymentMeta.transactionId || "";
        allBookings[bookingIndex].paymentCapturedAt = new Date().toISOString();
        dbWrite("travelhub_bookings", allBookings);
        result.booking = allBookings[bookingIndex];
    }

    intents[index] = {
        ...intent,
        status: "confirmed",
        confirmedAt: new Date().toISOString(),
        bookingId: result.booking.bookingId,
        payment: {
            method: paymentMeta.method || "UPI",
            transactionId: paymentMeta.transactionId || "",
            gateway: paymentMeta.gateway || "SIMULATED",
            paidAt: new Date().toISOString()
        }
    };
    dbWrite("travelhub_booking_intents", intents);
    pushAudit("payment_confirmed", { intentId, bookingId: result.booking.bookingId, amount: result.booking.totalAmount });
    return { success: true, message: "Payment captured and booking confirmed", booking: result.booking };
}

function getUserBookings(userId) {
    let effectiveUserId = userId;
    if (!effectiveUserId) {
        const user = typeof getCurrentUser === "function" ? getCurrentUser() : dbRead("travelhub_session", null);
        if (!user) return [];
        effectiveUserId = user.userId;
    }
    const allBookings = dbRead("travelhub_bookings", []);
    return allBookings.filter((booking) => booking.userId === effectiveUserId);
}

function getBookingById(bookingId) {
    const allBookings = dbRead("travelhub_bookings", []);
    return allBookings.find((b) => b.bookingId === bookingId || b.id === bookingId);
}

function getAllBookings() {
    return dbRead("travelhub_bookings", []);
}

function cancelBooking(bookingId) {
    const bookings = dbRead("travelhub_bookings", []);
    const index = bookings.findIndex((b) => b.id === bookingId || b.bookingId === bookingId);
    if (index === -1) return { success: false, message: "Booking not found" };

    if (bookings[index].status === "cancelled") return { success: false, message: "Booking already cancelled" };

    const booking = bookings[index];
    const travelTs = new Date((booking.travelDate || "") + "T00:00:00").getTime();
    if (!Number.isNaN(travelTs)) {
        const hoursLeft = (travelTs - Date.now()) / (1000 * 60 * 60);
        if (hoursLeft < 2) {
            return { success: false, message: "Cancellation window closed (less than 2 hours to departure)" };
        }
    }

    bookings[index].status = "cancelled";
    bookings[index].paymentStatus = "refund_pending";
    bookings[index].cancelledAt = new Date().toISOString();
    bookings[index].refundAmount = Math.round((booking.totalAmount || 0) * 0.8);
    bookings[index].timeline = Array.isArray(bookings[index].timeline) ? bookings[index].timeline : [];
    bookings[index].timeline.push({ status: "cancelled", at: bookings[index].cancelledAt, by: "user" });
    dbWrite("travelhub_bookings", bookings);

    const storageKey = getStorageForType(booking.vehicleType);
    if (storageKey) {
        const inventory = dbRead(storageKey, []);
        const vehicleIndex = inventory.findIndex((v) => v.id === booking.vehicleId);
        if (vehicleIndex !== -1) {
            const restoreCount = Array.isArray(booking.passengers) && booking.vehicleType !== "bus"
                ? booking.passengers.length
                : (Array.isArray(booking.seats) ? booking.seats.length : 1);
            if (booking.vehicleType === "train" && booking.travelClass && inventory[vehicleIndex].classAvailability) {
                inventory[vehicleIndex].classAvailability[booking.travelClass] =
                    (inventory[vehicleIndex].classAvailability[booking.travelClass] || 0) + restoreCount;
                inventory[vehicleIndex].availableSeats = Object.values(inventory[vehicleIndex].classAvailability)
                    .reduce((sum, n) => sum + Number(n || 0), 0);
            } else if (booking.vehicleType === "flight" && booking.travelClass && inventory[vehicleIndex].cabinAvailability) {
                inventory[vehicleIndex].cabinAvailability[booking.travelClass] =
                    (inventory[vehicleIndex].cabinAvailability[booking.travelClass] || 0) + restoreCount;
                inventory[vehicleIndex].availableSeats = Object.values(inventory[vehicleIndex].cabinAvailability)
                    .reduce((sum, n) => sum + Number(n || 0), 0);
            } else {
                inventory[vehicleIndex].availableSeats = (inventory[vehicleIndex].availableSeats || 0) + restoreCount;
            }
            dbWrite(storageKey, inventory);
        }
    }

    pushAudit("booking_cancelled", {
        bookingId: booking.bookingId,
        userId: booking.userId,
        refundAmount: bookings[index].refundAmount
    });

    return {
        success: true,
        message: "Booking cancelled successfully",
        refundAmount: bookings[index].refundAmount
    };
}

function generateBookingId() {
    return "BK" + Date.now().toString().slice(-8) + Math.floor(Math.random() * 1000);
}

function generateTicketReference() {
    return "TKT" + Date.now().toString().slice(-6) + Math.floor(Math.random() * 900 + 100);
}

function generateTrainPNR() {
    return Math.floor(1000000000 + Math.random() * 9000000000).toString();
}

function generateFlightPNR() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
}

function generateTrainAssignment() {
    const coaches = ["B1", "B2", "B3", "A1", "S1", "S2"];
    const berths = ["LB", "MB", "UB", "SL", "SU"];
    const coach = coaches[Math.floor(Math.random() * coaches.length)];
    const berthNo = Math.floor(Math.random() * 72) + 1;
    const berthType = berths[Math.floor(Math.random() * berths.length)];
    return `${coach}-${berthNo} ${berthType}`;
}

function generateFlightAssignment() {
    const row = Math.floor(Math.random() * 28) + 1;
    const seats = ["A", "B", "C", "D", "E", "F"];
    return `${row}${seats[Math.floor(Math.random() * seats.length)]}`;
}

function generatePassengerId(index) {
    return "PAX" + Date.now().toString().slice(-5) + (index + 1);
}

function normalizeVehicleType(type, singular = false) {
    const value = normalizeStr(type).toLowerCase();
    if (value === "bus" || value === "buses") return singular ? "bus" : "buses";
    if (value === "train" || value === "trains") return singular ? "train" : "trains";
    if (value === "flight" || value === "flights") return singular ? "flight" : "flights";
    return singular ? "bus" : "buses";
}

function getFareOptionsForVehicle(vehicle, vehicleType) {
    const type = normalizeVehicleType(vehicleType, true);
    if (!vehicle) return [];
    if (type === "train") {
        const classes = Array.isArray(vehicle.classes) ? vehicle.classes : [];
        const fares = vehicle.classFares || {};
        const availability = vehicle.classAvailability || {};
        return classes.map((cls) => ({
            code: cls,
            label: cls,
            fare: Number(fares[cls] || vehicle.price || 0),
            available: Number(availability[cls] || 0)
        }));
    }
    if (type === "flight") {
        const cabins = Array.isArray(vehicle.cabins) ? vehicle.cabins : [];
        const fares = vehicle.cabinFares || {};
        const availability = vehicle.cabinAvailability || {};
        return cabins.map((cabin) => ({
            code: cabin,
            label: cabin,
            fare: Number(fares[cabin] || vehicle.price || 0),
            available: Number(availability[cabin] || 0)
        }));
    }
    return [{
        code: vehicle.category || "Standard",
        label: vehicle.category || "Standard",
        fare: Number(vehicle.price || 0),
        available: Number(vehicle.availableSeats || 0)
    }];
}

function formatPrice(price) {
    return "₹" + Number(price || 0).toLocaleString("en-IN");
}

function formatDate(dateString) {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return dateString;
    return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function formatTime(timeString) {
    return normalizeStr(timeString);
}

function getRevenueAnalytics(days = 30) {
    const bookings = dbRead("travelhub_bookings", []);
    const fromTs = Date.now() - days * 24 * 60 * 60 * 1000;
    const filtered = bookings.filter((b) => b.status === "confirmed" && new Date(b.bookingDate).getTime() >= fromTs);

    const byType = { bus: 0, train: 0, flight: 0 };
    filtered.forEach((b) => {
        const type = normalizeVehicleType(b.vehicleType, true);
        byType[type] = (byType[type] || 0) + Number(b.totalAmount || 0);
    });

    return {
        days,
        totalRevenue: filtered.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0),
        totalBookings: filtered.length,
        averageOrderValue: filtered.length ? Math.round(filtered.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0) / filtered.length) : 0,
        byType
    };
}

function getDailyBookingSeries(days = 14) {
    const bookings = dbRead("travelhub_bookings", []);
    const series = [];
    for (let i = days - 1; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        const dayBookings = bookings.filter((b) => String(b.bookingDate || "").slice(0, 10) === key && b.status === "confirmed");
        series.push({
            date: key,
            bookings: dayBookings.length,
            revenue: dayBookings.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0)
        });
    }
    return series;
}

function getTopRoutes(limit = 5) {
    const bookings = dbRead("travelhub_bookings", []).filter((b) => b.status === "confirmed");
    const map = {};
    bookings.forEach((b) => {
        const key = `${b.from || "-"} -> ${b.to || "-"}`;
        if (!map[key]) map[key] = { route: key, bookings: 0, revenue: 0 };
        map[key].bookings += 1;
        map[key].revenue += Number(b.totalAmount || 0);
    });
    return Object.values(map)
        .sort((a, b) => b.bookings - a.bookings || b.revenue - a.revenue)
        .slice(0, limit);
}

function getPlatformHealth() {
    const buses = dbRead("travelhub_buses", []);
    const trains = dbRead("travelhub_trains", []);
    const flights = dbRead("travelhub_flights", []);
    const users = dbRead("travelhub_users", []);
    const bookings = dbRead("travelhub_bookings", []);
    const logs = dbRead("travelhub_audit_logs", []);
    const storageKeys = [
        "travelhub_buses",
        "travelhub_trains",
        "travelhub_flights",
        "travelhub_users",
        "travelhub_bookings",
        "travelhub_reset_tokens",
        "travelhub_audit_logs"
    ];
    const storageBytes = storageKeys.reduce((sum, key) => sum + (localStorage.getItem(key) || "").length, 0);
    return {
        inventory: {
            buses: buses.length,
            trains: trains.length,
            flights: flights.length,
            totalVehicles: buses.length + trains.length + flights.length
        },
        users: {
            total: users.length,
            admins: users.filter((u) => u.role === "admin").length,
            customers: users.filter((u) => u.role !== "admin").length
        },
        bookings: {
            total: bookings.length,
            confirmed: bookings.filter((b) => b.status === "confirmed").length,
            cancelled: bookings.filter((b) => b.status === "cancelled").length
        },
        security: {
            auditEvents: logs.length,
            failedLogins24h: logs.filter((log) =>
                String(log.type || "").startsWith("login_failed") &&
                Date.now() - new Date(log.createdAt).getTime() <= 24 * 60 * 60 * 1000
            ).length
        },
        storage: {
            bytes: storageBytes,
            kb: Number((storageBytes / 1024).toFixed(2))
        }
    };
}

function exportPlatformSnapshot() {
    return {
        exportedAt: new Date().toISOString(),
        appVersion: "2.0.0",
        settings: dbRead("travelhub_platform_settings", {}),
        buses: dbRead("travelhub_buses", []),
        trains: dbRead("travelhub_trains", []),
        flights: dbRead("travelhub_flights", []),
        users: dbRead("travelhub_users", []),
        bookings: dbRead("travelhub_bookings", []),
        auditLogs: dbRead("travelhub_audit_logs", [])
    };
}

initializeVehicleData();
