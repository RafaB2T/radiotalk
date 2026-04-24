// ============================================================
//  ProspectZap — script.js
//  Toda a lógica de leads, mensagens e UI
// ============================================================

// -------- Estado Global --------
let leads = [];
let currentFilter = 'todos';
let currentLeadId = null;     // lead sendo visualizado no modal de mensagem
let currentMessage = '';      // mensagem gerada atualmente

const STATUS_LABELS = {
  nao_contatado: 'Não Contatado',
  enviado:       'Enviado',
  respondeu:     'Respondeu',
  quente:        '🔥 Quente',
  fechado:       '✅ Fechado',
};

const STATUS_ORDER = ['nao_contatado','enviado','respondeu','quente','fechado'];

// -------- LocalStorage --------
function saveToStorage() {
  localStorage.setItem('prospeczap_leads', JSON.stringify(leads));
}

function loadFromStorage() {
  const raw = localStorage.getItem('prospeczap_leads');
  leads = raw ? JSON.parse(raw) : [];
}

// -------- UUID simples --------
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// -------- Inicialização --------
window.addEventListener('DOMContentLoaded', () => {
  loadFromStorage();
  renderTable();
  updateStats();
});

// -------- CRUD --------
function openModal() {
  document.getElementById('inp-empresa').value   = '';
  document.getElementById('inp-telefone').value  = '';
  document.getElementById('inp-nicho').value     = '';
  document.getElementById('modal-overlay').classList.add('open');
  setTimeout(() => document.getElementById('inp-empresa').focus(), 100);
}

function closeModal(event) {
  if (event && event.target !== document.getElementById('modal-overlay')) return;
  document.getElementById('modal-overlay').classList.remove('open');
}

function saveLead() {
  const empresa  = document.getElementById('inp-empresa').value.trim();
  const telefone = document.getElementById('inp-telefone').value.trim();
  const nicho    = document.getElementById('inp-nicho').value;

  if (!empresa || !telefone || !nicho) {
    toast('⚠️ Preencha todos os campos.');
    return;
  }

  const lead = {
    id: uid(),
    empresa,
    telefone,
    nicho,
    status: 'nao_contatado',
    criadoEm: new Date().toISOString(),
  };

  leads.unshift(lead);
  saveToStorage();
  renderTable();
  updateStats();
  document.getElementById('modal-overlay').classList.remove('open');
  toast('✅ Lead adicionado!');
}

function deleteLead(id) {
  if (!confirm('Remover este lead?')) return;
  leads = leads.filter(l => l.id !== id);
  saveToStorage();
  renderTable();
  updateStats();
  toast('🗑️ Lead removido.');
}

// -------- STATUS --------
function cycleStatus(id) {
  const lead = leads.find(l => l.id === id);
  if (!lead) return;
  const idx = STATUS_ORDER.indexOf(lead.status);
  lead.status = STATUS_ORDER[(idx + 1) % STATUS_ORDER.length];
  saveToStorage();
  renderTable();
  updateStats();
}

// -------- FILTRO --------
function setFilter(filter, btn) {
  currentFilter = filter;

  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');

  const titles = {
    todos:          'Todos os Leads',
    nao_contatado:  'Não Contatados',
    enviado:        'Enviados',
    respondeu:      'Responderam',
    quente:         '🔥 Leads Quentes',
    fechado:        '✅ Fechados',
  };
  document.getElementById('page-title').textContent = titles[filter] || 'Leads';

  renderTable();
}

function filteredLeads() {
  if (currentFilter === 'todos') return leads;
  return leads.filter(l => l.status === currentFilter);
}

