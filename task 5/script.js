const GEMINI_API_KEY = 'YOUR_GEMINI_KEY_HERE';
const GEMINI_MODEL   = 'gemini-2.5-flash';

async function anthropicCall(prompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }]
    })
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message || 'API error ' + response.status);
  }
  const data = await response.json();
  return data.candidates[0].content.parts[0].text;
}

if (typeof speechSynthesis !== 'undefined') {
  speechSynthesis.getVoices();
  speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices();
}

let currentLang   = 'hinglish';
let currentNotes  = '';
let currentSummaryText = '';
let isSpeaking    = false;
let speechUtter   = null;

const themeBtn      = document.getElementById('themeBtn');
const themeIcon     = themeBtn.querySelector('.theme-icon');
const themeLabel    = themeBtn.querySelector('.theme-label');
const generateBtn   = document.getElementById('generateBtn');
const clearBtn      = document.getElementById('clearBtn');
const notesInput    = document.getElementById('notes');
const subjectSelect = document.getElementById('subject');
const topicInput    = document.getElementById('topic');
const outputSection = document.getElementById('outputSection');
const loadingOverlay= document.getElementById('loadingOverlay');
const loadingText   = document.getElementById('loadingText');
const charCountEl   = document.getElementById('charCount');
const submitQuizBtn = document.getElementById('submitQuiz');
const quizActions   = document.getElementById('quizActions');
const ttsBtn        = document.getElementById('ttsBtn');
const ttsBar        = document.getElementById('ttsBar');
const ttsStopBtn    = document.getElementById('ttsStopBtn');
const pdfBtn        = document.getElementById('pdfBtn');
const chatInput     = document.getElementById('chatInput');
const chatSendBtn   = document.getElementById('chatSendBtn');

function applyTheme(dark) {
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  themeIcon.textContent  = dark ? '🌙' : '☀️';
  themeLabel.textContent = dark ? 'Dark Mode' : 'Light Mode';
  localStorage.setItem('theme', dark ? 'dark' : 'light');
}

themeBtn.addEventListener('click', () => {
  applyTheme(document.documentElement.getAttribute('data-theme') !== 'dark');
});

applyTheme(localStorage.getItem('theme') === 'dark');

document.getElementById('langHinglish').addEventListener('click', () => {
  currentLang = 'hinglish';
  document.getElementById('langHinglish').classList.add('active');
  document.getElementById('langEnglish').classList.remove('active');
});

document.getElementById('langEnglish').addEventListener('click', () => {
  currentLang = 'english';
  document.getElementById('langEnglish').classList.add('active');
  document.getElementById('langHinglish').classList.remove('active');
});

function getLangInstruction() {
  return currentLang === 'hinglish'
    ? 'Write in simple Hinglish (Hindi + English mix) — easy for Indian students to understand.'
    : 'Write in clear, simple English.';
}

notesInput.addEventListener('input', () => {
  charCountEl.textContent = notesInput.value.length;
});

clearBtn.addEventListener('click', () => {
  notesInput.value = '';
  topicInput.value = '';
  subjectSelect.value = '';
  charCountEl.textContent = '0';
  outputSection.style.display = 'none';
  currentNotes = '';
  currentSummaryText = '';
  stopTTS();
});

document.querySelectorAll('.tab-btn').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => {
      c.classList.remove('active');
      c.style.display = 'none';
    });
    tab.classList.add('active');
    const target = document.getElementById('tab-' + tab.dataset.tab);
    target.classList.add('active');
    target.style.display = 'block';
  });
});

