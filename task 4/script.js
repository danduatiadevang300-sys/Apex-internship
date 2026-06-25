const navbar = document.getElementById('navbar');
window.addEventListener('scroll', () => {
  navbar.classList.toggle('scrolled', window.scrollY > 60);
});

const navToggle = document.getElementById('navToggle');
const navLinks  = document.getElementById('navLinks');
navToggle.addEventListener('click', () => {
  navLinks.classList.toggle('open');
  const spans = navToggle.querySelectorAll('span');
  if (navLinks.classList.contains('open')) {
    spans[0].style.cssText = 'transform: rotate(45deg) translate(5px,5px)';
    spans[1].style.cssText = 'opacity:0';
    spans[2].style.cssText = 'transform: rotate(-45deg) translate(5px,-5px)';
  } else {
    spans.forEach(s => s.style.cssText = '');
  }
});
navLinks.querySelectorAll('a').forEach(a => {
  a.addEventListener('click', () => {
    navLinks.classList.remove('open');
    navToggle.querySelectorAll('span').forEach(s => s.style.cssText = '');
  });
});


const canvas = document.getElementById('particleCanvas');
const ctx    = canvas.getContext('2d');
let W, H, particles = [], mouse = { x: null, y: null };

function resize() {
  W = canvas.width  = window.innerWidth;
  H = canvas.height = window.innerHeight;
}
resize();
window.addEventListener('resize', resize);
document.addEventListener('mousemove', e => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
});
document.addEventListener('mouseleave', () => { mouse.x = null; mouse.y = null; });

const PARTICLE_COUNT = 70;
const COLORS = ['rgba(0,229,255,', 'rgba(168,85,247,', 'rgba(255,93,78,'];

class Particle {
  constructor() { this.reset(); }
  reset() {
    this.x  = Math.random() * W;
    this.y  = Math.random() * H;
    this.vx = (Math.random() - 0.5) * 0.5;
    this.vy = (Math.random() - 0.5) * 0.5;
    this.r  = Math.random() * 2 + 1;
    this.col = COLORS[Math.floor(Math.random() * COLORS.length)];
    this.alpha = Math.random() * 0.5 + 0.2;
  }
  update() {
    this.x += this.vx;
    this.y += this.vy;
    if (this.x < 0 || this.x > W) this.vx *= -1;
    if (this.y < 0 || this.y > H) this.vy *= -1;

   
    if (mouse.x !== null) {
      const dx = this.x - mouse.x;
      const dy = this.y - mouse.y;
      const d  = Math.sqrt(dx * dx + dy * dy);
      if (d < 100) {
        this.x += (dx / d) * 1.5;
        this.y += (dy / d) * 1.5;
      }
    }
  }
  draw() {
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    ctx.fillStyle = this.col + this.alpha + ')';
    ctx.fill();
  }
}

for (let i = 0; i < PARTICLE_COUNT; i++) particles.push(new Particle());

function connectParticles() {
  for (let i = 0; i < particles.length; i++) {
    for (let j = i + 1; j < particles.length; j++) {
      const dx   = particles[i].x - particles[j].x;
      const dy   = particles[i].y - particles[j].y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 140) {
        const alpha = (1 - dist / 140) * 0.25;
        const grad  = ctx.createLinearGradient(
          particles[i].x, particles[i].y,
          particles[j].x, particles[j].y
        );
        grad.addColorStop(0, particles[i].col + alpha + ')');
        grad.addColorStop(1, particles[j].col + alpha + ')');
        ctx.beginPath();
        ctx.strokeStyle = grad;
        ctx.lineWidth   = 0.8;
        ctx.moveTo(particles[i].x, particles[i].y);
        ctx.lineTo(particles[j].x, particles[j].y);
        ctx.stroke();
      }
    }
    
    if (mouse.x !== null) {
      const dx   = particles[i].x - mouse.x;
      const dy   = particles[i].y - mouse.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 180) {
        const alpha = (1 - dist / 180) * 0.5;
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(0,229,255,' + alpha + ')';
        ctx.lineWidth   = 1;
        ctx.moveTo(particles[i].x, particles[i].y);
        ctx.lineTo(mouse.x, mouse.y);
        ctx.stroke();
      }
    }
  }
}

function animateParticles() {
  ctx.clearRect(0, 0, W, H);
  particles.forEach(p => { p.update(); p.draw(); });
  connectParticles();
  requestAnimationFrame(animateParticles);
}
animateParticles();

const titles  = ['Full Stack Developer', 'Python Developer', 'Flask Developer'];
const el      = document.getElementById('typingText');
let  tIdx     = 0, cIdx = 0, deleting = false;

