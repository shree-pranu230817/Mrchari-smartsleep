// Global Error Catcher for Debugging
window.onerror = function(msg, url, line, col, error) {
    console.error("Global Error:", msg, "at line", line);
};

// SmartSleep Logic - Industrial Edition
const supabaseUrl = 'https://cfxafrjsxnocthrfqxps.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNmeGFmcmpzeG5vY3RocmZxeHBzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU2NjMxMDAsImV4cCI6MjA5MTIzOTEwMH0.WgfqvAeIPiEPQe9_TnC-9wLrignBSKwb8QEgMzlZ19c';

let supabaseClient = null;
try {
    if (window.supabase) {
        supabaseClient = window.supabase.createClient(supabaseUrl, supabaseKey);
    } else {
        console.error("Supabase failed to load from CDN.");
    }
} catch (e) {
    console.error("Supabase Init Error", e);
}

// --- Constants & Data ---
const STORAGE_KEYS = {
    USER: 'smartsleep_user',
    NOTIF_ENABLED: 'smartsleep_notifications'
};

const TIPS = [
    { icon: 'coffee', title: 'Limit caffeine intake', text: 'Avoid caffeine at least 6 hours before bedtime. It can stay in your system and affect sleep quality.' },
    { icon: 'dumbbell', title: 'Exercise regularly', text: 'Regular physical activity can help you fall asleep faster and enjoy deeper sleep.' },
    { icon: 'book', title: 'Create a bedtime routine', text: 'Read a book, take a warm bath, or practice meditation to signal your body it\'s time to sleep.' },
    { icon: 'thermometer', title: 'Keep room cool', text: 'A cooler bedroom temperature (60-67°F / 15-19°C) promotes better sleep.' },
    { icon: 'wind', title: 'Ensure good ventilation', text: 'Fresh air and proper ventilation can improve sleep quality significantly.' }
];

const COMPLIMENTS = {
    low: [
        "Every bit of rest helps! Stay strong. 💪",
        "A quick recharge is better than none. ⚡",
        "Don't forget to prioritize your rest later! 🛌"
    ],
    good: [
        "You're hitting the sweet spot! Great job. ✨",
        "A healthy rest for a healthy you. 🌟",
        "Your body will thank you for this! 🙌"
    ],
    perfect: [
        "Absolute perfection! You're a sleep pro. 🏆",
        "The gold standard of sleep duration! 🥇",
        "Wow, that's a legendary rest! 👑"
    ]
};

const SEED_DATA = [
    { id: 1, date: 'Fri', hours: 7.8, quality: 90 },
    { id: 2, date: 'Sat', hours: 7.0, quality: 80 },
    { id: 3, date: 'Sun', hours: 8.4, quality: 100 },
    { id: 4, date: 'Mon', hours: 7.2, quality: 75 },
    { id: 5, date: 'Tue', hours: 6.0, quality: 60 },
    { id: 6, date: 'Wed', hours: 8.2, quality: 95 },
    { id: 7, date: 'Thu', hours: 8.0, quality: 90 }
];

const REMINDER_SCHEDULE = [
    { time: '22:00', type: 'bedtime', title: 'Bedtime Alert', msg: 'Core rest period approaching. Time to wind down.' },
    { time: '23:00', type: 'bedtime', title: 'Late Bedtime Alert', msg: 'System shutdown recommended immediately for optimal recovery.' },
    { time: '05:00', type: 'wakeup', title: 'Early Wake-Up', msg: 'Operational cycle starting. Hydrate and begin protocols.' },
    { time: '06:00', type: 'wakeup', title: 'Wake-Up Alert', msg: 'System online. Standard wake-up protocol initiated.' }
];

// --- State Management ---
let currentUser = null;
try {
    const rawUser = localStorage.getItem(STORAGE_KEYS.USER);
    if (rawUser && rawUser !== 'undefined') {
        currentUser = JSON.parse(rawUser);
    }
} catch (e) {
    localStorage.removeItem(STORAGE_KEYS.USER);
}

