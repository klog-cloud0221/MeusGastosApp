// ===============================
// 🔥 Firebase Configuração
// ===============================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.4.0/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc,
  query,
  orderBy,
  setDoc,
} from "https://www.gstatic.com/firebasejs/10.4.0/firebase-firestore.js";
import {
  getAuth,
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.4.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyBDh-dcO0NJgBXr3eoy6XIQ5KkBmQ2_w_U",
  authDomain: "meusgastosapp-5fd56.firebaseapp.com",
  projectId: "meusgastosapp-5fd56",
  storageBucket: "meusgastosapp-5fd56.firebasestorage.app",
  messagingSenderId: "1054962983449",
  appId: "1:1054962983449:web:3a7883b533becbad99c088",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// ===============================
// ✅ CORREÇÃO DE DATA (evita UTC-3 virar dia anterior)
// ===============================
function parseDateLocal(ymd) {
  if (!ymd) return null;
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d); // LOCAL (não UTC)
}

// ===============================
// 🎨 Tema escuro
// ===============================
document.getElementById("btn-theme-toggle-nav").addEventListener("click", () => {
  document.body.classList.toggle("dark-theme");
  localStorage.setItem(
    "theme",
    document.body.classList.contains("dark-theme") ? "dark" : "light"
  );
});

document.addEventListener("DOMContentLoaded", () => {
  if (localStorage.getItem("theme") === "dark") {
    document.body.classList.add("dark-theme");
  }
  atualizarMesReferencia();
});

// ===============================
// 🔐 Autenticação
// ===============================
let userId = null;
let currentTransacaoId = null; // usado pelo botão "Quitar Compra"

onAuthStateChanged(auth, (user) => {
  if (!user) {
    window.location.href = "index.html";
  } else {
    userId = user.uid;
    carregarTransacoes();
  }
});

window.sair = async () => {
  await signOut(auth);
  window.location.href = "index.html";
};

// ===============================
// 🧾 Lógica de transações
// ===============================
let transacoes = [];
let filtroAtual = "todos";

async function carregarTransacoes() {
  const lista = document.getElementById("listaTransacoes");
  lista.innerHTML = "<p>Carregando...</p>";

  const q = query(
    collection(db, `usuarios/${userId}/avulsas`),
    orderBy("criadoEm", "desc")
  );
  const snap = await getDocs(q);
  transacoes = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

  atualizarInterface();
}

function atualizarInterface() {
  atualizarFiltroResponsaveis();
  calcularFaturaAtual();
  renderizarTransacoes();
}

// ===============================
// 🧮 Cálculo da fatura atual
// ===============================
function calcularFaturaAtual() {
  const hoje = new Date();
  const mesAtual = hoje.getMonth();
  const anoAtual = hoje.getFullYear();

  let total = 0;

  transacoes.forEach((t) => {
    const dataCompra = parseDateLocal(t.data); // ✅ corrigido
    if (!dataCompra) return;

    const mesesDecorridos =
      (anoAtual - dataCompra.getFullYear()) * 12 +
      (mesAtual - dataCompra.getMonth());

    if (mesesDecorridos >= 0 && mesesDecorridos < t.parcelas) {
      total += t.valorTotal / t.parcelas;
    }
  });

  document.getElementById("valorTotal").textContent =
    `R$ ${total.toFixed(2).replace(".", ",")}`;
}

// ===============================
// 👥 Filtro de responsáveis
// ===============================
function atualizarFiltroResponsaveis() {
  const filtro = document.getElementById("filtroResponsavel");
  const responsaveis = [...new Set(transacoes.map((t) => t.responsavel))].sort();

  const valorAtual = filtro.value;
  filtro.innerHTML = '<option value="todos">Todos</option>';

  responsaveis.forEach((r) => {
    filtro.innerHTML += `<option value="${r}">${r}</option>`;
  });

  filtro.value = responsaveis.includes(valorAtual) ? valorAtual : "todos";

  const datalist = document.getElementById("responsaveisLista");
  if (datalist) {
    datalist.innerHTML = responsaveis.map((r) => `<option value="${r}">`).join("");
  }
}