// -------- RENDER TABLE --------
function renderTable() {
  const tbody = document.getElementById('leads-tbody');
  const empty = document.getElementById('empty-state');
  const list  = filteredLeads();

  document.getElementById('lead-count').textContent =
    `${list.length} lead${list.length !== 1 ? 's' : ''}`;

  if (list.length === 0) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    return;
  }

  empty.style.display = 'none';

  tbody.innerHTML = list.map(lead => `
    <tr data-id="${lead.id}">
      <td class="td-empresa">${escHtml(lead.empresa)}</td>
      <td class="td-telefone">${escHtml(lead.telefone)}</td>
      <td class="td-nicho">
        <span class="nicho-pill">${escHtml(lead.nicho)}</span>
      </td>
      <td>
        <button
          class="status-btn status-${lead.status}"
          onclick="cycleStatus('${lead.id}')"
          title="Clique para avançar o status"
        >${STATUS_LABELS[lead.status]}</button>
      </td>
      <td>
        <button class="action-btn" onclick="openMsgModal('${lead.id}')">💬 Mensagem</button>
      </td>
      <td class="td-actions">
        <button class="action-btn del" onclick="deleteLead('${lead.id}')">🗑</button>
      </td>
    </tr>
  `).join('');
}

// -------- STATS --------
function updateStats() {
  document.getElementById('stat-total').textContent =
    leads.length;
  document.getElementById('stat-quentes').textContent =
    leads.filter(l => l.status === 'quente').length;
  document.getElementById('stat-fechados').textContent =
    leads.filter(l => l.status === 'fechado').length;
}

// -------- MODAL MENSAGEM --------
function openMsgModal(id) {
  currentLeadId = id;
  currentMessage = '';
  document.getElementById('msg-overlay').classList.add('open');
  generateMessage();
}

function closeMsgModal(event) {
  if (event && event.target !== document.getElementById('msg-overlay')) return;
  document.getElementById('msg-overlay').classList.remove('open');
}

function openMsgModalDirect() {
  document.getElementById('msg-overlay').classList.add('open');
}

// -------- GERADOR DE MENSAGEM --------