let sleepEntries = SEED_DATA;
let currentQuality = 'great';
let sleepChart = null;
let lastNotifiedTime = '';

// --- DOM Elements ---
const screens = {
    splash: document.getElementById('screen-splash'),
    auth: document.getElementById('screen-auth'),
    main: document.getElementById('main-content'),
    addEntry: document.getElementById('screen-add-entry'),
    report: document.getElementById('screen-report'),
    tips: document.getElementById('screen-tips')
};

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    try {
        if (typeof lucide !== 'undefined') lucide.createIcons();
    } catch(e) {}
    initApp();
});

function initApp() {
    if (currentUser && !currentUser.id) {
        localStorage.removeItem(STORAGE_KEYS.USER);
        currentUser = null;
    }

    setTimeout(async () => {
        if (currentUser) {
            await loadEntries();
            showScreen('main');
            showSubScreen('addEntry');
        } else {
            showScreen('auth');
        }
    }, 2500);

    setupEventListeners();
    updateDuration();
    renderTips();
    checkNotificationStatus();
    
    // Start notification checker
    setInterval(checkReminders, 10000); // Check every 10 seconds
}

async function loadEntries() {
    if (!currentUser) return;
    try {
        const { data, error } = await supabaseClient
            .from('sleep_entries')
            .select('*')
            .eq('user_id', currentUser.id)
            .order('created_at', { ascending: true });
            
        if (error) throw error;
        if (data && data.length > 0) sleepEntries = data;
    } catch (err) {
        console.error("Failed to load entries", err);
    }
}

// --- Navigation ---
function showScreen(screenKey) {
    Object.values(screens).forEach(s => s.classList.remove('active'));
    screens[screenKey].classList.add('active');
}

function showSubScreen(subKey) {
    const subScreens = {
        addEntry: document.getElementById('screen-add-entry'),
        report: document.getElementById('screen-report'),
        tips: document.getElementById('screen-tips')
    };
    
    const titles = {
        addEntry: 'Dashboard',
        report: 'Weekly Performance',
        tips: 'Operational Tips'
    };

    Object.values(subScreens).forEach(s => s.classList.add('hidden'));
    subScreens[subKey].classList.remove('hidden');
    document.getElementById('page-title').innerText = titles[subKey];
    
    document.getElementById('btn-back').style.visibility = (subKey === 'addEntry') ? 'hidden' : 'visible';

    if (subKey === 'report') initChart();
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

// --- Auth Logic ---
function setupEventListeners() {
    document.getElementById('toggle-auth').addEventListener('click', () => {
        const title = document.getElementById('auth-title');
        const submitBtn = document.querySelector('#auth-form button');
        const toggleText = document.getElementById('toggle-auth');
        
        if (title.innerText === 'SYSTEM LOGIN') {
            title.innerText = 'UNIT REGISTRATION';
            document.getElementById('auth-subtitle').innerText = '// create system profile //';
            submitBtn.innerText = 'Register Unit';
            toggleText.innerText = 'Login';
        } else {
            title.innerText = 'SYSTEM LOGIN';
            document.getElementById('auth-subtitle').innerText = '// authenticate to continue //';
            submitBtn.innerText = 'Authenticate';
            toggleText.innerText = 'Register Unit';
        }
    });

    document.getElementById('auth-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errorEl = document.getElementById('auth-error');
        errorEl.classList.add('hidden');
        
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const isSignUp = document.getElementById('auth-title').innerText === 'UNIT REGISTRATION';
        
        try {
            let authResponse;
            if (isSignUp) {
                authResponse = await supabaseClient.auth.signUp({ email, password });
            } else {
                authResponse = await supabaseClient.auth.signInWithPassword({ email, password });
            }
            
            if (authResponse.error) throw authResponse.error;
            
            if (isSignUp && !authResponse.data.session) {
                errorEl.classList.remove('hidden');
                errorEl.style.color = '#86efac';
                errorEl.innerText = "SIGN UP SUCCESSFUL. CHECK EMAIL FOR VALIDATION.";
                return;
            }
            
            currentUser = authResponse.data.user;
            localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(currentUser));
            await loadEntries();
            showScreen('main');
            showSubScreen('addEntry');
        } catch (error) {
            errorEl.classList.remove('hidden');
            errorEl.innerText = "AUTH_ERROR: " + error.message.toUpperCase();
        }
    });

    document.querySelectorAll('.quality-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.quality-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentQuality = btn.dataset.quality;
        });
    });

    document.getElementById('sleep-time').addEventListener('input', updateDuration);
    document.getElementById('wake-time').addEventListener('input', updateDuration);
    document.getElementById('btn-save').addEventListener('click', saveEntry);
    document.getElementById('go-to-report').addEventListener('click', () => showSubScreen('report'));
    document.getElementById('go-to-tips').addEventListener('click', () => showSubScreen('tips'));
    document.getElementById('btn-back').addEventListener('click', () => showSubScreen('addEntry'));

    document.getElementById('btn-logout').addEventListener('click', async () => {
        try { await supabaseClient.auth.signOut(); } catch (err) {}
        currentUser = null;
        localStorage.removeItem(STORAGE_KEYS.USER);
        showScreen('auth');
    });

    document.getElementById('btn-enable-notif').addEventListener('click', requestNotifPermission);
}

