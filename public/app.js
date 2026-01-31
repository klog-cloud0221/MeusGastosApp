// ===============================
// Firebase imports
// ===============================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.4.0/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  query,
  where,
  doc,
  updateDoc,
  deleteDoc,
  setDoc
} from "https://www.gstatic.com/firebasejs/10.4.0/firebase-firestore.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.4.0/firebase-auth.js";

// ===============================
// Firebase config
// ===============================
const firebaseConfig = {
  apiKey: "AIzaSyBDh-dcO0NJgBXr3eoy6XIQ5KkBmQ2_w_U",
  authDomain: "meusgastosapp-5fd56.firebaseapp.com",
  projectId: "meusgastosapp-5fd56",
  storageBucket: "meusgastosapp-5fd56.firebasestorage.app",
  messagingSenderId: "1054962983449",
  appId: "1:1054962983449:web:3a7883b533becbad99c088"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// ===============================
// Ano-base
// ===============================
const ANO_BASE_PADRAO = 2025;
let anoSelecionado = Number(localStorage.getItem("anoSelecionado")) || ANO_BASE_PADRAO;

// ===============================
// Meses
// ===============================
const meses = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

// ===============================
// Elementos DOM (index.html)
// ===============================
const authUi = document.getElementById("auth-ui");
const appContainer = document.getElementById("app-container");

const authForm = document.getElementById("auth-form");
const authEmail = document.getElementById("auth-email");
const authPassword = document.getElementById("auth-password");

const btnLogout = document.getElementById("btn-logout");
const userInfo = document.getElementById("user-info");

const formDespesa = document.getElementById("form-despesa");
const listaDespesas = document.getElementById("lista-despesas");
const isRecorrenteCheckbox = document.getElementById("isRecorrente");
const mesUnicoSelect = document.getElementById("mes-unico");
const listaSomaMes = document.getElementById("lista-soma-mes");

const btnSettings = document.getElementById("btn-settings");
const settingsModal = document.getElementById("settings-modal");
const btnCloseModal = document.getElementById("btn-close-modal");
const btnResetData = document.getElementById("btn-reset-data");
const listArquivadas = document.getElementById("arquivadas-list");

const btnThemeToggleNav = document.getElementById("btn-theme-toggle-nav");

const anoSelect = document.getElementById("ano-select");
const btnNewYear = document.getElementById("btn-new-year");

// ✅ Modal Adicionar Despesa (na navbar)
const btnOpenAddDespesa = document.getElementById("btn-open-add-despesa");
const addDespesaModal = document.getElementById("add-despesa-modal");
const btnCloseAddDespesa = document.getElementById("btn-close-add-despesa");

// ✅ Modal Ações da Célula
const cellModal = document.getElementById("cell-actions-modal");
const cellModalTitle = document.getElementById("cell-modal-title");
const cellModalInfo = document.getElementById("cell-modal-info");
const cellNovoValor = document.getElementById("cell-novo-valor");
const btnCellSalvar = document.getElementById("btn-cell-salvar");
const btnCellZerar = document.getElementById("btn-cell-zerar");
const btnCellTogglePago = document.getElementById("btn-cell-toggle-pago");
const btnCellArquivar = document.getElementById("btn-cell-arquivar");
const btnCellExcluir = document.getElementById("btn-cell-excluir"); // ✅ NOVO
const btnCellFechar = document.getElementById("btn-cell-fechar");

// Contexto do modal de célula
let cellCtx = null;

// ===============================
// Helpers
// ===============================
function parseBRL(raw) {
  if (raw === null || raw === undefined) return 0;
  const s = String(raw).trim();
  if (!s) return 0;
  return Number(s.replace(/[R$\s]/g, "").replace(/\./g, "").replace(",", ".")) || 0;
}

function criarValoresZerados() {
  const valores = {};
  meses.forEach(m => valores[m.toLowerCase()] = 0);
  return valores;
}

function criarStatusZerado() {
  const status = {};
  meses.forEach(m => status[m.toLowerCase()] = false);
  return status;
}

function getIndiceMesAtual() {
  return new Date().getMonth();
}

/**
 * ✅ CORRIGIDO:
 * - Não remove highlight de TODOS os th/td (isso apagava o destaque do mês atual nos valores)
 * - Agora limpa somente a marcação atual e aplica no cabeçalho + coluna inteira (td.mes-celula)
 */
function destacarMesAtual() {
  const indice = getIndiceMesAtual();

  // remove só o highlight, sem mexer em outras classes como "pago"
  document.querySelectorAll(".current-month-highlight").forEach(el => {
    el.classList.remove("current-month-highlight");
  });

  // Cabeçalho do mês atual (offset +2 por Venc. e Despesa)
  const ths = document.querySelectorAll("thead th");
  if (ths[indice + 2]) {
    ths[indice + 2].classList.add("current-month-highlight");
  }

  // Coluna inteira do mês atual (todas as células mês)
  document.querySelectorAll("td.mes-celula").forEach(td => {
    if (Number(td.dataset.mesIndex) === indice) {
      td.classList.add("current-month-highlight");
    }
  });

  // Rodapé (total mensal) do mês atual: ele já recebe o highlight em exibirDespesas(),
  // mas se ele tiver sido limpo acima, reaplicamos aqui com base na ordem gerada.
  // No tfoot, os meses vêm logo após o primeiro td (Total Mensal colSpan=2), então:
  const tfootRow = document.querySelector("#lista-soma-mes tr");
  if (tfootRow) {
    const tds = tfootRow.querySelectorAll("td");
    // tds[0] é o label "Total Mensal" (colSpan=2)
    const tdMesAtual = tds[indice + 1];
    if (tdMesAtual) tdMesAtual.classList.add("current-month-highlight");
  }
}

// ===============================
// Tema
// ===============================
btnThemeToggleNav?.addEventListener("click", () => {
  document.body.classList.toggle("dark-theme");
  const isDark = document.body.classList.contains("dark-theme");
  localStorage.setItem("theme", isDark ? "dark" : "light");
});

document.addEventListener("DOMContentLoaded", () => {
  const savedTheme = localStorage.getItem("theme");
  if (savedTheme === "dark") document.body.classList.add("dark-theme");
  destacarMesAtual();
});

// ===============================
// Migração: docs antigos sem "ano" => 2025
// ===============================
async function migrarAnoAusenteParaBase(userId) {
  try {
    const snap = await getDocs(collection(db, `usuarios/${userId}/despesas`));
    const semAno = snap.docs.filter(d => d.data().ano === undefined || d.data().ano === null);
    if (!semAno.length) return;

    await Promise.all(
      semAno.map(d => updateDoc(doc(db, `usuarios/${userId}/despesas/${d.id}`), { ano: ANO_BASE_PADRAO }))
    );
  } catch (e) {
    console.error("Erro na migração de ano:", e);
  }
}

// ===============================
// Anos reais do Firestore (sem anos fantasmas)
// ===============================
async function carregarAnosDisponiveis(userId) {
  if (!anoSelect) return;

  const snap = await getDocs(collection(db, `usuarios/${userId}/despesas`));
  const anosSet = new Set();

  snap.forEach((d) => {
    const data = d.data();
    const ano = (data.ano === undefined || data.ano === null) ? ANO_BASE_PADRAO : Number(data.ano);
    if (!Number.isNaN(ano)) anosSet.add(ano);
  });

  let anos = Array.from(anosSet).sort((a, b) => a - b);
  if (!anos.length) anos = [ANO_BASE_PADRAO];

  if (!anos.includes(anoSelecionado)) {
    anoSelecionado = anos.includes(ANO_BASE_PADRAO) ? ANO_BASE_PADRAO : anos[anos.length - 1];
    localStorage.setItem("anoSelecionado", String(anoSelecionado));
  }

  anoSelect.innerHTML = "";
  anos.forEach((a) => {
    const opt = document.createElement("option");
    opt.value = String(a);
    opt.textContent = String(a);
    anoSelect.appendChild(opt);
  });

  anoSelect.value = String(anoSelecionado);

  anoSelect.onchange = () => {
    anoSelecionado = Number(anoSelect.value);
    localStorage.setItem("anoSelecionado", String(anoSelecionado));
    if (auth.currentUser) {
      exibirDespesas(auth.currentUser.uid);
      carregarDespesasArquivadas(auth.currentUser.uid);
    }
    atualizarBotaoCriarAno();
  };

  atualizarBotaoCriarAno();
}

function atualizarBotaoCriarAno() {
  if (!btnNewYear) return;
  const hoje = new Date();
  const habilita = (hoje.getMonth() === 11) && (anoSelecionado === hoje.getFullYear());
  btnNewYear.disabled = !habilita;
  btnNewYear.style.opacity = habilita ? "1" : "0.5";
  btnNewYear.style.cursor = habilita ? "pointer" : "not-allowed";
}

// ===============================
// Criar próximo ano (somente em dezembro)
// ===============================
btnNewYear?.addEventListener("click", async () => {
  const user = auth.currentUser;
  if (!user) return alert("Erro: Você não está logado.");

  const hoje = new Date();
  if (hoje.getMonth() !== 11) return alert("Você só pode criar o próximo ano durante dezembro.");
  if (anoSelecionado !== hoje.getFullYear()) return alert(`Selecione o ano atual (${hoje.getFullYear()}) para criar o próximo.`);

  const anoDestino = anoSelecionado + 1;
  if (!confirm(`Criar o ano ${anoDestino} copiando as despesas de ${anoSelecionado}, com valores zerados?`)) return;

  try {
    const origemQ = query(
      collection(db, `usuarios/${user.uid}/despesas`),
      where("arquivado", "==", false),
      where("ano", "==", anoSelecionado)
    );
    const origemSnap = await getDocs(origemQ);
    if (origemSnap.empty) return alert("Não há despesas para copiar.");

    const destinoQ = query(
      collection(db, `usuarios/${user.uid}/despesas`),
      where("ano", "==", anoDestino)
    );
    const destinoSnap = await getDocs(destinoQ);
    if (!destinoSnap.empty) return alert(`O ano ${anoDestino} já possui despesas. Cancelado.`);

    const valores = criarValoresZerados();
    const status = criarStatusZerado();

    await Promise.all(
      origemSnap.docs.map((d) => {
        const data = d.data();
        const novoId = `${anoDestino}_${d.id}`;
        return setDoc(doc(db, `usuarios/${user.uid}/despesas/${novoId}`), {
          ano: anoDestino,
          vencimento: Number(data.vencimento) || null,
          descricao: data.descricao,
          valores: { ...valores },
          statusPagamento: { ...status },
          arquivado: false
        });
      })
    );

    alert(`Ano ${anoDestino} criado! Valores zerados para você preencher ao longo do ano.`);

    anoSelecionado = anoDestino;
    localStorage.setItem("anoSelecionado", String(anoSelecionado));
    await carregarAnosDisponiveis(user.uid);

    exibirDespesas(user.uid);
    carregarDespesasArquivadas(user.uid);
  } catch (e) {
    console.error("Erro ao criar novo ano:", e);
    alert("Erro ao criar o novo ano. Veja o console para detalhes.");
  }
});

// ===============================
// Modal Configurações
// ===============================
btnSettings?.addEventListener("click", () => {
  settingsModal.style.display = "flex";
  if (auth.currentUser) carregarDespesasArquivadas(auth.currentUser.uid);
});

btnCloseModal?.addEventListener("click", () => {
  settingsModal.style.display = "none";
});

// ===============================
// Reset (apaga apenas o ANO selecionado)
// ===============================
btnResetData?.addEventListener("click", async () => {
  if (!confirm(`ATENÇÃO: excluir TODAS as despesas do ano ${anoSelecionado}? (irreversível)`)) return;

  const user = auth.currentUser;
  if (!user) return alert("Erro: Você não está logado.");

  try {
    const despesasQuery = query(
      collection(db, `usuarios/${user.uid}/despesas`),
      where("ano", "==", anoSelecionado)
    );
    const snap = await getDocs(despesasQuery);

    await Promise.all(
      snap.docs.map(d => deleteDoc(doc(db, `usuarios/${user.uid}/despesas/${d.id}`)))
    );

    alert(`Dados do ano ${anoSelecionado} excluídos com sucesso!`);
    settingsModal.style.display = "none";

    await carregarAnosDisponiveis(user.uid);
    exibirDespesas(user.uid);
  } catch (e) {
    console.error("Erro ao excluir dados:", e);
    alert("Erro ao excluir dados. Tente novamente.");
  }
});

// ===============================
// Modal Adicionar Despesa (navbar)
// ===============================
btnOpenAddDespesa?.addEventListener("click", () => {
  addDespesaModal.style.display = "flex";
});

btnCloseAddDespesa?.addEventListener("click", () => {
  addDespesaModal.style.display = "none";
});

addDespesaModal?.addEventListener("click", (e) => {
  if (e.target === addDespesaModal) addDespesaModal.style.display = "none";
});

isRecorrenteCheckbox?.addEventListener("change", () => {
  mesUnicoSelect.disabled = isRecorrenteCheckbox.checked;
});

// ===============================
// Autenticação
// ===============================
authForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = authEmail.value;
  const password = authPassword.value;

  try {
    await signInWithEmailAndPassword(auth, email, password);
    alert("Login realizado com sucesso!");
  } catch (error) {
    alert("Erro no login: " + error.message);
  }
});

