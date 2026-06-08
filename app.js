/*
Interactive simulator modeling building quadros and circuits.
Enhancements:
- Additional emergency fault spawn
- More textual details following PDF slides
- Participants listing used in header
- Improved visual timings and UX cues
*/

const BUILDING = document.getElementById('building');
const spawnBtn = document.getElementById('spawnFault');
const spawnSpecBtn = document.getElementById('spawnSpecific');
const resetBtn = document.getElementById('reset');
const convTimeEl = document.getElementById('convTime');
const optTimeEl = document.getElementById('optTime');
const chart = document.getElementById('chart');

const PANELS = 12;
const CIRCUITS_PER_PANEL = 8;
let panels = [];
let currentFault = null;

function createBuilding() {
  BUILDING.innerHTML = '';
  panels = [];
  for (let i=0;i<PANELS;i++){
    const panel = document.createElement('div');
    panel.className = 'panel';
    panel.dataset.id = `P${i+1}`;
    // include summary numbers for each panel (e.g., load, monitors)
    panel.innerHTML = `<div class="p-title">Quadro ${i+1} <span class="p-sub">• Monitores: 1 • Circuits: ${CIRCUITS_PER_PANEL}</span></div><div class="circuits"></div>`;
    const circuitsEl = panel.querySelector('.circuits');
    for (let j=0;j<CIRCUITS_PER_PANEL;j++){
      const c = document.createElement('div');
      c.className = 'circuit ok';
      c.dataset.panel = i;
      c.dataset.circuit = j;
      c.innerHTML = `<span class="label">${i+1}.${j+1}</span>`;
      circuitsEl.appendChild(c);
    }
    panels.push(panel);
    BUILDING.appendChild(panel);
  }
}

function randomFault() {
  const p = Math.floor(Math.random()*PANELS);
  const c = Math.floor(Math.random()*CIRCUITS_PER_PANEL);
  return {panel:p, circuit:c};
}

function highlightFault(fault) {
  clearFaults(false);
  const panel = panels[fault.panel];
  if (!panel) return; // defensive: panel not found
  const circuits = panel.querySelectorAll('.circuit');
  const elem = circuits[fault.circuit];
  if (!elem) return; // defensive: circuit not found
  elem.classList.remove('ok');
  elem.classList.add('fault');
  try {
    elem.scrollIntoView({behavior:'smooth',block:'center',inline:'nearest'});
  } catch (e) { /* ignore scroll errors in some envs */ }
  // hint on panel
  panel.style.boxShadow = '0 8px 18px rgba(217,83,79,0.12)';
  setTimeout(()=>panel.style.boxShadow='', 1200);
}

function markLocated(fault) {
  // strong defensive checks to avoid null / undefined access
  if (!fault || typeof fault.panel === 'undefined' || typeof fault.circuit === 'undefined') return;
  const pIdx = Number(fault.panel);
  const cIdx = Number(fault.circuit);
  if (!Number.isFinite(pIdx) || !Number.isFinite(cIdx)) return;
  if (!Array.isArray(panels) || pIdx < 0 || pIdx >= panels.length) return;
  const panel = panels[pIdx];
  if (!panel) return;
  const circuits = panel.querySelectorAll('.circuit');
  const elem = circuits[cIdx];
  if (!elem) return;
  elem.classList.remove('fault');
  elem.classList.add('located');
  // small pulse to indicate successful localization (guarded)
  if (typeof elem.animate === 'function') {
    elem.animate([{transform:'scale(1)'},{transform:'scale(1.04)'},{transform:'scale(1)'}], {duration:450, easing:'ease-out'});
  }
}

function clearFaults(resetTimes=true) {
  panels.forEach(p=>{
    const cs = p.querySelectorAll('.circuit');
    cs.forEach(c=>{
      c.classList.remove('fault','located');
      c.classList.add('ok');
    });
    p.style.opacity='1';
    p.style.boxShadow='';
  });
  currentFault = null;
  if (resetTimes){
    convTimeEl.textContent = 'Tempo estimado: -- s';
    optTimeEl.textContent = 'Tempo estimado: -- s';
    drawChart(null);
  }
}

function simulateConventional(fault) {
  const t_user_notice = rand(5,20);
  const t_call = rand(10,40);
  const t_tech_arrival = rand(60,180);
  const panels_to_search = rand(1, Math.min(10,PANELS));
  const t_per_panel = rand(20,60);
  const search_time = panels_to_search * t_per_panel;
  const t_diagnose = rand(30,120);
  const total = t_user_notice + t_call + t_tech_arrival + search_time + t_diagnose;
  return {total, breakdown: {t_user_notice,t_call,t_tech_arrival,panels_to_search,t_per_panel,search_time,t_diagnose}};
}