function filtrarTransacoes() {
  filtroAtual = document.getElementById("filtroResponsavel").value;
  renderizarTransacoes();
}
window.filtrarTransacoes = filtrarTransacoes;

// ===============================
// 🧾 Renderizar lista
// ===============================
function renderizarTransacoes() {
  const lista = document.getElementById("listaTransacoes");
  const transacoesFiltradas =
    filtroAtual === "todos"
      ? transacoes
      : transacoes.filter((t) => t.responsavel === filtroAtual);

  if (!transacoesFiltradas.length) {
    lista.innerHTML =
      "<p style='text-align:center;color:#999;'>Nenhuma transação encontrada</p>";
    return;
  }

  lista.innerHTML = transacoesFiltradas
    .map((t) => {
      const dt = parseDateLocal(t.data); // ✅ corrigido
      const data = dt
        ? dt.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })
        : "--/--";

      const parcelasTexto = t.parcelas > 1 ? ` • ${t.parcelas}x` : "";
      const valorParcela = t.valorTotal / t.parcelas;

      return `
      <div class="transacao" onclick="abrirDetalhes('${t.id}')">
        <div>
          <div class="transacao-titulo">
            ${t.descricao}
            <span class="responsavel-tag">${t.responsavel}</span>
          </div>
          <div class="transacao-detalhes">${data}${parcelasTexto}</div>
        </div>
        <div class="transacao-valor">R$ ${valorParcela
          .toFixed(2)
          .replace(".", ",")}</div>
      </div>`;
    })
    .join("");
}

// ===============================
// ➕ Criar nova transação
// ===============================
async function adicionarTransacao(e) {
  e.preventDefault();
  const descricao = document.getElementById("descricao").value.trim();
  const valor = parseFloat(document.getElementById("valor").value);
  const data = document.getElementById("data").value; // yyyy-mm-dd
  const responsavel = document.getElementById("responsavel").value.trim();
  const parcelas = parseInt(document.getElementById("parcelas").value);

  if (!descricao || !valor || !data || !responsavel) {
    alert("Preencha todos os campos!");
    return;
  }

  await addDoc(collection(db, `usuarios/${userId}/avulsas`), {
    descricao,
    valorTotal: valor,
    parcelas,
    data,
    responsavel,
    parcelasPagas: [],
    criadoEm: new Date(),
  });

  fecharModal();
  carregarTransacoes();
}
window.adicionarTransacao = adicionarTransacao;

// ===============================
// 🔍 Modal de detalhes
// ===============================
async function abrirDetalhes(id) {
  const docu = transacoes.find((t) => t.id === id);
  if (!docu) return;

  currentTransacaoId = id; // usado pelo botão Quitar

  const valorParcela = docu.valorTotal / docu.parcelas;
  const dataCompra = parseDateLocal(docu.data); // ✅ corrigido

  document.getElementById("detalheTitulo").textContent = docu.descricao;

  document.getElementById("infoCompra").innerHTML = `
    <div class="info-compra-item">
      <span class="info-label">Responsável</span>
      <span class="info-valor">${docu.responsavel}</span>
    </div>
    <div class="info-compra-item">
      <span class="info-label">Data da compra</span>
      <span class="info-valor">${dataCompra ? dataCompra.toLocaleDateString("pt-BR") : "--/--/----"}</span>
    </div>
    <div class="info-compra-item">
      <span class="info-label">Valor total</span>
      <span class="info-valor">R$ ${docu.valorTotal
        .toFixed(2)
        .replace(".", ",")}</span>
    </div>
    <div class="info-compra-item">
      <span class="info-label">Parcelamento</span>
      <span class="info-valor">${docu.parcelas}x de R$ ${valorParcela
        .toFixed(2)
        .replace(".", ",")}</span>
    </div>
  `;

  gerarParcelas(docu);
  document.getElementById("modalDetalhes").classList.add("active");
}
window.abrirDetalhes = abrirDetalhes;