btnLogout?.addEventListener("click", async () => {
  await signOut(auth);
  alert("Você saiu da sua conta.");
});

onAuthStateChanged(auth, async (user) => {
  if (user) {
    authUi.style.display = "none";
    appContainer.style.display = "block";
    userInfo.textContent = `Olá, ${user.email}!`;

    await migrarAnoAusenteParaBase(user.uid);
    await carregarAnosDisponiveis(user.uid);

    exibirDespesas(user.uid);
  } else {
    authUi.style.display = "block";
    appContainer.style.display = "none";
    listaDespesas.innerHTML = "";
  }
});

// ===============================
// Adicionar/Atualizar despesa (ano selecionado)
// ===============================
formDespesa?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const user = auth.currentUser;
  if (!user) return alert("Você precisa estar logado para adicionar uma despesa.");

  const vencimento = document.getElementById("vencimento").value;
  const descricao = document.getElementById("descricao").value.trim();
  const valor = parseBRL(document.getElementById("valor").value);
  const isRecorrente = isRecorrenteCheckbox.checked;

  if (!descricao) return alert("Descrição inválida.");

  try {
    const despesaQuery = query(
      collection(db, `usuarios/${user.uid}/despesas`),
      where("descricao", "==", descricao),
      where("ano", "==", anoSelecionado),
      where("arquivado", "==", false)
    );
    const qSnap = await getDocs(despesaQuery);

    if (qSnap.empty) {
      const valoresMensais = {};
      if (isRecorrente) {
        meses.forEach(m => valoresMensais[m.toLowerCase()] = Number(valor));
      } else {
        meses.forEach(m => valoresMensais[m.toLowerCase()] = 0);
        valoresMensais[mesUnicoSelect.value] = Number(valor);
      }

      const statusPagamento = {};
      meses.forEach(m => statusPagamento[m.toLowerCase()] = false);

      await addDoc(collection(db, `usuarios/${user.uid}/despesas`), {
        ano: anoSelecionado,
        vencimento: Number(vencimento),
        descricao,
        valores: valoresMensais,
        statusPagamento,
        arquivado: false
      });

      alert("Despesa adicionada!");
      await carregarAnosDisponiveis(user.uid);
    } else {
      const docId = qSnap.docs[0].id;
      const ref = doc(db, `usuarios/${user.uid}/despesas/${docId}`);

      if (isRecorrente) {
        const patch = {};
        meses.forEach(m => patch[`valores.${m.toLowerCase()}`] = Number(valor));
        await updateDoc(ref, patch);
      } else {
        const patch = {};
        patch[`valores.${mesUnicoSelect.value}`] = Number(valor);
        await updateDoc(ref, patch);
      }

      alert("Despesa atualizada!");
    }

    formDespesa.reset();
    mesUnicoSelect.disabled = true;
    addDespesaModal.style.display = "none";
    exibirDespesas(user.uid);
  } catch (err) {
    console.error("Erro ao salvar despesa:", err);
    alert("Erro ao salvar despesa. Veja o console.");
  }
});

