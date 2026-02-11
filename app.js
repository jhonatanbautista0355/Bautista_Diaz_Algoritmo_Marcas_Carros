// =====================
// 1) Marcas de carros
// =====================

const marcas = [
  "Toyota",
  "BMW",
  "Mercedes-Benz",
  "Hyundai",
  "Tesla",
  "Chevrolet",
  "Ford",
  "Honda",
  "Kia",
  "Audi"
];

const segmentos = {
  "J": "Jóvenes - Primer carro",
  "F": "Familia",
  "E": "Empresarios / Lujo",
  "U": "Uso urbano diario",
  "A": "Aventura / Off-road"
};

const contextos = {
  "P": "¿Qué marca recomiendas por PRECIO?",
  "L": "¿Qué marca recomiendas por LUJO?",
  "C": "¿Qué marca recomiendas por CONFIABILIDAD?",
  "T": "¿Qué marca recomiendas por TECNOLOGÍA?",
  "R": "¿Qué marca recomiendas por REVENTA?"
};

const RATING_INICIAL = 1000;
const K = 32;
const STORAGE_KEY = "carmash_state_v1";

// =====================
// Estado
// =====================

function defaultState(){
  const buckets = {};
  for (const seg of Object.keys(segmentos)){
    for (const ctx of Object.keys(contextos)){
      const key = `${seg}__${ctx}`;
      buckets[key] = {};
      marcas.forEach(m => buckets[key][m] = RATING_INICIAL);
    }
  }
  return { buckets, votes: [] };
}

function loadState(){
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return defaultState();
  try { return JSON.parse(raw); }
  catch { return defaultState(); }
}

function saveState(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let state = loadState();

// =====================
// Elo
// =====================

function expectedScore(ra, rb){
  return 1 / (1 + Math.pow(10, (rb - ra) / 400));
}

function updateElo(bucket, a, b, winner){
  const ra = bucket[a], rb = bucket[b];
  const ea = expectedScore(ra, rb);

  const sa = (winner === "A") ? 1 : 0;
  const sb = (winner === "B") ? 1 : 0;

  bucket[a] = ra + K * (sa - ea);
  bucket[b] = rb + K * (sb - (1 - ea));
}

function randomPair(){
  const a = marcas[Math.floor(Math.random() * marcas.length)];
  let b = a;
  while (b === a){
    b = marcas[Math.floor(Math.random() * marcas.length)];
  }
  return [a, b];
}

function bucketKey(seg, ctx){ 
  return `${seg}__${ctx}`; 
}

function topN(bucket, n=10){
  const arr = Object.entries(bucket).map(([m, rating]) => ({m, rating}));
  arr.sort((x,y) => y.rating - x.rating);
  return arr.slice(0, n);
}

// =====================
// UI
// =====================

const segmentSelect = document.getElementById("segmentSelect");
const contextSelect = document.getElementById("contextSelect");
const questionEl = document.getElementById("question");
const labelA = document.getElementById("labelA");
const labelB = document.getElementById("labelB");
const btnA = document.getElementById("btnA");
const btnB = document.getElementById("btnB");
const btnNewPair = document.getElementById("btnNewPair");
const btnShowTop = document.getElementById("btnShowTop");
const topBox = document.getElementById("topBox");
const btnReset = document.getElementById("btnReset");
const btnExport = document.getElementById("btnExport");

let currentA = null;
let currentB = null;

function fillSelect(selectEl, obj){
  selectEl.innerHTML = "";
  for (const [k, v] of Object.entries(obj)){
    const opt = document.createElement("option");
    opt.value = k;
    opt.textContent = v;
    selectEl.appendChild(opt);
  }
}

fillSelect(segmentSelect, segmentos);
fillSelect(contextSelect, contextos);

function refreshQuestion(){
  questionEl.textContent = contextos[contextSelect.value];
}

function newDuel(){
  [currentA, currentB] = randomPair();
  labelA.textContent = currentA;
  labelB.textContent = currentB;
  refreshQuestion();
}

function renderTop(){
  const seg = segmentSelect.value;
  const ctx = contextSelect.value;
  const bucket = state.buckets[bucketKey(seg, ctx)];
  const rows = topN(bucket, 10);

  topBox.innerHTML = rows.map((r, idx) => `
    <div class="toprow">
      <div><b>${idx+1}.</b> ${r.m}</div>
      <div>${r.rating.toFixed(1)}</div>
    </div>
  `).join("");
}

function vote(winner){
  const seg = segmentSelect.value;
  const ctx = contextSelect.value;
  const key = bucketKey(seg, ctx);
  const bucket = state.buckets[key];

  updateElo(bucket, currentA, currentB, winner);

  const ganador = (winner === "A") ? currentA : currentB;
  const perdedor = (winner === "A") ? currentB : currentA;

  state.votes.push({
    ts: new Date().toISOString(),
    segmento: segmentos[seg],
    contexto: contextos[ctx],
    A: currentA,
    B: currentB,
    ganador,
    perdedor
  });

  saveState();
  renderTop();
  newDuel();
}

// =====================
// EXPORTAR CSV
// =====================

btnExport.addEventListener("click", () => {

  if (state.votes.length === 0){
    alert("No hay votos aún.");
    return;
  }

  const headers = ["ts","segmento","contexto","A","B","ganador","perdedor"];
  const lines = [headers.join(",")];

  for (const v of state.votes){
    const row = headers.map(h => `"${String(v[h] ?? "")}"`).join(",");
    lines.push(row);
  }

  const blob = new Blob([lines.join("\n")], {type: "text/csv"});
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "carmash_votos.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();

  URL.revokeObjectURL(url);
});

// =====================
// Eventos
// =====================

btnA.addEventListener("click", () => vote("A"));
btnB.addEventListener("click", () => vote("B"));
btnNewPair.addEventListener("click", newDuel);
btnShowTop.addEventListener("click", renderTop);

btnReset.addEventListener("click", () => {
  if (!confirm("Esto borrará todos los datos guardados. ¿Continuar?")) return;
  state = defaultState();
  saveState();
  renderTop();
  newDuel();
});

// Init
newDuel();
renderTop();
refreshQuestion();