function type() {
  const current = titles[tIdx];
  if (!deleting) {
    el.textContent = current.slice(0, ++cIdx);
    if (cIdx === current.length) {
      deleting = true;
      setTimeout(type, 2200);
      return;
    }
    setTimeout(type, 80);
  } else {
    el.textContent = current.slice(0, --cIdx);
    if (cIdx === 0) {
      deleting = false;
      tIdx = (tIdx + 1) % titles.length;
      setTimeout(type, 400);
      return;
    }
    setTimeout(type, 45);
  }
}
type();

const revealObserver = new IntersectionObserver(entries => {
  entries.forEach((entry, i) => {
    if (entry.isIntersecting) {
      entry.target.style.transitionDelay = (i * 0.08) + 's';
      entry.target.classList.add('visible');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

const barObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.querySelectorAll('.skill-fill').forEach(fill => {
        const w = fill.getAttribute('data-w');
        fill.style.width = w + '%';
      });
      barObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.3 });

document.querySelectorAll('.skill-group').forEach(g => barObserver.observe(g));

const counterObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.querySelectorAll('.stat-num').forEach(num => {
        const target = parseInt(num.getAttribute('data-target'));
        let current = 0;
        const step  = Math.ceil(target / 40);
        const timer = setInterval(() => {
          current = Math.min(current + step, target);
          num.textContent = current + '+';
          if (current >= target) clearInterval(timer);
        }, 40);
      });
      counterObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.5 });

const heroSection = document.querySelector('.hero');
if (heroSection) counterObserver.observe(heroSection);

const photoInput  = document.getElementById('photoUpload');
const profileImg  = document.getElementById('profileImg');
const placeholder = document.getElementById('profilePlaceholder');

photoInput.addEventListener('change', function () {
  const file = this.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    profileImg.src = e.target.result;
    profileImg.classList.add('visible');
    placeholder.style.display = 'none';
   
    try { localStorage.setItem('devang_profile_photo', e.target.result); } catch(e) {}
  };
  reader.readAsDataURL(file);
});


try {
  const saved = localStorage.getItem('devang_profile_photo');
  if (saved) {
    profileImg.src = saved;
    profileImg.classList.add('visible');
    placeholder.style.display = 'none';
  }
} catch(e) {}