// ===============================
// Modal Ações da Célula (sem prompt)
// ===============================
function abrirCellModal({ docId, mesKey, descricao, statusAtual, valorAtual }) {
  cellCtx = { docId, mesKey, descricao, statusAtual };

  cellModalTitle.textContent = `Ações: ${descricao}`;
  cellModalInfo.innerHTML = `
    <div><b>Mês:</b> ${mesKey}</div>
    <div><b>Valor atual:</b> R$ ${Number(valorAtual || 0).toFixed(2)}</div>
    <div><b>Status:</b> ${statusAtual ? "Pago" : "Pendente"}</div>
  `;

  cellNovoValor.value = "";
  cellModal.style.display = "flex";
}

function fecharCellModal() {
  cellModal.style.display = "none";
  cellCtx = null;
}

btnCellFechar?.addEventListener("click", fecharCellModal);
cellModal?.addEventListener("click", (e) => {
  if (e.target === cellModal) fecharCellModal();
});

btnCellSalvar?.addEventListener("click", async () => {
  if (!cellCtx) return;
  const user = auth.currentUser;
  if (!user) return;

  const novo = parseBRL(cellNovoValor.value);
  const ref = doc(db, `usuarios/${user.uid}/despesas/${cellCtx.docId}`);

  try {
    await updateDoc(ref, { [`valores.${cellCtx.mesKey}`]: novo });
    fecharCellModal();
    exibirDespesas(user.uid);
  } catch (e) {
    console.error("Erro ao salvar valor:", e);
    alert("Erro ao salvar valor.");
  }
});