// ===============================
// 📅 Gerar parcelas + marcar paga
// ===============================
function gerarParcelas(t) {
  const listaParcelas = document.getElementById("listaParcelas");
  listaParcelas.innerHTML = "";

  const dataCompra = parseDateLocal(t.data); // ✅ corrigido
  const valorParcela = t.valorTotal / t.parcelas;

  for (let i = 1; i <= t.parcelas; i++) {
    const vencimento = new Date(dataCompra);
    vencimento.setMonth(vencimento.getMonth() + i);

    const dataFormatada = vencimento.toLocaleDateString("pt-BR", {
      month: "short",
      year: "numeric",
    });

    const paga = (t.parcelasPagas || []).includes(i);

    listaParcelas.innerHTML += `
      <div class="parcela-item ${paga ? "paga" : ""}">
        <div class="parcela-info">
          <div class="parcela-numero">
            Parcela ${i}/${t.parcelas}
            ${
              paga
                ? "<span class='parcela-status status-paga'>✓ Paga</span>"
                : ""
            }
          </div>
          <div class="parcela-data">Mês: ${dataFormatada}</div>
        </div>
        <div class="parcela-valor">R$ ${valorParcela
          .toFixed(2)
          .replace(".", ",")}</div>
        <button
          class="btn btn-secondary"
          onclick="marcarParcelaPaga('${t.id}', ${i})"
        >
          ${paga ? "Desmarcar" : "Marcar paga"}
        </button>
      </div>
    `;
  }
}

async function marcarParcelaPaga(transacaoId, numeroParcela) {
  const t = transacoes.find((tr) => tr.id === transacaoId);
  if (!t) return;

  const pagas = t.parcelasPagas || [];
  const jaPaga = pagas.includes(numeroParcela);

  const novasPagas = jaPaga
    ? pagas.filter((p) => p !== numeroParcela)
    : [...pagas, numeroParcela];

  await setDoc(
    doc(db, `usuarios/${userId}/avulsas/${transacaoId}`),
    { parcelasPagas: novasPagas },
    { merge: true }
  );

  // Atualiza cache local e re-renderiza
  t.parcelasPagas = novasPagas;
  gerarParcelas(t);
}
window.marcarParcelaPaga = marcarParcelaPaga;

// ===============================
// 🗃️ Quitar transação
// ===============================
async function quitarTransacao() {
  if (!currentTransacaoId) return;
  if (!confirm("Deseja realmente quitar e arquivar esta transação?")) return;

  const t = transacoes.find((tr) => tr.id === currentTransacaoId);
  if (!t) return;

  const todasPagas = Array.from({ length: t.parcelas }, (_, i) => i + 1);

  const payloadQuitada = {
    ...t,
    parcelasPagas: todasPagas,
    quitadoEm: new Date(),
  };

  await setDoc(
    doc(db, `usuarios/${userId}/avulsasQuitadas/${currentTransacaoId}`),
    payloadQuitada
  );

  await deleteDoc(doc(db, `usuarios/${userId}/avulsas/${currentTransacaoId}`));

  alert("Transação quitada e arquivada com sucesso!");
  document.getElementById("modalDetalhes").classList.remove("active");
  currentTransacaoId = null;
  carregarTransacoes();
}
window.quitarTransacao = quitarTransacao;

// ===============================
// ⚙️ Modais
// ===============================
function abrirModal() {
  document.getElementById("modal").classList.add("active");
  document.getElementById("data").valueAsDate = new Date();
}
function fecharModal() {
  document.getElementById("modal").classList.remove("active");
  document.getElementById("formTransacao").reset();
}
function fecharModalDetalhes() {
  document.getElementById("modalDetalhes").classList.remove("active");
}

window.abrirModal = abrirModal;
window.fecharModal = fecharModal;
window.fecharModalDetalhes = fecharModalDetalhes;

// ===============================
// 📅 Mês de referência
// ===============================
function atualizarMesReferencia() {
  const hoje = new Date();
  const ref = hoje.toLocaleDateString("pt-BR", {
    month: "short",
    year: "numeric",
  });
  document.getElementById("dataVencimento").textContent = ref;
}