function simulateOptimized(fault) {
  const t_detect = rand(1,5);
  const t_notify = rand(1,5);
  const t_tech_arrival = rand(40,120);
  const t_locate = rand(5,20);
  const t_diagnose = rand(15,60);
  const total = t_detect + t_notify + t_tech_arrival + t_locate + t_diagnose;
  return {total, breakdown:{t_detect,t_notify,t_tech_arrival,t_locate,t_diagnose}};
}

function rand(a,b){ return Math.floor(Math.random()*(b-a+1))+a; }

function runSimulation(emergency=false) {
  clearFaults();
  const fault = emergency ? {panel:0,circuit:0} : randomFault();
  currentFault = fault;
  highlightFault(fault);

  const conv = simulateConventional(fault);
  const opt = simulateOptimized(fault);

  convTimeEl.textContent = `Tempo estimado: ${conv.total} s`;
  optTimeEl.textContent = `Tempo estimado: ${opt.total} s`;

  const scale = 0.02;
  const optLocateDelay = Math.max(250, Math.floor((opt.breakdown.t_detect + opt.breakdown.t_notify + opt.breakdown.t_tech_arrival)*scale));
  setTimeout(()=>{ markLocated(fault); }, optLocateDelay);

  animateConventionalSearch(conv.breakdown, scale);
  drawChart({conv:conv.total, opt:opt.total});
}

function animateConventionalSearch(breakdown, scale) {
  const panelsToSearch = breakdown.panels_to_search;
  const tPer = Math.max(120, Math.floor(breakdown.t_per_panel * scale));
  let idx = 0;
  const interval = setInterval(()=>{
    panels.forEach((p,i)=> p.style.opacity = i===idx ? '1' : '0.55');
    idx++;
    if (idx>=panelsToSearch){
      clearInterval(interval);
      setTimeout(()=>panels.forEach(p=>p.style.opacity='1'), 350);
    }
  }, tPer);
}

function drawChart(data) {
  const ctx = chart.getContext('2d');
  ctx.clearRect(0,0,chart.width,chart.height);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0,0,chart.width,chart.height);
  ctx.strokeStyle = '#f1f1f1';
  for (let i=0;i<4;i++){
    ctx.beginPath();
    ctx.moveTo(0, chart.height*(i+1)/4);
    ctx.lineTo(chart.width, chart.height*(i+1)/4);
    ctx.stroke();
  }
  if (!data) return;
  const maxV = Math.max(data.conv, data.opt, 1);
  const pad = 26;
  const barW = (chart.width - pad*2)/3;
  const convH = Math.round((data.conv/maxV)*(chart.height - 30));
  const optH = Math.round((data.opt/maxV)*(chart.height - 30));

  ctx.fillStyle = '#222';
  ctx.font = '12px sans-serif';
  ctx.fillText('MTTR (s)', 8, 12);

  const x1 = pad;
  const y1 = chart.height - convH - 14;
  ctx.fillStyle = '#d9534f';
  ctx.fillRect(x1, y1, barW, convH);
  ctx.fillStyle = '#222';
  ctx.fillText('Convencional', x1, chart.height - 2);

  const x2 = pad + barW + 28;
  const y2 = chart.height - optH - 14;
  ctx.fillStyle = '#1f8b4c';
  ctx.fillRect(x2, y2, barW, optH);
  ctx.fillStyle = '#222';
  ctx.fillText('Otimizado', x2, chart.height - 2);

  ctx.fillStyle = '#fff';
  ctx.font = '11px sans-serif';
  ctx.fillText(`${data.conv}s`, x1 + 6, y1 + 14);
  ctx.fillText(`${data.opt}s`, x2 + 6, y2 + 14);
}

spawnBtn.addEventListener('click', ()=>{ runSimulation(false); });
spawnSpecBtn.addEventListener('click', ()=>{ runSimulation(true); });

resetBtn.addEventListener('click', ()=>{
  clearFaults();
});

BUILDING.addEventListener('click', (e)=>{
  const c = e.target.closest && e.target.closest('.circuit');
  if(!c) return;
  // parse and validate indices
  const p = Number(c.dataset.panel);
  const ci = Number(c.dataset.circuit);
  if (!Number.isFinite(p) || !Number.isFinite(ci)) return;
  if (!Array.isArray(panels) || p < 0 || p >= panels.length) return;
  // set and show
  currentFault = {panel:p, circuit:ci};
  highlightFault(currentFault);
  const conv = simulateConventional(currentFault);
  const opt = simulateOptimized(currentFault);
  convTimeEl.textContent = `Tempo estimado: ${conv.total} s`;
  optTimeEl.textContent = `Tempo estimado: ${opt.total} s`;
  // attempt to mark located (markLocated is now defensive)
  markLocated(currentFault);
  drawChart({conv:conv.total,opt:opt.total});
});

/* Modal / Right-column compact controls */
// Content templates for modals
const modalOverlay = document.getElementById('modalOverlay');
const modalContent = document.getElementById('modalContent');
const closeModalBtn = document.getElementById('closeModal');