btnCellZerar?.addEventListener("click", async () => {
  if (!cellCtx) return;
  const user = auth.currentUser;
  if (!user) return;

  if (!confirm(`Zerar o valor de ${cellCtx.mesKey} para "${cellCtx.descricao}"?`)) return;

  const ref = doc(db, `usuarios/${user.uid}/despesas/${cellCtx.docId}`);
  try {
    await updateDoc(ref, { [`valores.${cellCtx.mesKey}`]: 0 });
    fecharCellModal();
    exibirDespesas(user.uid);
  } catch (e) {
    console.error("Erro ao zerar valor:", e);
    alert("Erro ao zerar valor.");
  }
});

btnCellTogglePago?.addEventListener("click", async () => {
  if (!cellCtx) return;
  const user = auth.currentUser;
  if (!user) return;

  const ref = doc(db, `usuarios/${user.uid}/despesas/${cellCtx.docId}`);
  try {
    await updateDoc(ref, { [`statusPagamento.${cellCtx.mesKey}`]: !cellCtx.statusAtual });
    fecharCellModal();
    exibirDespesas(user.uid);
  } catch (e) {
    console.error("Erro ao atualizar status:", e);
    alert("Erro ao atualizar status.");
  }
});

btnCellArquivar?.addEventListener("click", async () => {
  if (!cellCtx) return;
  const user = auth.currentUser;
  if (!user) return;

  if (!confirm(`Arquivar a despesa inteira "${cellCtx.descricao}"?`)) return;

  const ref = doc(db, `usuarios/${user.uid}/despesas/${cellCtx.docId}`);
  try {
    await updateDoc(ref, { arquivado: true });
    fecharCellModal();
    exibirDespesas(user.uid);
    carregarDespesasArquivadas(user.uid);
    await carregarAnosDisponiveis(user.uid);
  } catch (e) {
    console.error("Erro ao arquivar:", e);
    alert("Erro ao arquivar.");
  }
});

