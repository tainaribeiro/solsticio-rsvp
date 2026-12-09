/* =========================================================
   CONFIGURAÇÃO: edite só esta parte
   ========================================================= */
const CONFIG = {
  // URL do Apps Script (passo a passo no README.md)
  scriptUrl: "https://script.google.com/macros/s/AKfycbzeiN9U-D-_c5fQ8Zox9j7Ys8uCpb7XawsUFZeBFtZ8EZxpWk0mCiFtt9uQpl59pRmMrw/exec",

  // Link do botão "abrir no mapa"
  mapsUrl: "https://maps.app.goo.gl/brFYHweSXuNozZY56",
};

/* ========================================================= */

const $ = (sel) => document.querySelector(sel);

const form = $("#dish-form");
const nameInput = $("#name");
const dishInput = $("#dish");
const submitBtn = $("#submit-btn");
const formError = $("#form-error");
const thanks = $("#thanks");
const list = $("#table-list");
const tableStatus = $("#table-status");

const TEST_MODE = CONFIG.scriptUrl.startsWith("COLE_AQUI");
let items = []; // [{ nome, prato }]

$("#maps-link").href = CONFIG.mapsUrl;

const clean = (s) => s.trim().replace(/\s+/g, " ").replace(/[,;|]/g, " ").replace(/\s+/g, " ").trim();
const cleanDish = (s) => s.trim().replace(/\s+/g, " ");

/* ---------- várias pessoas levando o mesmo prato ---------- */
const peopleList = $("#people-list");
const addPersonBtn = $("#add-person");
const MAX_PEOPLE = 10;

function addPerson() {
  if (peopleList.children.length >= MAX_PEOPLE - 1) return;
  const li = document.createElement("li");
  li.className = "companion";
  li.innerHTML = `
    <input type="text" maxlength="80" placeholder="Nome de quem vai junto" aria-label="Nome da pessoa ${peopleList.children.length + 2}">
    <button type="button" class="companion__remove" aria-label="Remover pessoa">×</button>
  `;
  li.querySelector("button").addEventListener("click", () => { li.remove(); updateAddPerson(); });
  peopleList.appendChild(li);
  li.querySelector("input").focus();
  updateAddPerson();
}
function updateAddPerson() {
  addPersonBtn.hidden = peopleList.children.length >= MAX_PEOPLE - 1;
}
addPersonBtn.addEventListener("click", addPerson);

function getPeople() {
  const names = [nameInput.value, ...[...peopleList.querySelectorAll("input")].map((i) => i.value)]
    .map(clean)
    .filter((n) => n.length >= 2);
  return [...new Set(names)];
}

/* ---------- lista da mesa ---------- */
function render() {
  list.innerHTML = "";
  if (!items.length) {
    tableStatus.textContent = "a mesa ainda está vazia. seja a primeira pessoa!";
    tableStatus.hidden = false;
    return;
  }
  tableStatus.hidden = true;
  items.forEach((it) => {
    const li = document.createElement("li");
    li.className = "dish";
    const dish = document.createElement("span");
    dish.className = "dish__name";
    dish.textContent = it.prato;
    const who = document.createElement("span");
    who.className = "dish__who";
    who.textContent = it.nome;
    li.append(dish, who);
    list.appendChild(li);
  });
}

async function loadTable() {
  if (TEST_MODE) { render(); return; }
  try {
    const res = await fetch(CONFIG.scriptUrl + "?acao=pratos&t=" + Date.now());
    const data = await res.json();
    if (!Array.isArray(data.pratos)) throw new Error("resposta inesperada");
    items = data.pratos;
    render();
  } catch (err) {
    console.error(err);
    if (!items.length) {
      tableStatus.textContent = "não deu pra carregar a lista agora. tente recarregar a página.";
      tableStatus.hidden = false;
    }
  }
}

/* ---------- formulário ---------- */
[nameInput, dishInput].forEach((input) =>
  input.addEventListener("input", () => {
    input.removeAttribute("aria-invalid");
    $("#" + input.id + "-error").hidden = true;
  })
);

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  formError.hidden = true;

  const pessoas = getPeople();
  const nome = pessoas.join(", ");
  const prato = cleanDish(dishInput.value);
  let firstBad = null;

  if (clean(nameInput.value).length < 2) {
    nameInput.setAttribute("aria-invalid", "true");
    $("#name-error").hidden = false;
    firstBad = nameInput;
  }
  if (prato.length < 2) {
    dishInput.setAttribute("aria-invalid", "true");
    $("#dish-error").hidden = false;
    firstBad = firstBad || dishInput;
  }
  if (firstBad) { firstBad.focus(); return; }

  const body = new URLSearchParams({ nome, pessoas: pessoas.join(" | "), prato, website: form.website.value });

  submitBtn.disabled = true;
  submitBtn.textContent = "enviando…";

  try {
    if (TEST_MODE) {
      console.info("[mesa] Modo de teste. Dados que seriam enviados:", Object.fromEntries(body));
      await new Promise((r) => setTimeout(r, 600));
    } else {
      await fetch(CONFIG.scriptUrl, { method: "POST", mode: "no-cors", body });
    }
    // mostra na hora, sem esperar a planilha
    items.push({ nome, prato });
    render();
    showThanks(nome, prato);
    setTimeout(loadTable, 2500); // confirma com a planilha
  } catch (err) {
    console.error(err);
    formError.textContent = "ops, não conseguimos enviar. verifique sua conexão e tente de novo.";
    formError.hidden = false;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "colocar na mesa";
  }
});

function showThanks(nome, prato) {
  $("#thanks-title").textContent = `oba, ${nome.split(/[ ,]/)[0]}!`;
  $("#thanks-text").textContent = `${prato} já está na mesa. nos vemos sob o sol do dia 19.`;
  form.hidden = true;
  $(".rsvp__deadline").hidden = true;
  $(".rsvp__title").hidden = true;
  thanks.hidden = false;
  thanks.focus();
}

$("#again").addEventListener("click", () => {
  dishInput.value = ""; // mantém os nomes, caso levem mais de uma coisa
  thanks.hidden = true;
  form.hidden = false;
  $(".rsvp__deadline").hidden = false;
  $(".rsvp__title").hidden = false;
  dishInput.focus();
});

loadTable();