// --- Notification Logic ---
function checkNotificationStatus() {
    const btn = document.getElementById('btn-enable-notif');
    if (Notification.permission === 'granted') {
        btn.innerHTML = '<i data-lucide="check"></i> Reminders Active';
        btn.disabled = true;
    }
}

async function requestNotifPermission() {
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
        showToast('System Alert', 'Notifications successfully calibrated.', 'bedtime');
        checkNotificationStatus();
    } else {
        showToast('System Error', 'Notification access denied by administrator.', 'wakeup');
    }
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function checkReminders() {
    const now = new Date();
    const currentTime = now.getHours().toString().padStart(2, '0') + ':' + now.getMinutes().toString().padStart(2, '0');
    
    if (currentTime === lastNotifiedTime) return;

    const schedule = REMINDER_SCHEDULE.find(s => s.time === currentTime);
    if (schedule) {
        triggerNotification(schedule);
        lastNotifiedTime = currentTime;
    }
}

function triggerNotification(schedule) {
    // Browser Push
    if (Notification.permission === 'granted') {
        new Notification(schedule.title, {
            body: schedule.msg,
            icon: 'favicon.ico' // Ensure you have an icon or use a path
        });
    }
    
    // In-App Toast
    showToast(schedule.title, schedule.msg, schedule.type);
}