generateBtn.addEventListener('click', async () => {
  const notes   = notesInput.value.trim();
  const subject = subjectSelect.value;
  const topic   = topicInput.value.trim();

  if (!notes) { alert('Pehle apne notes paste karo! 📝'); return; }
  if (notes.length < 30) { alert('Thoda zyada text daalo! 📝'); return; }

  currentNotes = notes;

  showInlineSkeleton();
  outputSection.style.display = 'block';
  setTimeout(() => outputSection.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);

  try {
    const [summaryHTML, flashQuiz] = await Promise.all([
      callSummaryAI(notes, subject, topic),
      callFlashQuizAI(notes, subject, topic)
    ]);

    renderSummaryOnly(summaryHTML);
    renderFlashcards(flashQuiz.flashcards);
    renderQuiz(flashQuiz.quiz);
    resetChat();
    saveHistory(currentNotes, subject, topic);

  } catch (err) {
    hideSkeleton();
    console.error(err);
    alert('Kuch error aaya: ' + err.message + '\n\nPage refresh karo ya thodi der baad try karo!');
  }
});

function showTabLoading(tab) {
  const el = document.getElementById(tab === 'flashcards' ? 'flashcardsContent' : 'quizContent');
  if (el) el.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:12px;padding:2.5rem;color:var(--text-sub)">
      <div class="spinner"></div>
      <p style="font-size:0.9rem;font-weight:600">${tab === 'flashcards' ? 'Flashcards' : 'Quiz'} ban rahi hai...</p>
    </div>`;
  if (tab === 'quiz') quizActions.style.display = 'none';
}

function hideTabLoading(tab) {}

let progressInterval = null;

const summaryMsgs = [
  'AI notes padh raha hai... 📖',
  'Key concepts dhundh raha hai... 🔍',
  'Summary likh raha hai... ✍️',
  'Almost ready... ⏳',
];

function startProgressMessages(type) {
  const msgs = summaryMsgs;
  let i = 0;
  progressInterval = setInterval(() => {
    i = (i + 1) % msgs.length;
    if (loadingText) loadingText.textContent = msgs[i];
  }, 3500);
}

function stopProgressMessages() {
  if (progressInterval) { clearInterval(progressInterval); progressInterval = null; }
}

async function callSummaryAI(notes, subject, topic) {
  const subjectLine = subject ? `Subject: ${subject}` : '';
  const topicLine   = topic   ? `Topic: ${topic}` : '';
  const langInstr   = getLangInstruction();

  const prompt = `You are an expert study assistant. Read these student notes and write a DETAILED, COMPREHENSIVE study guide in HTML format.

${subjectLine}
${topicLine}
Language: ${langInstr}

NOTES:
"""
${notes}
"""

Write ONLY the HTML summary — no JSON, no extra text.

Requirements:
- 5 to 8 sections with <h3> headings covering every topic in the notes
- Each section: minimum 4 bullet points inside <ul><li>
- Every bullet = complete sentence with explanation (not just 2-3 words)
- Include definitions, formulas, examples wherever present in notes
- Cover ALL concepts — nothing should be missed
- Format exactly: <h3>Title</h3><ul><li>point</li><li>point</li></ul>
- ${langInstr}`;

  const res = await anthropicCall(prompt);
  let clean = res.replace(/```html|```/g, '').trim();
  clean = clean.replace(/\s(style|class)="[^"]*"/gi, '');
  clean = clean.replace(/<(\/?)h[12]>/gi, '<$1h3>');
  if (clean.includes('<h3>') || clean.includes('<ul>')) return clean;
  return '<h3>Summary</h3><ul><li>' + clean + '</li></ul>';
}

async function callFlashQuizAI(notes, subject, topic) {
  const subjectLine = subject ? `Subject: ${subject}` : '';
  const topicLine   = topic   ? `Topic: ${topic}` : '';
  const langInstr   = getLangInstruction();

  const prompt = `You are an expert study assistant. Based on these notes, generate flashcards and quiz questions.

${subjectLine}
${topicLine}
Language: ${langInstr}

NOTES:
"""
${notes}
"""

Respond ONLY in valid JSON — no markdown, no code fences:
{
  "flashcards": [{"q": "Question?", "a": "Complete answer in 1-2 sentences."}],
  "quiz": [{"q": "Question?", "options": ["A","B","C","D"], "correct": 0, "explanation": "Why this is correct."}]
}

Rules:
- flashcards: exactly 6 pairs, test deep understanding
- quiz: exactly 5 MCQ, "correct" = 0-indexed, all 4 options plausible
- ${langInstr}`;

  const text = await anthropicCall(prompt);
  const clean = text.replace(/```json/g,'').replace(/```/g,'').trim();
  const match = clean.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('JSON nahi mila');
  return JSON.parse(match[0]);
}

function renderAll(data) {
  renderSummary(data.summary);
  renderFlashcards(data.flashcards);
  renderQuiz(data.quiz);
  resetChat();

  outputSection.style.display = 'block';
  setTimeout(() => outputSection.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);

  document.querySelectorAll('.tab-btn').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => { c.classList.remove('active'); c.style.display = 'none'; });
  document.querySelectorAll('.tab-btn')[0].classList.add('active');
  const summaryTab = document.getElementById('tab-summary');
  summaryTab.classList.add('active');
  summaryTab.style.display = 'block';

  saveHistory(currentNotes, subjectSelect.value, topicInput.value.trim());
}

function renderSummaryOnly(html) {
  stopSkeletonMessages();
  renderSummary(html);
  document.querySelectorAll('.tab-btn').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => { c.classList.remove('active'); c.style.display = 'none'; });
  document.querySelectorAll('.tab-btn')[0].classList.add('active');
  const summaryTab = document.getElementById('tab-summary');
  summaryTab.classList.add('active');
  summaryTab.style.display = 'block';
}

function renderSummary(html) {
  document.getElementById('summaryContent').innerHTML = html;
  const temp = document.createElement('div');
  temp.innerHTML = html;
  currentSummaryText = temp.textContent || temp.innerText || '';
}

function renderFlashcards(cards) {
  const container = document.getElementById('flashcardsContent');
  container.innerHTML = cards.map((c, i) => `
    <div class="flashcard" onclick="this.classList.toggle('flipped')">
      <div class="flashcard-inner">
        <div class="flashcard-front">
          <div class="fc-num">Q${i + 1}</div>
          <div class="fc-text">${escapeHtml(c.q)}</div>
          <div class="fc-hint">👆 Click to reveal</div>
        </div>
        <div class="flashcard-back">
          <div class="fc-num">A${i + 1}</div>
          <div class="fc-text">💡 ${escapeHtml(c.a)}</div>
          <div class="fc-hint">👆 Click to flip back</div>
        </div>
      </div>
    </div>`).join('');
}

let quizData = [];

function renderQuiz(questions) {
  quizData = questions;
  const container = document.getElementById('quizContent');
  container.innerHTML = `
    <div class="quiz-progress-bar">
      <span id="quizProgressText" style="font-size:0.82rem;color:var(--text-sub);font-weight:600">0 / ${questions.length} answered</span>
    </div>
    ${questions.map((q, qi) => `
      <div class="quiz-item" id="qi-${qi}">
        <div class="quiz-q">Q${qi + 1}. ${escapeHtml(q.q)}</div>
        <div class="quiz-options">
          ${q.options.map((opt, oi) => `
            <button class="quiz-option" data-qi="${qi}" data-oi="${oi}" onclick="selectOption(this,${qi},${oi})">
              <span class="opt-letter">${['A','B','C','D'][oi]}</span>${escapeHtml(opt)}
            </button>`).join('')}
        </div>
        <div class="quiz-explanation" id="exp-${qi}" style="display:none"></div>
      </div>`).join('')}`;

  quizActions.style.display = 'block';
  document.getElementById('scoreBox')?.remove();
  window.quizAnswers = {};
}

window.selectOption = function(btn, qi, oi) {
  document.querySelectorAll(`[data-qi="${qi}"]`).forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
  window.quizAnswers[qi] = oi;
  const answered = Object.keys(window.quizAnswers).length;
  const progEl = document.getElementById('quizProgressText');
  if (progEl) progEl.textContent = `${answered} / ${quizData.length} answered`;
};

submitQuizBtn.addEventListener('click', () => {
  let score = 0;
  quizData.forEach((q, qi) => {
    const allOpts  = document.querySelectorAll(`[data-qi="${qi}"]`);
    const selected = document.querySelector(`[data-qi="${qi}"].selected`);
    allOpts.forEach(b => {
      b.disabled = true;
      b.style.cursor = 'default';
      if (parseInt(b.dataset.oi) === q.correct) b.classList.add('correct');
    });
    if (selected) {
      if (parseInt(selected.dataset.oi) === q.correct) score++;
      else selected.classList.add('wrong');
    }
    if (q.explanation) {
      const expEl = document.getElementById(`exp-${qi}`);
      if (expEl) { expEl.innerHTML = `<span style="color:var(--primary);font-weight:700">💡 Explanation:</span> ${escapeHtml(q.explanation)}`; expEl.style.display = 'block'; }
    }
  });

  const pct = Math.round((score / quizData.length) * 100);
  const emoji = pct === 100 ? '🏆' : pct >= 80 ? '🎉' : pct >= 60 ? '👍' : '💪';
  const msg   = pct === 100 ? 'Zabardast! Sab sahi! Champion!' : pct >= 80 ? 'Bahut accha! Almost perfect!' : pct >= 60 ? 'Accha kiya! Thoda aur padho 📚' : 'Koi baat nahi — dobara try karo! 💪';

  document.getElementById('scoreBox')?.remove();
  const scoreBox = document.createElement('div');
  scoreBox.id = 'scoreBox';
  scoreBox.className = 'score-box';
  scoreBox.innerHTML = `
    <div class="score-emoji">${emoji}</div>
    <div class="score-num">${score} / ${quizData.length}</div>
    <div class="score-pct">${pct}% Score</div>
    <div class="score-msg">${msg}</div>
    <button class="btn btn-secondary" onclick="retakeQuiz()" style="margin-top:1rem;font-size:0.85rem;padding:8px 20px">🔄 Dobara Try Karo</button>`;
  document.getElementById('quizContent').after(scoreBox);
  quizActions.style.display = 'none';
  scoreBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
});

window.retakeQuiz = function() {
  window.quizAnswers = {};
  document.querySelectorAll('.quiz-option').forEach(b => {
    b.disabled = false; b.classList.remove('selected','correct','wrong'); b.style.cursor = 'pointer';
  });
  document.querySelectorAll('.quiz-explanation').forEach(e => e.style.display = 'none');
  document.getElementById('scoreBox')?.remove();
  quizActions.style.display = 'block';
  const progEl = document.getElementById('quizProgressText');
  if (progEl) progEl.textContent = `0 / ${quizData.length} answered`;
};

function resetChat() {
  const messages = document.getElementById('chatMessages');
  messages.innerHTML = `
    <div class="chat-welcome">
      <div class="chat-welcome-icon">🤖</div>
      <p>Main tumhare notes padh chuka hoon! Koi bhi sawaal puchho — main context ke saath jawab dunga.</p>
      <div class="chat-suggestions">
        <button class="suggestion-btn" onclick="sendSuggestion(this)">Is topic ka most important concept kya hai?</button>
        <button class="suggestion-btn" onclick="sendSuggestion(this)">Exam ke liye kya yaad karna zaroori hai?</button>
        <button class="suggestion-btn" onclick="sendSuggestion(this)">Ek real-life example do is topic ka</button>
      </div>
    </div>`;
}

window.sendSuggestion = function(btn) {
  chatInput.value = btn.textContent;
  sendChatMessage();
};

chatSendBtn.addEventListener('click', sendChatMessage);
chatInput.addEventListener('keydown', e => { if (e.key === 'Enter') sendChatMessage(); });

async function sendChatMessage() {
  const question = chatInput.value.trim();
  if (!question) return;
  if (!currentNotes) { alert('Pehle notes generate karo!'); return; }

  chatInput.value = '';
  document.querySelector('.chat-welcome')?.remove();
  addChatBubble(question, 'user');

  const typingId = 'typing-' + Date.now();
  document.getElementById('chatMessages').insertAdjacentHTML('beforeend', `
    <div class="chat-bubble ai" id="${typingId}">
      <span class="typing-dots"><span></span><span></span><span></span></span>
    </div>`);
  document.getElementById('chatMessages').scrollTop = 9999;

  try {
    const langInstr = getLangInstruction();
    const prompt = `You are a helpful AI study assistant. The student has shared these notes with you:

"""
${currentNotes}
"""

The student is asking: "${question}"

Answer based ONLY on the notes provided. If the answer is not in the notes, say so politely.
${langInstr}
Keep the answer concise and helpful (2-4 sentences max).`;

    const text = await anthropicCall(prompt);

    document.getElementById(typingId)?.remove();
    addChatBubble(text, 'ai');
  } catch (err) {
    document.getElementById(typingId)?.remove();
    addChatBubble('Maafi chahta hoon, kuch error aaya. Dobara try karo!', 'ai');
  }
}

function addChatBubble(text, role) {
  const messages = document.getElementById('chatMessages');
  const div = document.createElement('div');
  div.className = `chat-bubble ${role}`;
  div.textContent = text;
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
}

let ttsWordEls   = [];
let ttsContainer = null;
let isPaused     = false;

document.getElementById('ttsPauseBtn').addEventListener('click', () => {
  if (!isSpeaking) return;
  if (isPaused) {
    window.speechSynthesis.resume();
    isPaused = false;
    document.getElementById('ttsPauseBtn').textContent = '⏸ Pause';
  } else {
    window.speechSynthesis.pause();
    isPaused = true;
    document.getElementById('ttsPauseBtn').textContent = '▶ Resume';
  }
});

ttsBtn.addEventListener('click', () => {
  if (isSpeaking) { stopTTS(); return; }
  startTTS();
});

function getTextForTTS() {
  const activeTab = document.querySelector('.tab-content.active');
  let text = '';
  let container = null;

  if (activeTab.id === 'tab-summary') {
    container = document.getElementById('summaryContent');
    text = currentSummaryText;
  } else if (activeTab.id === 'tab-flashcards') {
    container = document.getElementById('flashcardsContent');
    document.querySelectorAll('.flashcard').forEach((c, i) => {
      const q = c.querySelector('.flashcard-front .fc-text')?.textContent || '';
      const a = c.querySelector('.flashcard-back .fc-text')?.textContent?.replace('💡 ', '') || '';
      text += 'Card ' + (i+1) + '. Question: ' + q + '. Answer: ' + a + '. ';
    });
  } else if (activeTab.id === 'tab-quiz') {
    container = document.getElementById('quizContent');
    document.querySelectorAll('.quiz-item').forEach(q => {
      text += q.querySelector('.quiz-q')?.textContent + '. ';
    });
  } else {
    alert('Summary, Flashcards ya Quiz tab pe jao sunne ke liye!');
  }
  return { text: text.trim(), container };
}

function buildWordSpans(text, container) {
  container._originalHTML = container.innerHTML;
  ttsWordEls = [];
  let idx = 0;
  const wrapped = text.replace(/\S+/g, word => {
    return '<span class="tts-word" data-idx="' + (idx++) + '">' + word + '</span>';
  });
  container.innerHTML = wrapped;
  ttsWordEls = Array.from(container.querySelectorAll('.tts-word'));
}

function startTTS() {
  const { text, container } = getTextForTTS();
  if (!text || !container) return;

  ttsContainer = container;
  buildWordSpans(text, container);

  speechUtter = new SpeechSynthesisUtterance(text);

  const voices = window.speechSynthesis.getVoices();
  let selectedVoice = null;

  if (currentLang === 'english') {
    const preferred = [
      'Google UK English Female',
      'Microsoft Libby Online (Natural) - English (United Kingdom)',
      'Microsoft Sonia Online (Natural) - English (United Kingdom)',
      'Samantha', 'Karen', 'Moira',
      'Microsoft Zira - English (United States)',
    ];
    for (const name of preferred) {
      const f = voices.find(v => v.name === name);
      if (f) { selectedVoice = f; break; }
    }
    if (!selectedVoice)
      selectedVoice = voices.find(v => v.lang.startsWith('en') && v.name.toLowerCase().includes('female'))
        || voices.find(v => v.lang === 'en-GB')
        || voices.find(v => v.lang.startsWith('en'));
  } else {
    const preferredHi = [
      'Microsoft Swara Online (Natural) - Hindi (India)',
      'Google हिन्दी', 'Lekha',
      'Google UK English Female',
      'Microsoft Libby Online (Natural) - English (United Kingdom)',
      'Samantha',
    ];
    for (const name of preferredHi) {
      const f = voices.find(v => v.name === name);
      if (f) { selectedVoice = f; break; }
    }
    if (!selectedVoice)
      selectedVoice = voices.find(v => v.lang === 'hi-IN')
        || voices.find(v => v.lang.startsWith('hi'))
        || voices.find(v => v.lang.startsWith('en') && v.name.toLowerCase().includes('female'))
        || voices.find(v => v.lang.startsWith('en'));
  }

  if (selectedVoice) speechUtter.voice = selectedVoice;
  speechUtter.lang   = selectedVoice?.lang || (currentLang === 'hinglish' ? 'hi-IN' : 'en-GB');
  speechUtter.rate   = 0.82;
  speechUtter.pitch  = 0.95;
  speechUtter.volume = 1.0;

  speechUtter.onboundary = (e) => {
    if (e.name !== 'word') return;
    ttsWordEls.forEach(el => el.classList.remove('tts-highlight'));
    const charIndex = e.charIndex;
    let count = 0;
    for (let i = 0; i < ttsWordEls.length; i++) {
      const len = (ttsWordEls[i]?.textContent || '').length;
      if (charIndex >= count && charIndex < count + len) {
        ttsWordEls[i].classList.add('tts-highlight');
        ttsWordEls[i].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        break;
      }
      count += len + 1;
    }
  };

  speechUtter.onstart = () => {
    isSpeaking = true; isPaused = false;
    ttsBtn.innerHTML = '⏹ <span class="action-label">Stop</span>';
    ttsBar.style.display = 'flex';
    document.getElementById('ttsPauseBtn').textContent = '⏸ Pause';
  };
  speechUtter.onend   = () => { restoreContainer(); resetTTSUI(); };
  speechUtter.onerror = () => { restoreContainer(); resetTTSUI(); };

  window.speechSynthesis.speak(speechUtter);
}

function restoreContainer() {
  if (ttsContainer && ttsContainer._originalHTML !== undefined) {
    ttsContainer.innerHTML = ttsContainer._originalHTML;
    ttsContainer._originalHTML = undefined;
  }
  ttsWordEls = [];
}

function resetTTSUI() {
  isSpeaking = false; isPaused = false;
  ttsBtn.innerHTML = '🔊 <span class="action-label">Listen</span>';
  ttsBar.style.display = 'none';
}

ttsStopBtn.addEventListener('click', stopTTS);

function stopTTS() {
  window.speechSynthesis.cancel();
  restoreContainer();
  resetTTSUI();
}

pdfBtn.addEventListener('click', async () => {
  if (!currentNotes) { alert('Pehle notes generate karo!'); return; }

  showLoading(true, 'PDF ban raha hai... 📥');

  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    const subject = subjectSelect.value || 'General';
    const topic   = topicInput.value.trim() || 'Study Notes';
    const date    = new Date().toLocaleDateString('en-IN');
    const pageW   = doc.internal.pageSize.getWidth();
    const margin  = 15;
    const maxW    = pageW - margin * 2;
    let y = 20;

    function addText(text, size, style, color = [30, 30, 30]) {
      doc.setFontSize(size);
      doc.setFont('helvetica', style);
      doc.setTextColor(...color);
      const lines = doc.splitTextToSize(String(text), maxW);
      if (y + lines.length * (size * 0.4) > 280) { doc.addPage(); y = 20; }
      doc.text(lines, margin, y);
      y += lines.length * (size * 0.45) + 2;
    }

    function addLine(color = [200, 200, 210]) {
      doc.setDrawColor(...color);
      doc.line(margin, y, pageW - margin, y);
      y += 5;
    }

    doc.setFillColor(124, 58, 237);
    doc.rect(0, 0, pageW, 40, 'F');
    doc.setFontSize(20); doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text('AI Study Buddy', margin, 18);
    doc.setFontSize(11); doc.setFont('helvetica', 'normal');
    doc.text(`${subject} — ${topic}`, margin, 28);
    doc.text(`Generated: ${date}`, margin, 36);
    y = 52;

    addText('SUMMARY', 14, 'bold', [124, 58, 237]);
    addLine();
    const summaryEl = document.getElementById('summaryContent');
    const summaryLines = (summaryEl.innerText || summaryEl.textContent || '').split('\n').filter(l => l.trim());
    summaryLines.forEach(line => {
      const trimmed = line.trim();
      if (!trimmed) return;
      if (trimmed.length < 60 && !trimmed.startsWith('•') && !trimmed.startsWith('-')) {
        addText(trimmed, 11, 'bold', [50, 50, 80]);
      } else {
        addText('• ' + trimmed.replace(/^[•\-]\s*/, ''), 10, 'normal');
      }
    });

    y += 6;
    doc.addPage(); y = 20;
    addText('FLASHCARDS', 14, 'bold', [124, 58, 237]);
    addLine();

    const fcCards = document.querySelectorAll('.flashcard');
    fcCards.forEach((card, i) => {
      const q = card.querySelector('.flashcard-front .fc-text')?.textContent?.trim() || '';
      const a = card.querySelector('.flashcard-back .fc-text')?.textContent?.replace('💡 ', '').trim() || '';
      if (y > 260) { doc.addPage(); y = 20; }
      doc.setFillColor(237, 233, 254);
      doc.roundedRect(margin, y - 4, maxW, 22, 3, 3, 'F');
      addText(`Q${i+1}: ${q}`, 10, 'bold', [80, 50, 180]);
      addText(`A: ${a}`, 10, 'normal', [40, 40, 40]);
      y += 4;
    });

    y += 6;
    doc.addPage(); y = 20;
    addText('MCQ QUIZ', 14, 'bold', [124, 58, 237]);
    addLine();

    quizData.forEach((q, qi) => {
      if (y > 240) { doc.addPage(); y = 20; }
      addText(`Q${qi+1}. ${q.q}`, 10, 'bold', [30, 30, 30]);
      q.options.forEach((opt, oi) => {
        const letter = ['A','B','C','D'][oi];
        const isCorrect = oi === q.correct;
        addText(`  ${letter}. ${opt}${isCorrect ? ' ✓' : ''}`, 9, isCorrect ? 'bold' : 'normal', isCorrect ? [16, 185, 129] : [80, 80, 80]);
      });
      if (q.explanation) addText(`   💡 ${q.explanation}`, 9, 'italic', [100, 100, 130]);
      y += 3;
    });

    const totalPages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFontSize(8); doc.setFont('helvetica', 'normal');
      doc.setTextColor(150, 150, 170);
      doc.text(`AI Study Buddy  |  Page ${p} of ${totalPages}`, margin, 292);
    }

    doc.save(`StudyNotes_${subject}_${topic}_${date.replace(/\//g,'-')}.pdf`);
    showLoading(false);

  } catch (err) {
    showLoading(false);
    console.error(err);
    alert('PDF export mein error: ' + err.message);
  }
});