// Templates por nicho — variações para parecer humano
const TEMPLATES = {
  Barbearia: [
    `Oi, tudo bem? Vi a {empresa} aqui e queria bater um papo rápido.\n\nTô ajudando barbearias a lotarem a agenda sem depender de indicação. Você teria 5 minutinhos pra eu te contar como tá funcionando?\n\nAbraço 🤝`,
    `E aí! Sou o [Seu Nome] e trabalho com marketing pra barbearias.\n\nVi a {empresa} e achei que fazia sentido te chamar. A gente tá ajudando barbearias a atrair mais clientes pelo Instagram e WhatsApp, sem precisar de agência cara.\n\nConsegue me dar um retorno? 👊`,
    `Oi! Tudo certo?\n\nPassei pela página da {empresa} e gostei do trabalho de vocês. Tenho uma estratégia que tá funcionando muito bem pra barbearias aqui na região.\n\nPosso te mandar um resumo rápido? Não toma mais que 2 minutinhos 😄`,
  ],
  Restaurante: [
    `Oi! Vi o restaurante {empresa} por aqui e queria te falar de algo rápido.\n\nEstou ajudando restaurantes a encher as mesas nas datas que ficam mais vazias, usando WhatsApp e redes sociais. Já deu resultado em vários lugares.\n\nVocê toparia ouvir como funciona? 🍽️`,
    `E aí, tudo bem? Me chamo [Seu Nome].\n\nVi a {empresa} e achei que podia te ajudar. A gente trabalha com restaurantes pra aumentar o movimento sem gastar rios de dinheiro em propaganda.\n\nTem 5 minutos pra gente bater um papo? 😊`,
    `Oi! Espero não incomodar.\n\nSou especialista em marketing pra restaurantes e fiquei curioso com o {empresa}. Tenho algumas ideias que poderiam te trazer mais clientes nos horários de baixo movimento.\n\nPosso te mandar mais detalhes? 🙏`,
  ],
  'Clínica': [
    `Olá! Tudo bem?\n\nVi a clínica {empresa} e gostaria de apresentar algo rapidinho.\n\nTrabalhamos com estratégias de captação de pacientes pelo digital — WhatsApp, Google e Instagram — com foco em retorno real, não só em seguidores.\n\nTeria um momento pra conversarmos? 😊`,
    `Oi! Sou [Seu Nome] e ajudo clínicas a atrair pacientes qualificados pelo digital.\n\nPassei pela {empresa} e achei que fazia sentido entrar em contato. A estratégia que a gente usa tá dando muito resultado nas clínicas com quem trabalhamos.\n\nPodemos bater um papo de 10 minutos? 🙏`,
    `Boa tarde! Espero não interromper nada importante.\n\nSou especialista em marketing para saúde e vi a {empresa} recentemente. Tenho alguns insights sobre captação de pacientes que poderiam ser bem úteis pra vocês.\n\nPosso te enviar um material rápido? 📱`,
  ],
  Academia: [
    `Oi! Tudo bem?\n\nVi a {empresa} aqui e fiquei com vontade de entrar em contato. A gente ajuda academias e estúdios a aumentar as matrículas usando estratégias de WhatsApp e Instagram que estão funcionando muito bem.\n\nVocê toparia ouvir mais? 💪`,
    `E aí! Me chamo [Seu Nome] e trabalho com marketing pra academias.\n\nPassei pela {empresa} e achei que podíamos ter uma conversa produtiva. Tô ajudando academias a reduzir cancelamentos e atrair novos alunos de forma consistente.\n\nTem 5 minutinhos? 🏋️`,
    `Oi! Espero que esteja tudo bem por aí.\n\nVi a {empresa} e me interessei em entrar em contato. Tenho uma estratégia específica pra academias que está trazendo ótimos resultados em retenção e novas matrículas.\n\nPosso te explicar rapidinho como funciona? 😊`,
  ],
  Imobiliária: [
    `Olá! Tudo bem?\n\nVi a {empresa} e acredito que posso te ajudar a gerar mais leads qualificados pelo digital — pessoas que realmente querem comprar ou alugar.\n\nTrabalho com imobiliárias e os resultados têm sido bem positivos. Teria um tempo pra conversar? 🏠`,
    `Oi! Me chamo [Seu Nome] e trabalho com marketing pra imobiliárias.\n\nPassei pela {empresa} e vi oportunidade de agregar valor. A gente tem ajudado corretores e imobiliárias a fechar mais negócios usando anúncios e automação de WhatsApp.\n\nConsegue me responder? 🙏`,
    `Oi! Espero não incomodar.\n\nTrabalho com geração de leads pra imobiliárias e gostaria de apresentar o que estamos fazendo pela {empresa}. Tem dado muito resultado pra quem a gente atende.\n\nPosso te passar mais detalhes? 📲`,
  ],
  'E-commerce': [
    `Oi! Tudo bem?\n\nVi a loja {empresa} e queria bater um papo rápido. A gente trabalha com e-commerces pra aumentar as vendas pelo WhatsApp e redes sociais, sem precisar de uma super estrutura.\n\nVocê teria 5 minutos? 🛒`,
    `E aí! Me chamo [Seu Nome] e sou especialista em performance pra e-commerce.\n\nPassei pela {empresa} e achei que podia te ajudar a vender mais. Já trabalhei com algumas lojas parecidas com a de vocês e os resultados foram bem bons.\n\nPosso te falar mais? 😊`,
    `Olá! Espero que esteja bem.\n\nVi a {empresa} e fiquei curioso pra entender melhor o negócio. A gente ajuda e-commerces a recuperar carrinhos abandonados e aumentar o ticket médio usando automação de WhatsApp.\n\nTem interesse em ouvir? 📦`,
  ],
  Advocacia: [
    `Olá! Tudo bem?\n\nVi o escritório {empresa} e gostaria de compartilhar algo rapidinho. Ajudamos escritórios de advocacia a atrair clientes qualificados pelo Google e Instagram — pessoas que realmente precisam dos serviços.\n\nTeria um momento pra conversarmos? ⚖️`,
    `Oi! Me chamo [Seu Nome] e trabalho com marketing jurídico.\n\nPassei pelo {empresa} e acredito que posso contribuir. A gente tem ajudado advogados a construir autoridade digital e captar clientes de forma ética e consistente.\n\nPodemos marcar uma conversa rápida? 📱`,
    `Boa tarde! Espero não interromper.\n\nSou especialista em captação para escritórios de direito e vi o {empresa} recentemente. Tenho uma proposta que pode ser interessante pra vocês.\n\nPosso te enviar mais detalhes? 🙏`,
  ],
  Consultoria: [
    `Oi! Tudo bem?\n\nVi a {empresa} e queria entrar em contato. Trabalho ajudando consultorias a se posicionarem melhor no digital e a atrair clientes de maior ticket.\n\nVocê toparia uma conversa rápida? 💼`,
    `E aí! Me chamo [Seu Nome] e trabalho com marketing B2B.\n\nPassei pela {empresa} e achei que fazia sentido te chamar. A gente tem ajudado consultorias a gerar leads mais qualificados usando LinkedIn e automação.\n\nTem 10 minutos? 😊`,
    `Olá! Espero estar te encontrando num bom momento.\n\nVi a {empresa} e fiquei curioso sobre como vocês estão captando novos clientes. Tenho algumas ideias que podem fazer diferença.\n\nPosso te contar mais? 🙏`,
  ],
  Estética: [
    `Oi! Tudo bem?\n\nPassei pelo estúdio {empresa} e queria te chamar pra uma conversa rápida. A gente ajuda estúdios de estética a lotar a agenda e fidelizar clientes pelo WhatsApp e Instagram.\n\nVocê toparia ouvir? 💅`,
    `E aí! Me chamo [Seu Nome] e trabalho com marketing para estética.\n\nVi a {empresa} e achei que tinha fit pra a gente conversar. Tenho estratégias que estão funcionando muito bem pra estúdios como o de vocês.\n\nTem 5 minutinhos? 😊`,
    `Oi! Espero não incomodar.\n\nVi a {empresa} aqui e gostei do trabalho. Trabalho ajudando negócios de beleza a atrair mais clientes sem depender só de indicação.\n\nPosso te falar mais? 🌸`,
  ],
  'Pet Shop': [
    `Oi! Tudo bem?\n\nVi o {empresa} aqui e queria entrar em contato. A gente ajuda pet shops a fidelizar clientes e atrair novos usando WhatsApp e Instagram de forma bem simples.\n\nVocê teria 5 minutinhos? 🐾`,
    `E aí! Me chamo [Seu Nome] e trabalho com marketing pra pet shops.\n\nPassei pelo {empresa} e achei que fazia sentido te chamar. Temos ajudado petshops a aumentar o retorno dos tutores e vender mais serviços.\n\nConsegue me responder? 😊`,
    `Oi! Espero não incomodar.\n\nVi o {empresa} e achei o trabalho de vocês bacana. Tenho uma estratégia específica pra pet shops que está dando muito resultado.\n\nPosso te explicar rapidinho? 🐶`,
  ],
  Educação: [
    `Oi! Tudo bem?\n\nVi a {empresa} e queria bater um papo rápido. A gente ajuda escolas e cursos a atrair mais alunos pelo digital sem precisar de grandes investimentos em mídia.\n\nVocê toparia ouvir? 📚`,
    `E aí! Me chamo [Seu Nome] e trabalho com marketing educacional.\n\nPassei pela {empresa} e achei que podia agregar. Temos ajudado cursos e escolas a aumentar as matrículas usando WhatsApp e anúncios segmentados.\n\nTem 5 minutos? 😊`,
    `Oi! Espero estar te encontrando bem.\n\nVi a {empresa} e fiquei curioso. Tenho trabalhado com várias instituições de ensino pra melhorar a captação de alunos online.\n\nPosso te contar como funciona? 🎓`,
  ],
  Tecnologia: [
    `Oi! Tudo bem?\n\nVi a {empresa} aqui e queria bater um papo rápido sobre crescimento. A gente especialista em marketing B2B e SaaS, ajudando empresas de tech a gerar leads qualificados e reduzir o CAC.\n\nVocê toparia uma conversa rápida? 🚀`,
    `E aí! Me chamo [Seu Nome] e trabalho com growth pra startups e SaaS.\n\nPassei pela {empresa} e achei que fazia sentido entrar em contato. Temos ajudado empresas de tecnologia a escalar a aquisição de clientes de forma mais previsível.\n\nTem 15 minutos essa semana? 💡`,
    `Oi! Espero não interromper nada importante.\n\nVi a {empresa} e me interessei em conhecer mais. Trabalho com estratégias de marketing para empresas de tecnologia — desde startups até empresas mais consolidadas.\n\nPosso te mandar um resumo do que fazemos? 🙏`,
  ],
  Outro: [
    `Oi! Tudo bem?\n\nVi a {empresa} por aqui e queria me apresentar rapidinho. Trabalho com marketing digital e tenho ajudado negócios como o de vocês a atrair mais clientes pelo WhatsApp e redes sociais.\n\nVocê toparia ouvir mais? 😊`,
    `E aí! Me chamo [Seu Nome] e sou especialista em marketing digital.\n\nPassei pela {empresa} e achei que fazia sentido entrar em contato. Tenho algumas ideias que podem te ajudar a crescer sem gastar muito.\n\nConsegue me dar um retorno? 🙏`,
    `Oi! Espero não incomodar.\n\nVi a {empresa} aqui e fiquei curioso. Trabalho ajudando negócios locais e online a conseguir mais clientes usando estratégias simples de digital.\n\nPosso te contar como funciona? 📲`,
  ],
};