function showModal(title, html) {
  modalContent.innerHTML = `<h3>${title}</h3>${html}`;
  modalOverlay.classList.add('show');
  modalOverlay.setAttribute('aria-hidden','false');
  document.body.style.overflow = 'hidden';
}
function closeModal() {
  modalOverlay.classList.remove('show');
  modalOverlay.setAttribute('aria-hidden','true');
  modalContent.innerHTML = '';
  document.body.style.overflow = '';
}

document.getElementById('openScenario').addEventListener('click', ()=>{
  showModal('Cenário Atual', `<div class="flow"><ul><li>Ambientes: Hospital / Shopping / Universidade</li><li>Fluxo atual:
  <ol><li>Falha em um circuito → Usuário percebe falta de energia</li><li>Aciona manutenção → Técnico procura o quadro</li><li>Busca manual do disjuntor correto → Diagnóstico</li></ol></li><li>Problemas: dependência do usuário, busca manual, MTTR elevado</li></ul></div>`);
});
document.getElementById('openMotivation').addEventListener('click', ()=>{
  showModal('Motivação', `<div class="flow"><ul><li>Soluções no mercado: alto custo, sistemas fechados, foco em consumo</li><li>Trabalho anterior: monitoramento por RF 2.4GHz e SMS</li><li>Limitações: alcance limitado, interferência, dependência da rede celular</li><li>Gancho: nova arquitetura para retrofit, baixo custo e alta cobertura</li></ul></div>`);
});
document.getElementById('openObjectives').addEventListener('click', ()=>{
  showModal('Objetivos', `<div class="flow"><ul><li>Objetivo Geral: reduzir MTTR e eliminar busca manual</li><li>Objetivos Específicos:
  <ol><li>Desenvolver monitor por quadro (STM32F103)</li><li>Implementar gateway com Ethernet e notificações</li><li>Proporcionar localização precisa do circuito</li></ol></li></ul></div>`);
});
document.getElementById('openArch').addEventListener('click', ()=>{
  showModal('Arquitetura (resumo)', `<div class="arch">Monitores locais por QDF (STM32F103 + sensor de corrente) → Rede de long range (gateway concentrador) → Gateway (STM32H750) → Serviço MQTT/REST → Desktop / Mobile (Dashboard & Push)
  <div class="arch-details">Características: notificação automática, fallback SMS, suporte a retrofit e painel de diagnóstico.</div></div>`);
});
document.getElementById('openMedia').addEventListener('click', ()=>{
  // fix broken perfboard image: use correct asset filename (index uses ... (5).jpeg)
  showModal('Fotos do Protótipo & Vídeo', `<div class="media-grid">
    <figure><img src="WhatsApp Image 2026-05-28 at 21.28.15 (1).jpeg" alt="Perfboard"><figcaption>Perfboard com transformadores e ICs (vista superior).</figcaption></figure>
    <figure><img src="WhatsApp Image 2026-05-28 at 21.28.15.jpeg" alt="Jumper"><figcaption>Placa mostrando trilhas e jumper laranja (montagem final).</figcaption></figure>
    <figure><img src="WhatsApp Image 2026-05-28 at 21.28.16 (1).jpeg" alt="Assembly"><figcaption>Componentes separados prontos para montagem.</figcaption></figure>
    <figure><img src="WhatsApp Image 2026-05-28 at 21.28.16 (2).jpeg" alt="Populated"><figcaption>Placa populada com sensores e conectores.</figcaption></figure>
    <figure><img src="WhatsApp Image 2026-05-28 at 21.28.16.jpeg" alt="Construção perfboard"><figcaption>Construção do circuito em perfboard (vista geral).</figcaption></figure>
  </div>
  <div class="video-wrap" style="margin-top:10px;"><video controls playsinline style="width:100%;border-radius:6px" src="WhatsApp Video 2026-05-31 at 15.50.16.mp4"></video>
  <div class="caption" style="margin-top:8px;font-size:13px;color:var(--muted)">Vídeo: Demonstração rápida de montagem e teste do protótipo.</div></div>`);
});
document.getElementById('openGuide').addEventListener('click', ()=>{
  showModal('Guia Rápido — Como funciona', `<ol><li>Gere uma falha: "Gerar Falha Aleatória" ou clique em um circuito.</li><li>Veja os tempos estimados para o fluxo convencional vs otimizado.</li><li>As tabelas abaixo mostram o breakdown por etapa (percepção, notificação, chegada, busca, diagnóstico).</li><li>No modo otimizado o sistema localiza automaticamente o circuito (marcado como "localizado").</li><li>Use "Resetar" para limpar e testar outras combinações.</li></ol>`);
});

modalOverlay.addEventListener('click', (ev)=>{
  if (ev.target === modalOverlay) closeModal();
});
closeModalBtn.addEventListener('click', closeModal);

// initialize
createBuilding();
drawChart(null);