// ✅ NOVO: Excluir definitivamente a despesa
btnCellExcluir?.addEventListener("click", async () => {
  if (!cellCtx) return;
  const user = auth.currentUser;
  if (!user) return;

  const confirmacao = prompt(
    `ATENÇÃO: Isso vai EXCLUIR PERMANENTEMENTE a despesa "${cellCtx.descricao}".\n\nDigite EXCLUIR para confirmar:`
  );

  if (confirmacao !== "EXCLUIR") {
    alert("Exclusão cancelada.");
    return;
  }

  try {
    await deleteDoc(doc(db, `usuarios/${user.uid}/despesas/${cellCtx.docId}`));
    fecharCellModal();

    alert("Despesa excluída com sucesso!");
    exibirDespesas(user.uid);
    carregarDespesasArquivadas(user.uid);
    await carregarAnosDisponiveis(user.uid);
  } catch (e) {
    console.error("Erro ao excluir despesa:", e);
    alert("Erro ao excluir despesa.");
  }
});

// ===============================
// Clique na tabela -> abre modal de ações
// ===============================
listaDespesas?.addEventListener("click", (e) => {
  const user = auth.currentUser;
  if (!user) return;

  const celula = e.target.closest("td.mes-celula");
  if (!celula) return;

  const docId = celula.dataset.docid;
  const mesKey = celula.dataset.mes;
  const statusAtual = celula.dataset.status === "true";

  const row = celula.closest("tr");
  const descricao = row?.cells?.[1]?.textContent || "";

  const valorAtual = parseBRL(String(celula.textContent || "").replace("R$", "").trim());

  abrirCellModal({
    docId,
    mesKey,
    descricao,
    statusAtual,
    valorAtual
  });
});