function getTemplates(nicho) {
  return TEMPLATES[nicho] || TEMPLATES['Outro'];
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function buildMessage(lead) {
  const templates = getTemplates(lead.nicho);
  const template  = pickRandom(templates);
  return template.replace(/\{empresa\}/g, lead.empresa);
}

function generateMessage() {
  const lead = leads.find(l => l.id === currentLeadId);
  if (!lead) return;

  const bubble = document.getElementById('msg-bubble');

  // Mostra animação de typing
  bubble.innerHTML = `<div class="typing-dots"><span></span><span></span><span></span></div>`;

  setTimeout(() => {
    currentMessage = buildMessage(lead);
    bubble.textContent = currentMessage;

    // Atualiza link do WhatsApp
    const phone   = lead.telefone.replace(/\D/g, '');
    const fullNum = phone.startsWith('55') ? phone : '55' + phone;
    const encoded = encodeURIComponent(currentMessage);
    document.getElementById('btn-whatsapp').href =
      `https://wa.me/${fullNum}?text=${encoded}`;

    // Reset botão de copiar
    const btnCopy = document.getElementById('btn-copy');
    btnCopy.textContent = '📋 Copiar';
    btnCopy.classList.remove('copied');

    document.getElementById('msg-meta').textContent =
      `Para: ${lead.empresa} · ${lead.nicho}`;
  }, 700);
}

function copyMessage() {
  if (!currentMessage) return;
  navigator.clipboard.writeText(currentMessage).then(() => {
    const btn = document.getElementById('btn-copy');
    btn.textContent = '✅ Copiado!';
    btn.classList.add('copied');
    toast('📋 Mensagem copiada!');
    setTimeout(() => {
      btn.textContent = '📋 Copiar';
      btn.classList.remove('copied');
    }, 2500);
  });
}

// -------- TOAST --------
function toast(msg, duration = 2800) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);

  setTimeout(() => {
    el.style.transition = 'opacity 0.4s';
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 400);
  }, duration);
}

// -------- UTIL --------
function escHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Fecha modal com ESC
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.getElementById('modal-overlay').classList.remove('open');
    document.getElementById('msg-overlay').classList.remove('open');
  }
});
