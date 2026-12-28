// Tela da Minha Carteira. Os dados ficam no localStorage deste navegador e nunca saem daqui.
// Com senha, eles são guardados cifrados (AES-256-GCM, chave feita da senha com PBKDF2). A senha não é gravada em lugar nenhum.
(async () => {
  "use strict";
  if (window.top !== window.self) { document.body.replaceChildren("Abra a Minha Carteira direto, fora de outra página."); return; }
  const C = Calculos, CHAVE = "capital.carteira.v1", $ = id => document.getElementById(id);
  const { CATS, CATS_ENTRADA } = C, catsDe = k => k === "entradas" ? CATS_ENTRADA : CATS;
  const VAZIO = () => ({ ops: [], prov: [], gastos: [], entradas: [], precos: {}, meta: null });
  const hoje = () => new Date().toLocaleDateString("sv-SE"), dia = s => s.split("-").reverse().join("/");
  // meio para o par (ABNT NBR 5891); toPrecision tira a sujeira do ponto flutuante antes de arredondar
  const f = (v, min = 2, max = min) => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: min, maximumFractionDigits: max, roundingMode: "halfEven" }).format(Number(v.toPrecision(13)));
  const din = (v, m = "BRL") => (v < 0 ? "−" : "") + (m === "USD" ? "US$ " : "R$ ") + f(Math.abs(v));
  const el = (tag, txt, cls) => { const x = document.createElement(tag); if (txt != null) x.textContent = txt; if (cls) x.className = cls; return x; };
  const msg = (t, erro) => { $("msg").textContent = t; $("msg").className = erro ? "erro" : ""; };

  // Confere cada campo: vale para o que esta guardado e para o backup importado
  function limpar(j) {
    const d = VAZIO(), data = x => /^\d{4}-\d\d-\d\d$/.test(x?.data), n = v => typeof v === "number" && isFinite(v) && v >= 0, tk = x => typeof x.tk === "string" && (C.ehBR(x.tk) || C.ehEUA(x.tk)), l = k => Array.isArray(j?.[k]) ? j[k] : [];
    d.ops = l("ops").filter(x => data(x) && tk(x) && ["compra", "venda", "recebida"].includes(x.tipo) && n(x.qtd) && x.qtd > 0 && n(x.preco) && n(x.custos)).map(({ data, tipo, tk, qtd, preco, custos }) => ({ data, tipo, tk, qtd, preco, custos }));
    d.prov = l("prov").filter(x => data(x) && tk(x) && n(x.valor)).map(({ data, tk, tipo, valor }) => ({ data, tk, tipo: String(tipo), valor }));
    for (const k of ["gastos", "entradas"]) d[k] = l(k).filter(x => data(x) && n(x.valor)).map(({ data, desc, cat, valor, id }) => ({ data, desc: String(desc).slice(0, 80), cat: catsDe(k).includes(cat) ? cat : "Outros", valor, ...(id ? { id: String(id) } : {}) }));
    for (const [t, p] of Object.entries(j?.precos || {})) if (tk({ tk: t }) && n(p?.v)) d.precos[t] = { v: p.v, em: String(p.em) };
    d.meta = n(j?.meta) ? j.meta : null; C.carteira(d.ops); return d;
  }
  // ---- cofre
  const VOLTAS = 600000, PARADO = 10 * 60000, MINIMO = 10, podeCifrar = !!globalThis.crypto?.subtle;
  const b64 = b => { let s = ""; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s); }, de64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const ehCofre = j => j?.cofre === 1 && ["sal", "iv", "dados"].every(k => typeof j[k] === "string") && Number.isInteger(j.voltas) && j.voltas >= 100000 && j.voltas <= 5000000;
  async function fazerChave(senha, sal, voltas) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
    return { sal, voltas, chave: await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: voltas }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]) };
  }
  const novaChave = senha => fazerChave(senha, crypto.getRandomValues(new Uint8Array(16)), VOLTAS);
  async function fechar(d, c) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    return JSON.stringify({ cofre: 1, voltas: c.voltas, sal: b64(c.sal), iv: b64(iv), dados: b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, c.chave, new TextEncoder().encode(JSON.stringify(d)))) });
  }
  async function abrirCofre(j, senha) {      // senha errada ou arquivo mexido: o AES-GCM recusa
    let c, t; try { c = await fazerChave(senha, de64(j.sal), j.voltas); t = await crypto.subtle.decrypt({ name: "AES-GCM", iv: de64(j.iv) }, c.chave, de64(j.dados)); } catch { throw new Error("Senha errada, ou o arquivo foi alterado."); }
    return { c, d: limpar(JSON.parse(new TextDecoder().decode(t))) };
  }

  let D = VAZIO(), travado = false, cofre = null, fila = Promise.resolve();
  const mostrarCofre = sim => { $("cofre").hidden = !sim; $("abas").hidden = document.querySelector("main").hidden = sim; };
  try {
    const t = localStorage.getItem(CHAVE), j = t && JSON.parse(t);
    if (j && "cofre" in j) {
      if (!ehCofre(j) || !podeCifrar) throw 0;
      mostrarCofre(true); $("f-abrir").senha.focus();
      $("b-esqueci").onclick = () => { if (confirm("Sem a senha não há como recuperar os dados. Apagar TUDO deste aparelho e começar do zero?")) { localStorage.removeItem(CHAVE); location.reload(); } };
      await new Promise(ok => $("f-abrir").addEventListener("submit", async e => {
        e.preventDefault(); const b = e.target.querySelector("button"); b.disabled = true; msg("Abrindo…");
        try { const r = await abrirCofre(j, e.target.senha.value); cofre = r.c; D = r.d; msg(""); ok(); }
        catch (x) { msg(x.message, true); e.target.senha.select(); } finally { b.disabled = false; }
      }));
      $("f-abrir").reset(); mostrarCofre(false);
    } else if (j) D = limpar(j);
  } catch (e) { travado = true; msg("Não consegui ler os dados guardados. Nada será gravado por cima. Importe um backup para continuar.", true); }
  const gravar = d => fila = fila.catch(() => {}).then(async () => localStorage.setItem(CHAVE, cofre ? await fechar(d, cofre) : JSON.stringify(d)));

  // So troca os dados se as contas fecharem e se o navegador conseguir guardar
  async function trocar(novo, texto) {
    const antes = D;
    try {
      if (travado) throw new Error("Os dados guardados estão com problema. Importe um backup.");
      C.carteira(novo.ops); D = novo; await gravar(novo); msg(texto); desenhar(); return true;
    } catch (e) { if (D === novo) D = antes; msg(e.name === "QuotaExceededError" ? "O navegador não tem mais espaço para guardar." : e.message, true); return false; }
  }

  function tabela(id, cab, linhas, vazio, esq = []) {
    const t = $(id), h = el("tr"); cab.forEach((c, i) => h.append(el("th", c, esq.includes(i) ? "esq" : "")));
    if (!linhas.length) { const r = el("tr"), c = el("td", vazio, "esq"); r.append(c); t.replaceChildren(r); return; }
    t.replaceChildren(h, ...linhas.map(l => { const r = el("tr"); l.forEach((v, i) => { const c = el("td", v instanceof Node ? null : v, esq.includes(i) ? "esq" : ""); if (v instanceof Node) c.append(v); r.append(c); }); return r; }));
  }
  const apagar = (k, x, nome) => { const b = el("button", "Apagar"); b.type = "button"; b.setAttribute("aria-label", "Apagar " + nome); b.onclick = () => { if (confirm("Apagar " + nome + "?")) trocar({ ...D, [k]: D[k].filter(y => y !== x) }, "Apagado."); }; return b; };
  const card = (n, v, nota, cls) => { const c = el("div", null, "num"); c.append(el("span", n), el("b", v, cls)); if (nota) c.append(el("small", nota)); return c; };
  const lado = v => v > 0 ? "sobe" : v < 0 ? "cai" : "", sinal = v => (v > 0 ? "+" : v < 0 ? "−" : "") + f(Math.abs(v)) + "%";
  const recentes = l => l.map((x, i) => [x, i]).sort((a, b) => b[0].data.localeCompare(a[0].data) || b[1] - a[1]).map(p => p[0]);
  // valor em real e, se houver, em dolar: um nunca e somado ao outro
  const dois = (m, k) => m.USD[k] ? (m.BRL[k] ? din(m.BRL[k]) + " + " : "") + din(m.USD[k], "USD") : din(m.BRL[k]);

  function desenhar() {
    const am = $("mes").value, m = C.mes(D, am), sobra = D.meta == null ? null : D.meta - m.gastos;
    $("res-cards").replaceChildren(card("Entradas", din(m.entradas)), card("Saídas", din(m.gastos), sobra == null ? "" : sobra >= 0 ? `Faltam ${din(sobra)} para o limite` : `Passou ${din(-sobra)} do limite`, sobra < 0 ? "cai" : ""),
      card("Saldo do mês", din(m.saldo), "Entradas menos saídas. Não conta ações nem proventos", lado(m.saldo)), card("Compras de ações", dois(m, "compras"), "Com taxas"), card("Proventos recebidos", dois(m, "proventos")), card("Vendas de ações", dois(m, "vendas"), m.BRL.vendas || m.USD.vendas ? "Resultado: " + dois(m, "lucro") : ""));
    const maior = m.categorias[0]?.[1] || 1;
    $("res-cat").replaceChildren(...(m.categorias.length ? m.categorias.map(([n, v]) => { const l = el("div", null, "barra"), t = el("div"), i = el("i"); i.style.width = v / maior * 100 + "%"; t.append(i); l.append(el("span", n), t, el("b", din(v))); return l; }) : [el("p", "Nenhuma saída neste mês.", "nota")]));
    const [a, b] = am.split("-").map(Number), ms = [...Array(6)].map((_, i) => { const d = new Date(a, b - 1 - i, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; });
    tabela("res-meses", ["Mês", "Entradas", "Saídas", "Saldo", "Compras de ações", "Proventos"], ms.map(x => { const r = C.mes(D, x); return [x.slice(5) + "/" + x.slice(0, 4), din(r.entradas), din(r.gastos), el("span", din(r.saldo), lado(r.saldo)), dois(r, "compras"), dois(r, "proventos")]; }));

    const { posicoes } = C.carteira(D.ops), cs = [];
    for (const [md, nome] of [["BRL", "Brasil"], ["USD", "Estados Unidos"]]) {
      const l = posicoes.filter(p => p.moeda === md); if (!l.length) continue;
      const custo = l.reduce((t, p) => t + p.custo, 0), tem = l.every(p => D.precos[p.tk]); cs.push(card(`Investido, ${nome}`, din(custo, md), l.length + (l.length > 1 ? " ativos" : " ativo")));
      if (tem) { const v = l.reduce((t, p) => t + p.qtd * D.precos[p.tk].v, 0); cs.push(card(`Valor atual, ${nome}`, din(v, md), custo ? sinal((v / custo - 1) * 100) + " com os preços que você digitou" : "", lado(v - custo))); }
    }
    $("cart-cards").replaceChildren(...cs);
    tabela("cart-pos", ["Código", "Quantidade", "Preço médio", "Investido", "Preço atual", "Valor atual", "Resultado"], posicoes.sort((x, y) => x.tk.localeCompare(y.tk)).map(p => {
      const pr = D.precos[p.tk], i = el("input"); i.inputMode = "decimal"; i.value = pr ? f(pr.v) : ""; i.placeholder = "Digite"; i.setAttribute("aria-label", "Preço atual de " + p.tk); if (pr) i.title = "Digitado em " + dia(pr.em);
      i.onchange = () => { const v = C.numero(i.value), ps = { ...D.precos }; if (!i.value.trim()) delete ps[p.tk]; else if (v > 0) ps[p.tk] = { v, em: hoje() }; else return msg("Preço inválido.", true); trocar({ ...D, precos: ps }, "Preço de " + p.tk + " guardado."); };
      const v = pr && p.qtd * pr.v, r = pr && el("span", din(v - p.custo, p.moeda) + (p.custo ? ` (${sinal((v / p.custo - 1) * 100)})` : ""), lado(v - p.custo)), q = el("div"); q.append(i); if (pr) q.append(el("div", "em " + dia(pr.em), "nota"));
      return [p.tk, f(p.qtd, 0, 8), din(p.pm, p.moeda), din(p.custo, p.moeda), q, pr ? din(v, p.moeda) : "-", r || "-"]; }), "Nenhuma ação ainda. Registre a primeira compra abaixo.");
    const nomes = { compra: "Compra", venda: "Venda", recebida: "Recebida" };
    tabela("cart-ops", ["Data", "Operação", "Código", "Quantidade", "Preço", "Custos", ""], recentes(D.ops).map(o => [dia(o.data), nomes[o.tipo], o.tk, f(o.qtd, 0, 8), din(o.preco, C.moeda(o.tk)), din(o.custos, C.moeda(o.tk)), apagar("ops", o, `${nomes[o.tipo].toLowerCase()} de ${o.tk}`)]), "Nenhuma operação.", [1, 2]);

    const g = recentes(["gastos", "entradas"].flatMap(k => D[k].filter(x => x.data.startsWith(am)))); $("g-tit").textContent = `Lançamentos de ${am.slice(5)}/${am.slice(0, 4)}: saldo ${din(m.saldo)}`;
    tabela("g-lista", ["Data", "Descrição", "Categoria", "Valor", ""], g.map(x => {
      const k = D.gastos.includes(x) ? "gastos" : "entradas", s = el("select"); catsDe(k).forEach(c => s.append(new Option(c, c, false, c === x.cat))); s.setAttribute("aria-label", "Categoria de " + x.desc); s.onchange = () => trocar({ ...D, [k]: D[k].map(y => y === x ? { ...x, cat: s.value } : y) }, "Categoria trocada.");
      return [dia(x.data), x.desc, s, el("span", (k === "gastos" ? "−" : "+") + din(x.valor), k === "gastos" ? "cai" : "sobe"), apagar(k, x, x.desc)]; }), "Nenhum lançamento neste mês.", [1, 2]);
    $("f-meta").meta.value = D.meta == null ? "" : f(D.meta);

    const ano = hoje().slice(0, 4), pr = { BRL: [0, 0], USD: [0, 0] }; D.prov.forEach(p => { const x = pr[C.moeda(p.tk)]; x[1] += p.valor; if (p.data.startsWith(ano)) x[0] += p.valor; });
    $("p-cards").replaceChildren(...["BRL", "USD"].filter(k => k === "BRL" || pr[k][1]).flatMap(k => [card("Recebido em " + ano, din(pr[k][0], k)), card("Recebido no total", din(pr[k][1], k))]));
    tabela("p-lista", ["Pagamento", "Código", "Tipo", "Valor", ""], recentes(D.prov).map(p => [dia(p.data), p.tk, p.tipo, din(p.valor, C.moeda(p.tk)), apagar("prov", p, p.tipo + " de " + p.tk)]), "Nenhum provento ainda.", [1, 2]);
  }

  // Le um formulario; devolve null e avisa se algo estiver errado
  function ler(form, nums, opcionais = []) {
    const o = Object.fromEntries(new FormData(form));
    if ("tk" in o) { o.tk = o.tk.trim().toUpperCase(); if (!C.ehBR(o.tk) && !C.ehEUA(o.tk)) return msg("Código inválido. Exemplos: BBAS3, TAEE11, AAPL.", true), null; }
    if ("data" in o && o.data > hoje()) return msg("A data não pode ser no futuro.", true), null;
    for (const k of nums) {
      if (opcionais.includes(k) && !o[k].trim()) { o[k] = 0; continue; }
      o[k] = C.numero(o[k]); if (!(o[k] > 0 || o[k] === 0 && (opcionais.includes(k) || k === "preco" && o.tipo === "recebida"))) return msg("Confira o campo “" + form.elements[k].closest("label").firstChild.textContent.trim() + "”.", true), null;
    }
    return o;
  }
  const aoEnviar = (id, fn) => $(id).addEventListener("submit", e => { e.preventDefault(); fn(e.target); });
  const limpo = form => { const d = form.data?.value; form.reset(); if (d) form.data.value = d; };
  aoEnviar("f-op", async x => { const o = ler(x, ["qtd", "preco", "custos"], ["custos"]); if (o && await trocar({ ...D, ops: [...D.ops, o] }, `${o.tk} registrada.`)) limpo(x); });
  const pintarCats = () => { const x = $("f-gasto"); x.cat.replaceChildren(...catsDe(x.tipo.value === "entrada" ? "entradas" : "gastos").map(c => new Option(c, c))); };
  $("f-gasto").tipo.onchange = pintarCats;
  aoEnviar("f-gasto", async x => {
    const o = ler(x, ["valor"]); if (!o) return; const { tipo, ...g } = o, k = tipo === "entrada" ? "entradas" : "gastos";
    if (await trocar({ ...D, [k]: [...D[k], g] }, `${k === "entradas" ? "Entrada" : "Saída"} de ${din(g.valor)} registrada.`)) { limpo(x); pintarCats(); $("mes").value = g.data.slice(0, 7); desenhar(); }
  });
  // A frase so preenche o formulario certo. Quem grava e o botao Registrar.
  aoEnviar("f-frase", x => {
    const r = C.frase(x.frase.value, hoje()); if (r.erro) return msg(r.erro, true);
    const [id, aba] = { mov: ["f-gasto", "gastos"], op: ["f-op", "carteira"], prov: ["f-prov", "proventos"] }[r.form], y = $(id); y.reset();
    if (r.form === "mov") { y.tipo.value = r.tipo; pintarCats(); }
    for (const k of ["tipo", "data", "tk", "cat", "desc"]) if (k in r) y.elements[k].value = r[k];
    for (const k of ["valor", "qtd", "preco"]) if (k in r) y.elements[k].value = f(r[k], k === "qtd" ? 0 : 2, k === "valor" ? 2 : 8);
    history.replaceState(null, "", "#" + aba); abrir(); x.reset(); const b = y.querySelector("button"); y.scrollIntoView({ block: "center" }); b.focus({ preventScroll: true });
    msg(r.parcelado ? "Parece parcelado: confira se o valor é o que você quer lançar neste mês. Depois, clique em Registrar." : "Preenchi para você. Confira e clique em Registrar: ainda não foi gravado.");
  });
  aoEnviar("f-prov", async x => { const o = ler(x, ["valor"]); if (o && await trocar({ ...D, prov: [...D.prov, o] }, "Provento registrado.")) limpo(x); });
  aoEnviar("f-meta", x => { const o = ler(x, ["meta"], ["meta"]); if (o) trocar({ ...D, meta: o.meta || null }, o.meta ? "Limite salvo." : "Limite removido."); });
  aoEnviar("f-sim", x => {
    const o = ler(x, ["qtd", "preco", "custos"], ["custos"]); if (!o) return; o.data = hoje();
    try {
      const antes = C.carteira(D.ops).posicoes.find(p => p.tk === o.tk), r = C.carteira([...D.ops, o]), dep = r.posicoes.find(p => p.tk === o.tk), md = C.moeda(o.tk), v = o.qtd * o.preco, l = [];
      if (o.tipo === "compra") l.push(card("Você pagaria", din(v + o.custos, md), "Com as taxas"), card("Novo preço médio", din(dep.pm, md), antes ? "Hoje: " + din(antes.pm, md) : "Primeira compra"));
      else { const s = r.vendas.at(-1); l.push(card("Você receberia", din(s.recebido, md), "Já sem as taxas"), card("Resultado da venda", din(s.lucro, md), "Antes do imposto", lado(s.lucro))); }
      l.push(card("Ficaria com", f(dep?.qtd || 0, 0, 8) + " " + o.tk)); $("sim-res").replaceChildren(...l); msg("Simulação pronta. Nada foi comprado, vendido nem registrado.");
    } catch (e) { $("sim-res").replaceChildren(); msg(e.message, true); }
  });

  const contas = {
    juros: ([a, b, c, d]) => { if (d > 100) return "Use até 100 anos."; const r = C.juros(a, b, c, Math.round(d * 12)); return `No fim: ${din(r.final)}. Você colocou ${din(r.colocado)} e rendeu ${din(r.rendeu)}, antes do imposto.`; },
    teto: ([a, b]) => b ? `Preço teto: ${din(C.teto(a, b))}. Acima disso, o dividendo rende menos de ${f(b, 0, 2)}% ao ano.` : null,
    renda: ([a, b]) => b ? `Você precisaria de ${din(C.patrimonio(a, b))} investidos, se o dividendo continuar igual.` : null,
    cdb: ([a, b, c, d]) => { const x = C.liquido(a, b, c), y = C.liquido(a, d, 0); return `CDB: ${f(x)}% ao ano, já sem o imposto. LCI/LCA: ${f(y)}% ao ano. ${Math.abs(x - y) < .005 ? "Rendem o mesmo." : x > y ? "O CDB rende mais." : "A LCI/LCA rende mais."}`; } };
  document.querySelectorAll("[data-calc]").forEach(x => { const go = () => { const v = ["a", "b", "c", "d"].filter(k => x.elements[k]).map(k => C.numero(x.elements[k].value)); x.querySelector("output").textContent = v.some(n => !(n >= 0)) ? "Preencha todos os campos." : contas[x.dataset.calc](v) || "Preencha todos os campos."; }; x.oninput = go; x.onsubmit = e => { e.preventDefault(); go(); }; go(); });

  $("ofx").onchange = async e => {
    const a = e.target.files[0]; if (!a) return; const by = await a.arrayBuffer(); let t; try { t = new TextDecoder("utf-8", { fatal: true }).decode(by); } catch { t = new TextDecoder("windows-1252").decode(by); }
    e.target.value = ""; const l = C.ofx(t), lst = g => g.tipo === "entrada" ? "entradas" : "gastos", chave = g => g.id ? g.id + "|" + g.data + "|" + g.valor : null, tem = { gastos: new Set(D.gastos.map(chave)), entradas: new Set(D.entradas.map(chave)) }, novos = l.filter(g => !g.id || !tem[lst(g)].has(chave(g)));
    if (!l.length) return msg("Não achei lançamentos nesse arquivo. Confira se é um extrato OFX.", true);
    const pega = k => [...D[k], ...novos.filter(g => lst(g) === k).map(g => ({ data: g.data, desc: g.desc.slice(0, 80), cat: "Outros", valor: g.valor, ...(g.id ? { id: g.id } : {}) }))], qt = novos.filter(g => lst(g) === "entradas").length;
    if (await trocar({ ...D, gastos: pega("gastos"), entradas: pega("entradas") }, `Extrato importado. Entradas: ${qt}. Saídas: ${novos.length - qt}. Já estavam aqui: ${l.length - novos.length}. Confira as categorias e apague transferências entre as suas contas e compras de ações, para não contar duas vezes.`) && novos.length) { $("mes").value = novos.map(g => g.data).sort().at(-1).slice(0, 7); desenhar(); }
  };
  $("b-sai").onclick = async () => { if (travado) return; const a = el("a"); a.href = URL.createObjectURL(new Blob([cofre ? await fechar(D, cofre) : JSON.stringify(D, null, 1)], { type: "application/json" })); a.download = `capital-backup-${hoje()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); msg(cofre ? "Backup baixado e protegido com a sua senha de agora." : "Backup baixado SEM senha: quem abrir o arquivo vê tudo. Crie uma senha na aba Segurança."); };
  $("b-entra").onchange = async e => { const a = e.target.files[0]; if (!a) return; try { if (a.size > 2e7) throw 0; let j = JSON.parse(await a.text()); if (ehCofre(j)) { const s = $("b-senha").value; if (!s) { msg("Este backup tem senha. Digite a senha dele no campo acima e escolha o arquivo de novo.", true); e.target.value = ""; return; } try { j = (await abrirCofre(j, s)).d; } catch (x) { msg(x.message, true); e.target.value = ""; return; } $("b-senha").value = ""; } if (!Array.isArray(j?.ops) || !Array.isArray(j?.gastos)) throw 0; const n = limpar(j); if (confirm(`Trocar tudo pelo backup? Ele tem ${n.ops.length} operações, ${n.entradas.length} entradas, ${n.gastos.length} saídas e ${n.prov.length} proventos.`)) { travado = false; await trocar(n, "Backup importado."); } } catch { msg("Esse arquivo não é um backup válido.", true); } e.target.value = ""; };
  $("b-zera").onclick = () => { if (confirm("Apagar TODOS os seus dados deste aparelho? Não dá para desfazer.")) { travado = false; trocar(VAZIO(), "Tudo apagado."); } };

  // ---- senha
  const pintarSenha = () => { $("s-estado").textContent = !podeCifrar ? "Este navegador não permite cifrar os dados nesta página." : cofre ? "🔒 Protegida com senha. Trava sozinha depois de 10 minutos sem uso." : "🔓 Sem senha: quem usar este computador consegue ver os seus dados."; $("s-tit").textContent = cofre ? "Trocar a senha" : "Criar uma senha"; $("s-tem").hidden = !cofre; $("f-senha").querySelector("button").disabled = !podeCifrar; $("b-trava").hidden = !cofre; };
  aoEnviar("f-senha", async x => {
    const s = x.nova.value; if (travado) return msg("Os dados guardados estão com problema. Importe um backup.", true);
    if (s.length < MINIMO) return msg(`Use pelo menos ${MINIMO} caracteres. Uma frase curta é boa e fácil de lembrar.`, true);
    if (/^(.)\1*$|^\d+$/.test(s)) return msg("Só números ou um caractere repetido é fácil de adivinhar. Misture palavras.", true);
    if (s !== x.repete.value) return msg("As duas senhas estão diferentes.", true);
    const antes = cofre, b = x.querySelector("button"); b.disabled = true; msg("Protegendo…");
    try { cofre = await novaChave(s); await gravar(D); await abrirCofre(JSON.parse(localStorage.getItem(CHAVE)), s); x.reset(); msg("Pronto: carteira protegida. Guarde a senha, porque não há como recuperar."); }
    catch (e) { cofre = antes; try { await gravar(D); } catch { } msg("Não consegui proteger: " + e.message, true); }
    b.disabled = false; pintarSenha();
  });
  $("b-tira").onclick = async () => { if (!confirm("Tirar a senha? Os dados voltam a ficar abertos neste aparelho.")) return; const antes = cofre; try { cofre = null; await gravar(D); msg("Senha retirada."); } catch (e) { cofre = antes; msg(e.message, true); } pintarSenha(); };
  const travar = async () => { await fila.catch(() => {}); location.reload(); };
  $("b-trava").onclick = travar;
  let uso = Date.now(); for (const ev of ["pointerdown", "keydown", "wheel"]) addEventListener(ev, () => uso = Date.now(), { passive: true });
  setInterval(() => { if (cofre && Date.now() - uso > PARADO) travar(); }, 5000);
  addEventListener("pageshow", e => { if (e.persisted && cofre) location.reload(); });      // o botão voltar não reabre o que estava travado

  const secoes = [...document.querySelectorAll("[data-aba]")];
  const abrir = () => { const s = secoes.find(x => "#" + x.id === location.hash) || secoes[0]; secoes.forEach(x => x.hidden = x !== s); $("f-frase").hidden = !["resumo", "carteira", "gastos", "proventos"].includes(s.id); document.querySelectorAll("#abas button").forEach((b, i) => secoes[i] === s ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")); };
  $("abas").append(...secoes.map(s => { const b = el("button", s.dataset.aba); b.type = "button"; b.onclick = () => { if (!travado) msg(""); history.replaceState(null, "", "#" + s.id); abrir(); }; return b; }));
  addEventListener("hashchange", abrir);
  pintarCats();
  document.querySelectorAll("input[type=date]").forEach(i => { i.value = i.max = hoje(); i.setAttribute("value", hoje()); });
  $("mes").value = hoje().slice(0, 7); $("mes").onchange = () => { if (!$("mes").value) $("mes").value = hoje().slice(0, 7); desenhar(); };
  addEventListener("storage", e => { if (e.key === CHAVE) location.reload(); });      // mudou em outra janela
  abrir(); desenhar(); pintarSenha();
})();