// ===============================
// Exibir despesas (sem orderBy Firestore) + ordenação local
// ===============================
async function exibirDespesas(userId) {
  listaDespesas.innerHTML = "";
  listaSomaMes.innerHTML = "";

  const despesasQuery = query(
    collection(db, `usuarios/${userId}/despesas`),
    where("arquivado", "==", false),
    where("ano", "==", anoSelecionado)
  );

  const snap = await getDocs(despesasQuery);

  const despesasOrdenadas = snap.docs
    .map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => {
      const va = Number(a.vencimento || 0);
      const vb = Number(b.vencimento || 0);
      if (va !== vb) return va - vb;

      const da = String(a.descricao || "").toLowerCase();
      const dbb = String(b.descricao || "").toLowerCase();
      return da.localeCompare(dbb, "pt-BR");
    });

  const somaMensal = {};
  meses.forEach(m => somaMensal[m.toLowerCase()] = 0);

  const indiceMesAtual = getIndiceMesAtual();

  despesasOrdenadas.forEach((despesa) => {
    const docId = despesa.id;
    const tr = document.createElement("tr");
    let somaAnual = 0;

    const tdVenc = document.createElement("td");
    tdVenc.textContent = despesa.vencimento || "";
    tr.appendChild(tdVenc);

    const tdDesc = document.createElement("td");
    tdDesc.textContent = despesa.descricao;
    tdDesc.title = despesa.descricao;
    tr.appendChild(tdDesc);

    meses.forEach((mes, index) => {
      const key = mes.toLowerCase();
      const td = document.createElement("td");

      const valorMensal = (despesa.valores && despesa.valores[key]) ? Number(despesa.valores[key]) : 0;
      td.textContent = `R$ ${valorMensal.toFixed(2)}`;
      td.title = despesa.descricao;

      td.dataset.docid = docId;
      td.dataset.mes = key;
      td.dataset.mesIndex = index;
      td.classList.add("mes-celula");

      const pago = !!(despesa.statusPagamento && despesa.statusPagamento[key]);
      if (pago) {
        td.classList.add("pago");
        td.dataset.status = "true";
      } else {
        td.dataset.status = "false";
      }

      if (index === indiceMesAtual && !pago) {
        td.classList.add("current-month-highlight");
      }

      tr.appendChild(td);

      somaAnual += valorMensal;
      somaMensal[key] += valorMensal;
    });

    const tdSoma = document.createElement("td");
    tdSoma.textContent = `R$ ${somaAnual.toFixed(2)}`;
    tdSoma.classList.add("soma-celula");
    tr.appendChild(tdSoma);

    listaDespesas.appendChild(tr);
  });

  // Rodapé Total Mensal
  const trSoma = document.createElement("tr");

  const tdLabel = document.createElement("td");
  tdLabel.textContent = "Total Mensal";
  tdLabel.colSpan = 2;
  tdLabel.classList.add("soma-celula");
  trSoma.appendChild(tdLabel);

  let somaAnoTotal = 0;
  meses.forEach((mes, index) => {
    const key = mes.toLowerCase();
    const td = document.createElement("td");
    const total = somaMensal[key] || 0;
    td.textContent = `R$ ${total.toFixed(2)}`;
    td.classList.add("soma-celula");

    if (index === indiceMesAtual) {
      td.classList.add("current-month-highlight");
    }

    trSoma.appendChild(td);
    somaAnoTotal += total;
  });

  const tdAno = document.createElement("td");
  tdAno.textContent = `R$ ${somaAnoTotal.toFixed(2)}`;
  tdAno.classList.add("soma-celula");
  trSoma.appendChild(tdAno);

  listaSomaMes.appendChild(trSoma);

  destacarMesAtual();
}