function showInlineSkeleton() {
  document.getElementById('summaryContent').innerHTML = `
    <div class="skeleton-wrap">
      <div class="skel skel-title"></div>
      <div class="skel skel-line"></div>
      <div class="skel skel-line short"></div>
      <div class="skel skel-line"></div>
      <div class="skel skel-title" style="margin-top:1.2rem"></div>
      <div class="skel skel-line short"></div>
      <div class="skel skel-line"></div>
      <div class="skel skel-line short"></div>
      <div class="skel skel-title" style="margin-top:1.2rem"></div>
      <div class="skel skel-line"></div>
      <div class="skel skel-line short"></div>
      <div class="skel skel-line"></div>
      <div class="skel-msg">🤖 AI notes padh raha hai...</div>
    </div>`;

  document.getElementById('flashcardsContent').innerHTML = `
    <div class="skeleton-wrap">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem">
        ${Array(4).fill('<div class="skel skel-card"></div>').join('')}
      </div>
      <div class="skel-msg">🃏 Flashcards ban rahi hain...</div>
    </div>`;

  document.getElementById('quizContent').innerHTML = `
    <div class="skeleton-wrap">
      ${Array(3).fill(`
        <div class="skel skel-line" style="width:90%;margin-bottom:8px"></div>
        <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:1.5rem">
          ${Array(4).fill('<div class="skel skel-line short"></div>').join('')}
        </div>`).join('')}
      <div class="skel-msg">❓ Quiz taiyaar ho raha hai...</div>
    </div>`;

  quizActions.style.display = 'none';

  startSkeletonMessages();
}

