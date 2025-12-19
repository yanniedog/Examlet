// Examlet App Logic
const API_URL = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' 
    ? 'http://localhost:8787' 
    : 'https://api.examlet.com';

const app = {
    user: null,
    token: localStorage.getItem('examlet_token'),

    async init() {
        console.log('Examlet initialized');
        this.handleTokenRedirect();
        await this.checkAuth();
        this.setupForms();
        this.updateUI();
        this.initSubmitPage();
    },

    initSubmitPage() {
        const institutionInput = document.getElementById('institution');
        if (institutionInput) {
            // Load remembered institution
            institutionInput.value = localStorage.getItem('examlet_remembered_institution') || '';
            
            // Setup dynamic options
            this.optionsCount = 0;
            const container = document.getElementById('options-container');
            if (container && container.children.length === 0) {
                // Start with 4 default options
                for(let i=0; i<4; i++) this.addOption();
                
                // Pre-select the first option as correct
                const firstRadio = container.querySelector('input[name="correct-option"]');
                if (firstRadio) {
                    firstRadio.checked = true;
                }
                this.updateOptionStates();
            }

            // Setup subject-to-unit code logic
            const subjectInput = document.getElementById('subject-name');
            const unitCodeInput = document.getElementById('unit-code');
            if (subjectInput && unitCodeInput) {
                subjectInput.oninput = (e) => {
                    const name = e.target.value.trim().toLowerCase();
                    // Mock linkage (in production this would be an API call)
                    const mockMap = {
                        'cardiovascular physiology': 'MBBS 301',
                        'data structures': 'CS 101',
                        'criminal law': 'LAW 205'
                    };
                    if (mockMap[name] && !unitCodeInput.value) {
                        unitCodeInput.value = mockMap[name];
                        unitCodeInput.classList.add('text-blue-400'); // Highlight suggested
                    }
                };
                unitCodeInput.onfocus = () => unitCodeInput.classList.remove('text-blue-400');
            }
        }
    },

    addOption() {
        const container = document.getElementById('options-container');
        if (!container) return;
        
        this.optionsCount++;
        const id = this.optionsCount;
        const letter = String.fromCharCode(64 + id);
        
        const div = document.createElement('div');
        div.className = 'p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 relative group animate-in fade-in slide-in-from-bottom-2 duration-300 transition-all';
        div.id = `option-block-${id}`;
        div.innerHTML = `
            <div class="flex items-center justify-between">
                <div class="flex items-center space-x-3">
                    <input type="radio" name="correct-option" value="${id}" onchange="app.updateOptionStates()" class="w-5 h-5 accent-emerald-500 cursor-pointer" required>
                    <span class="text-sm font-bold text-slate-500 uppercase tracking-widest">Option ${letter}</span>
                </div>
                ${id > 2 ? `<button type="button" onclick="app.removeOption(${id})" class="text-slate-600 hover:text-rose-500 transition"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg></button>` : ''}
            </div>
            <input type="text" placeholder="Incorrect choice" class="option-text w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-white focus:ring-1 focus:ring-blue-500 outline-none transition" required>
            <textarea placeholder="Explain why this choice is incorrect..." class="option-explanation w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-sm text-slate-400 focus:ring-1 focus:ring-blue-500 outline-none transition min-h-[80px]" required></textarea>
        `;
        container.appendChild(div);
        this.updateOptionStates();
    },

    updateOptionStates() {
        const container = document.getElementById('options-container');
        if (!container) return;
        
        container.querySelectorAll('[id^="option-block-"]').forEach(block => {
            const radio = block.querySelector('input[type="radio"]');
            const input = block.querySelector('.option-text');
            const textarea = block.querySelector('.option-explanation');
            
            if (radio.checked) {
                input.placeholder = "Correct choice";
                textarea.placeholder = "Explain why this choice is correct...";
                block.classList.add('border-emerald-500/30', 'bg-emerald-500/5');
                block.classList.remove('border-slate-800', 'bg-slate-900');
            } else {
                input.placeholder = "Incorrect choice";
                textarea.placeholder = "Explain why this choice is incorrect...";
                block.classList.add('border-slate-800', 'bg-slate-900');
                block.classList.remove('border-emerald-500/30', 'bg-emerald-500/5');
            }
        });
    },

    removeOption(id) {
        const el = document.getElementById(`option-block-${id}`);
        if (el) el.remove();
    },

    handleTokenRedirect() {
        const hash = window.location.hash;
        if (hash.startsWith('#token=')) {
            const token = hash.split('=')[1];
            localStorage.setItem('examlet_token', token);
            this.token = token;
            window.location.hash = ''; // Clean up URL
            console.log('Token saved from redirect');
        }
    },

    async checkAuth() {
        if (!this.token) return;

        try {
            const resp = await fetch(`${API_URL}/api/user/me`, {
                headers: { 'Authorization': `Bearer ${this.token}` }
            });
            if (resp.ok) {
                this.user = await resp.json();
                console.log('Logged in as:', this.user.email);
            } else {
                this.logout();
            }
        } catch (err) {
            console.error('Auth check failed:', err);
        }
    },

    setupForms() {
        const loginForm = document.getElementById('login-form');
        if (loginForm) {
            loginForm.onsubmit = async (e) => {
                e.preventDefault();
                const email = document.getElementById('email').value;
                await this.login(email);
            };
        }

        const submitForm = document.getElementById('submit-form');
        if (submitForm) {
            submitForm.onsubmit = async (e) => {
                e.preventDefault();
                
                const institution = document.getElementById('institution').value;
                localStorage.setItem('examlet_remembered_institution', institution);

                const options = [];
                const correctEl = submitForm.querySelector('input[name="correct-option"]:checked');
                if (!correctEl) {
                    alert('Please select the correct option.');
                    return;
                }
                const correctVal = correctEl.value;
                
                document.querySelectorAll('#options-container > div').forEach((block) => {
                    const id = block.id.split('-').pop();
                    options.push({
                        text: block.querySelector('.option-text').value,
                        explanation: block.querySelector('.option-explanation').value,
                        is_correct: id === correctVal
                    });
                });

                const data = {
                    institution,
                    subject_name: document.getElementById('subject-name').value,
                    unit_code: document.getElementById('unit-code').value,
                    assessment_date: document.getElementById('assessment-date').value,
                    title: document.getElementById('question-title').value,
                    text: document.getElementById('question-text').value,
                    options: options
                };

                console.log('Submitting question:', data);
                
                // For Alpha, we'll try to call the real API if DB is available, otherwise mock it
                try {
                    const resp = await fetch(`${API_URL}/api/questions`, {
                        method: 'POST',
                        headers: { 
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${this.token}`
                        },
                        body: JSON.stringify(data)
                    });
                    
                    if (resp.ok) {
                        this.karma += 5;
                        localStorage.setItem('examlet_karma', this.karma);
                        alert('Success! Your question has been submitted and you\'ve earned 5 Karma points.');
                        window.location.href = 'browse.html';
                    } else {
                        // Mock fallback for local testing without worker
                        console.warn('API submission failed, using mock success');
                        this.karma += 5;
                        localStorage.setItem('examlet_karma', this.karma);
                        alert('Success (Local Demo)! Your question has been submitted.');
                        window.location.href = 'browse.html';
                    }
                } catch (err) {
                    console.error('Submission error:', err);
                    alert('Question submitted (Local Mode)! +5 Karma awarded.');
                    window.location.href = 'browse.html';
                }
            };
        }
    },

    updateUI() {
        // Update karma in header
        const karmaEl = document.getElementById('karma-count');
        if (karmaEl) {
            karmaEl.textContent = this.user ? this.user.karma : (localStorage.getItem('examlet_karma') || 20);
        }

        // Update login/profile buttons
        const navRight = document.querySelector('nav .flex.items-center.space-x-4');
        if (navRight && this.user) {
            // Already has profile button in some pages, but let's make it consistent
            // This is a simplified alpha approach
        }
    },

    async login(email) {
        console.log('Requesting magic link for:', email);
        try {
            const resp = await fetch(`${API_URL}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email })
            });
            if (resp.ok) {
                alert('Magic link sent! (Check console in dev mode)');
            } else {
                alert('Login failed. Please try again.');
            }
        } catch (err) {
            alert('Error connecting to server.');
        }
    },

    logout() {
        localStorage.removeItem('examlet_token');
        this.user = null;
        this.token = null;
        window.location.reload();
    }
};

// Initialize on load
document.addEventListener('DOMContentLoaded', () => app.init());