// ===============================
// Arquivadas (ano selecionado) + Restaurar
// ===============================
async function carregarDespesasArquivadas(userId) {
  listArquivadas.innerHTML = "Carregando arquivadas...";

  const arquivadasList = query(
    collection(db, `usuarios/${userId}/despesas`),
    where("arquivado", "==", true),
    where("ano", "==", anoSelecionado)
  );

  const snap = await getDocs(arquivadasList);

  listArquivadas.innerHTML = "";

  if (snap.empty) {
    listArquivadas.innerHTML = "<p>Nenhuma despesa arquivada.</p>";
    return;
  }

  snap.forEach((docu) => {
    const data = docu.data();
    const docId = docu.id;

    const container = document.createElement("div");
    container.style.display = "flex";
    container.style.justifyContent = "space-between";
    container.style.alignItems = "center";
    container.style.margin = "5px 0";
    container.style.padding = "5px";
    container.style.borderBottom = "1px dotted var(--border-color)";

    const nome = document.createElement("span");
    nome.textContent = data.descricao;

    const btnRestaurar = document.createElement("button");
    btnRestaurar.textContent = "Restaurar";
    btnRestaurar.style.backgroundColor = "var(--verde)";
    btnRestaurar.style.color = "white";
    btnRestaurar.style.padding = "5px 10px";
    btnRestaurar.style.border = "none";
    btnRestaurar.style.borderRadius = "4px";
    btnRestaurar.style.cursor = "pointer";

    btnRestaurar.onclick = async () => {
      if (!confirm(`Deseja restaurar a despesa "${data.descricao}"?`)) return;
      try {
        await updateDoc(doc(db, `usuarios/${userId}/despesas/${docId}`), { arquivado: false });
        alert("Despesa restaurada!");
        settingsModal.style.display = "none";
        exibirDespesas(userId);
        carregarDespesasArquivadas(userId);
        await carregarAnosDisponiveis(userId);
      } catch (e) {
        console.error("Erro ao restaurar:", e);
        alert("Erro ao restaurar.");
      }
    };

    container.appendChild(nome);
    container.appendChild(btnRestaurar);
    listArquivadas.appendChild(container);
  });
}