const skelMsgs = [
  ['🤖 AI notes padh raha hai...', '🃏 Flashcards ban rahi hain...', '❓ Quiz taiyaar ho raha hai...'],
  ['🔍 Key concepts dhundh raha hai...', '📖 Questions soch raha hai...', '✍️ Options likh raha hai...'],
  ['✍️ Summary likh raha hai...', '🎯 Important points mark kar raha hai...', '🏆 Score ready ho raha hai...'],
  ['📚 Almost ready...', '⏳ Thoda aur wait karo...', '✨ Almost done...'],
];
let skelInterval = null;
let skelIdx = 0;

function startSkeletonMessages() {
  skelIdx = 0;
  skelInterval = setInterval(() => {
    skelIdx = (skelIdx + 1) % skelMsgs.length;
    const msgs = skelMsgs[skelIdx];
    const els = document.querySelectorAll('.skel-msg');
    els.forEach((el, i) => { if (msgs[i]) el.textContent = msgs[i]; });
  }, 3000);
}

function stopSkeletonMessages() {
  if (skelInterval) { clearInterval(skelInterval); skelInterval = null; }
}

function hideSkeleton() {
  stopSkeletonMessages();
  document.getElementById('summaryContent').innerHTML = '';
  document.getElementById('flashcardsContent').innerHTML = '';
  document.getElementById('quizContent').innerHTML = '';
}

function showLoading(show, msg = '') {
  loadingOverlay.style.display = show ? 'flex' : 'none';
  if (msg && loadingText) loadingText.textContent = msg;
}

function saveHistory(notes, subject, topic) {
  const history = JSON.parse(localStorage.getItem('studyHistory') || '[]');
  history.unshift({ id: Date.now(), date: new Date().toLocaleDateString('en-IN'), subject: subject || 'General', topic: topic || '-', wordCount: notes.split(' ').length });
  if (history.length > 10) history.pop();
  localStorage.setItem('studyHistory', JSON.stringify(history));
}

function escapeHtml(str = '') {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}