function downloadResume() {
  const resumeHTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Devang Sharma — Resume</title>
  <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300;400;500;600;700&display=swap" rel="stylesheet"/>
  <style>
    *{margin:0;padding:0;box-sizing:border-box;}
    body{font-family:'Space Grotesk',sans-serif;background:#fff;color:#1a1a2e;padding:40px;max-width:780px;margin:0 auto;font-size:13px;line-height:1.6;}
    h1{font-size:28px;font-weight:700;color:#1a1a2e;letter-spacing:-0.5px;}
    .subtitle{color:#6366f1;font-weight:600;font-size:14px;margin-top:2px;}
    .contact-row{display:flex;gap:16px;flex-wrap:wrap;margin-top:8px;font-size:12px;color:#555;}
    .contact-row a{color:#6366f1;text-decoration:none;}
    .divider{border:none;border-top:2px solid #6366f1;margin:16px 0;}
    h2{font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:2px;color:#6366f1;margin-bottom:10px;margin-top:20px;}
    .section-block{margin-bottom:8px;}
    .role{font-weight:600;color:#1a1a2e;font-size:13px;}
    .meta{color:#888;font-size:12px;margin-top:1px;}
    ul{margin-left:16px;color:#444;margin-top:6px;}
    ul li{margin-bottom:3px;}
    .skills-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:4px;}
    .skill-cat h4{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#888;margin-bottom:6px;}
    .skill-tags{display:flex;flex-wrap:wrap;gap:4px;}
    .skill-tag{background:#f0f0ff;border:1px solid #c7d2fe;color:#4338ca;font-size:11px;padding:2px 8px;border-radius:50px;}
    .project-item{margin-bottom:10px;}
    .project-name{font-weight:600;font-size:13px;}
    .project-stack{font-size:11px;color:#6366f1;margin-top:1px;}
    .project-desc{font-size:12px;color:#555;margin-top:3px;}
  </style>
</head>
<body>
  <h1>Devang Sharma</h1>
  <div class="subtitle">Full Stack Developer · Python Developer · Flask Developer</div>
  <div class="contact-row">
    <span>📱 +91 93037 47245</span>
    <span>✉️ <a href="mailto:d3vang001@gmail.com">d3vang001@gmail.com</a></span>
    <span>🔗 <a href="https://www.linkedin.com/in/devang-sharma-99852731a/">LinkedIn</a></span>
    <span>🐙 <a href="https://github.com/sharmadevang632-Web-Dev">GitHub</a></span>
  </div>
  <hr class="divider"/>

  <h2>Profile</h2>
  <p>Passionate Full Stack Developer and 3rd-year B.Tech student at Jaypee University of Engineering and Technology. Experienced in building complete web applications using modern frontend technologies, Python, Flask, REST APIs, and databases. Currently expanding into Machine Learning and data-driven application development.</p>

  <h2>Education</h2>
  <div class="section-block">
    <div class="role">B.Tech — Computer Science &amp; Engineering</div>
    <div class="meta">Jaypee University of Engineering and Technology · 3rd Year · 2022–2026</div>
  </div>

  <h2>Technical Skills</h2>
  <div class="skills-grid">
    <div class="skill-cat">
      <h4>Frontend</h4>
      <div class="skill-tags">
        <span class="skill-tag">HTML5</span><span class="skill-tag">CSS3</span>
        <span class="skill-tag">JavaScript</span><span class="skill-tag">Bootstrap</span>
        <span class="skill-tag">React.js</span>
      </div>
    </div>
    <div class="skill-cat">
      <h4>Backend</h4>
      <div class="skill-tags">
        <span class="skill-tag">Python</span><span class="skill-tag">Flask</span>
        <span class="skill-tag">REST APIs</span><span class="skill-tag">JWT Auth</span>
      </div>
    </div>
    <div class="skill-cat">
      <h4>Database &amp; Tools</h4>
      <div class="skill-tags">
        <span class="skill-tag">MySQL</span><span class="skill-tag">SQLite</span>
        <span class="skill-tag">MongoDB</span><span class="skill-tag">Git</span>
        <span class="skill-tag">Postman</span><span class="skill-tag">VS Code</span>
      </div>
    </div>
  </div>

  <h2>Projects</h2>
  <div class="project-item">
    <div class="project-name">CineExplorer — Movie Discovery App</div>
    <div class="project-stack">HTML · CSS · JavaScript · TMDB API</div>
    <div class="project-desc">Multi-feature movie discovery web app with hero spotlight, search, favorites, and pagination. Integrated with TMDB API with SVG fallback handling.</div>
  </div>
  <div class="project-item">
    <div class="project-name">Weather Dashboard</div>
    <div class="project-stack">HTML · CSS · JavaScript · OpenWeatherMap API</div>
    <div class="project-desc">Real-time weather app with 5-day forecast, animated icons, and location-based search.</div>
  </div>
  <div class="project-item">
    <div class="project-name">Task Manager REST API</div>
    <div class="project-stack">Python · Flask · JWT · SQLite · REST APIs</div>
    <div class="project-desc">Full-featured RESTful backend with JWT authentication, CRUD operations, task categories, and Postman-tested endpoints.</div>
  </div>
  <div class="project-item">
    <div class="project-name">Student Score Predictor</div>
    <div class="project-stack">Python · scikit-learn · Pandas · Matplotlib</div>
    <div class="project-desc">ML model using linear regression to predict student academic performance based on study habits and prior scores.</div>
  </div>
  <div class="project-item">
    <div class="project-name">Spam Email Classifier</div>
    <div class="project-stack">Python · NLP · Naive Bayes · TF-IDF · NLTK</div>
    <div class="project-desc">NLP-based spam detection achieving 96%+ accuracy using Multinomial Naive Bayes and TF-IDF vectorization.</div>
  </div>

  <h2>Internship</h2>
  <div class="section-block">
    <div class="role">Frontend Development Intern — ApexPlanet Software Pvt Ltd</div>
    <div class="meta">2025</div>
    <ul>
      <li>Developed frontend projects using HTML, CSS, and JavaScript</li>
      <li>Built portfolio, quiz app, and entertainment dashboard web applications</li>
      <li>Practiced version control with Git and GitHub for project management</li>
    </ul>
  </div>
</body>
</html>`;

  const blob = new Blob([resumeHTML], { type: 'text/html' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = 'Devang_Sharma_Resume.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const sections = document.querySelectorAll('section[id]');
const navAnchors = document.querySelectorAll('.nav-links a');
const activeObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      navAnchors.forEach(a => a.classList.remove('active'));
      const active = document.querySelector(`.nav-links a[href="#${entry.target.id}"]`);
      if (active) active.classList.add('active');
    }
  });
}, { threshold: 0.4 });
sections.forEach(s => activeObserver.observe(s));