function showToast(title, msg, type) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type === 'wakeup' ? 'toast-wake' : ''}`;
    
    toast.innerHTML = `
        <i data-lucide="${type === 'wakeup' ? 'sun' : 'moon'}" class="toast-icon"></i>
        <div class="toast-body">
            <div class="toast-title">${title}</div>
            <div class="toast-msg">${msg}</div>
        </div>
        <button class="toast-close"><i data-lucide="x"></i></button>
        <div class="toast-progress"></div>
    `;
    
    container.appendChild(toast);
    if (typeof lucide !== 'undefined') lucide.createIcons();

    // Auto remove
    const timeout = setTimeout(() => removeToast(toast), 8000);

    toast.querySelector('.toast-close').addEventListener('click', () => {
        clearTimeout(timeout);
        removeToast(toast);
    });
}

function removeToast(toast) {
    toast.classList.add('leaving');
    toast.addEventListener('animationend', () => toast.remove());
}

// --- Core Logic ---
function updateDuration() {
    const sleep = document.getElementById('sleep-time').value;
    const wake = document.getElementById('wake-time').value;
    if (!sleep || !wake) return;

    const [sH, sM] = sleep.split(':').map(Number);
    const [wH, wM] = wake.split(':').map(Number);

    let diffMinutes = (wH * 60 + wM) - (sH * 60 + sM);
    if (diffMinutes < 0) diffMinutes += 24 * 60;

    const hours = Math.floor(diffMinutes / 60);
    const minutes = diffMinutes % 60;
    
    document.getElementById('total-duration').innerText = minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
    updateCompliment(hours + minutes/60);
}

function updateCompliment(hours) {
    const textEl = document.getElementById('compliment-text');
    let category = 'good';
    if (hours < 6) category = 'low';
    else if (hours >= 7 && hours <= 9) category = 'perfect';
    
    const options = COMPLIMENTS[category];
    const message = options[Math.floor(Math.random() * options.length)];
    textEl.innerText = message.toUpperCase();
}

async function saveEntry() {
    if (!currentUser) {
        showToast('System Error', 'Authentication required for data entry.', 'wakeup');
        return;
    }

    const sleep = document.getElementById('sleep-time').value;
    const wake = document.getElementById('wake-time').value;
    const [sH, sM] = sleep.split(':').map(Number);
    const [wH, wM] = wake.split(':').map(Number);
    let diffMinutes = (wH * 60 + wM) - (sH * 60 + sM);
    if (diffMinutes < 0) diffMinutes += 24 * 60;
    const decimalHours = diffMinutes / 60;
    
    const entry = {
        date: new Date().toLocaleDateString('en-US', { weekday: 'short' }),
        sleep, wake,
        hours: parseFloat(decimalHours.toFixed(1)),
        quality: parseInt(document.querySelector('.quality-btn.active').dataset.score),
        user_id: currentUser.id
    };

    try {
        const { data, error } = await supabaseClient.from('sleep_entries').insert([entry]).select();
        if (error) throw error;
        
        sleepEntries.push(data[0] || entry);
        if (sleepEntries.length > 7) sleepEntries.shift();
        
        showToast('Success', 'Sleep entry logged to system.', 'bedtime');
        showSubScreen('report');
    } catch (err) {
        showToast('System Error', err.message, 'wakeup');
    }
}

function initChart() {
    const ctx = document.getElementById('sleepChart').getContext('2d');
    if (sleepChart) sleepChart.destroy();

    sleepChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: sleepEntries.map(e => e.date),
            datasets: [{
                label: 'Hours',
                data: sleepEntries.map(e => e.hours),
                backgroundColor: '#f59e0b',
                borderColor: '#fbbf24',
                borderWidth: 1,
                borderRadius: 2,
                barThickness: 20
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: {
                    beginAtZero: true, max: 12,
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { color: '#4e6b7c', font: { family: 'Share Tech Mono' } }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: '#4e6b7c', font: { family: 'Share Tech Mono' } }
                }
            }
        }
    });

    updateStats();
}

function updateStats() {
    const avg = sleepEntries.reduce((acc, curr) => acc + curr.hours, 0) / sleepEntries.length;
    const best = Math.max(...sleepEntries.map(e => e.hours));
    const score = Math.round((avg / 8) * 100);

    document.getElementById('avg-sleep').innerText = `${avg.toFixed(1)}h`;
    document.getElementById('best-night').innerText = `${best.toFixed(1)}h`;
    document.getElementById('score-value').innerText = score > 100 ? 100 : score;
    
    let grade = 'OPERATIONAL';
    if (score < 60) grade = 'CRITICAL';
    else if (score < 80) grade = 'SUBOPTIMAL';
    else if (score >= 95) grade = 'OPTIMAL';
    document.getElementById('score-text').innerText = grade;
    
    const insightText = document.getElementById('insight-text');
    if (avg < 7) insightText.innerText = "Current metrics indicate sleep deficit. Increase rest period by 30 mins.";
    else if (score > 90) insightText.innerText = "System performance optimal. Continue current sleep schedule.";
    else insightText.innerText = "Healthy range detected. Try to stabilize cycles for better efficiency.";
}

function renderTips() {
    const container = document.querySelector('.tips-list');
    container.innerHTML = TIPS.map(tip => `
        <div class="tip-card">
            <div class="tip-icon-box"><i data-lucide="${tip.icon}"></i></div>
            <div class="tip-info">
                <h4>${tip.title.toUpperCase()}</h4>
                <p>${tip.text}</p>
            </div>
        </div>
    `).join('');
    if (typeof lucide !== 'undefined') lucide.createIcons();
}
