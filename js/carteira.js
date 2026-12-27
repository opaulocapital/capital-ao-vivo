// Tela da Minha Carteira. Os dados ficam no localStorage deste navegador e nunca saem daqui.
(() => {
  "use strict";
  const C = Calculos, CHAVE = "capital.carteira.v1", $ = id => document.getElementById(id);
  const CATS = ["Mercado", "Casa", "Contas", "Transporte", "Saúde", "Educação", "Lazer", "Compras", "Família", "Outros"];
  const VAZIO = () => ({ ops: [], prov: [], gastos: [], precos: {}, meta: null });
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
    d.gastos = l("gastos").filter(x => data(x) && n(x.valor)).map(({ data, desc, cat, valor, id }) => ({ data, desc: String(desc).slice(0, 80), cat: CATS.includes(cat) ? cat : "Outros", valor, ...(id ? { id: String(id) } : {}) }));
    for (const [t, p] of Object.entries(j?.precos || {})) if (tk({ tk: t }) && n(p?.v)) d.precos[t] = { v: p.v, em: String(p.em) };
    d.meta = n(j?.meta) ? j.meta : null; C.carteira(d.ops); return d;
  }
  let D = VAZIO(), travado = false;
  try { const t = localStorage.getItem(CHAVE); if (t) D = limpar(JSON.parse(t)); }
  catch (e) { travado = true; msg("Não consegui ler os dados guardados. Nada será gravado por cima. Importe um backup para continuar.", true); }

  // So troca os dados se as contas fecharem e se o navegador conseguir guardar
  function trocar(novo, texto) {
    try {
      if (travado) throw new Error("Os dados guardados estão com problema. Importe um backup.");
      C.carteira(novo.ops); localStorage.setItem(CHAVE, JSON.stringify(novo)); D = novo; msg(texto); desenhar(); return true;
    } catch (e) { msg(e.name === "QuotaExceededError" ? "O navegador não tem mais espaço para guardar." : e.message, true); return false; }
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
    $("res-cards").replaceChildren(card("Gastos", din(m.gastos), sobra == null ? "" : sobra >= 0 ? `Faltam ${din(sobra)} para o limite` : `Passou ${din(-sobra)} do limite`, sobra < 0 ? "cai" : ""),
      card("Compras de ações", dois(m, "compras"), "Com taxas"), card("Proventos recebidos", dois(m, "proventos")), card("Vendas de ações", dois(m, "vendas"), m.BRL.vendas || m.USD.vendas ? "Resultado: " + dois(m, "lucro") : ""));
    const maior = m.categorias[0]?.[1] || 1;
    $("res-cat").replaceChildren(...(m.categorias.length ? m.categorias.map(([n, v]) => { const l = el("div", null, "barra"), t = el("div"), i = el("i"); i.style.width = v / maior * 100 + "%"; t.append(i); l.append(el("span", n), t, el("b", din(v))); return l; }) : [el("p", "Nenhum gasto neste mês.", "nota")]));
    const [a, b] = am.split("-").map(Number), ms = [...Array(6)].map((_, i) => { const d = new Date(a, b - 1 - i, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; });
    tabela("res-meses", ["Mês", "Gastos", "Compras de ações", "Proventos"], ms.map(x => { const r = C.mes(D, x); return [x.slice(5) + "/" + x.slice(0, 4), din(r.gastos), dois(r, "compras"), dois(r, "proventos")]; }));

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

    const g = recentes(D.gastos.filter(x => x.data.startsWith(am))); $("g-tit").textContent = `Lançamentos de ${am.slice(5)}/${am.slice(0, 4)}: ${din(m.gastos)}`;
    tabela("g-lista", ["Data", "Descrição", "Categoria", "Valor", ""], g.map(x => {
      const s = el("select"); CATS.forEach(c => s.append(new Option(c, c, false, c === x.cat))); s.setAttribute("aria-label", "Categoria de " + x.desc); s.onchange = () => trocar({ ...D, gastos: D.gastos.map(y => y === x ? { ...x, cat: s.value } : y) }, "Categoria trocada.");
      return [dia(x.data), x.desc, s, din(x.valor), apagar("gastos", x, x.desc)]; }), "Nenhum gasto neste mês.", [1, 2]);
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
  aoEnviar("f-op", x => { const o = ler(x, ["qtd", "preco", "custos"], ["custos"]); if (o && trocar({ ...D, ops: [...D.ops, o] }, `${o.tk} registrada.`)) limpo(x); });
  aoEnviar("f-gasto", x => { const o = ler(x, ["valor"]); if (o && trocar({ ...D, gastos: [...D.gastos, o] }, "Gasto registrado.")) limpo(x); });
  aoEnviar("f-prov", x => { const o = ler(x, ["valor"]); if (o && trocar({ ...D, prov: [...D.prov, o] }, "Provento registrado.")) limpo(x); });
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
    e.target.value = ""; const l = C.ofx(t), chave = g => g.id ? g.id + "|" + g.data + "|" + g.valor : null, tem = new Set(D.gastos.map(chave)), novos = l.filter(g => !g.id || !tem.has(chave(g)));
    if (!l.length) return msg("Não achei saídas nesse arquivo. Confira se é um extrato OFX.", true);
    if (trocar({ ...D, gastos: [...D.gastos, ...novos.map(g => ({ data: g.data, desc: g.desc.slice(0, 80), cat: "Outros", valor: g.valor, ...(g.id ? { id: g.id } : {}) }))] }, `Gastos importados: ${novos.length}. Já estavam aqui: ${l.length - novos.length}. Confira as categorias e apague transferências e compras de ações, para não contar duas vezes.`) && novos.length) { $("mes").value = novos.map(g => g.data).sort().at(-1).slice(0, 7); desenhar(); }
  };
  $("b-sai").onclick = () => { const a = el("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(D, null, 1)], { type: "application/json" })); a.download = `capital-backup-${hoje()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); msg("Backup baixado."); };
  $("b-entra").onchange = async e => { const a = e.target.files[0]; if (!a) return; try { const j = JSON.parse(await a.text()); if (!Array.isArray(j?.ops) || !Array.isArray(j?.gastos)) throw 0; const n = limpar(j); if (confirm(`Trocar tudo pelo backup? Ele tem ${n.ops.length} operações, ${n.gastos.length} gastos e ${n.prov.length} proventos.`)) { travado = false; trocar(n, "Backup importado."); } } catch { msg("Esse arquivo não é um backup válido.", true); } e.target.value = ""; };
  $("b-zera").onclick = () => { if (confirm("Apagar TODOS os seus dados deste aparelho? Não dá para desfazer.")) { travado = false; trocar(VAZIO(), "Tudo apagado."); } };

  const secoes = [...document.querySelectorAll("[data-aba]")];
  const abrir = () => { const s = secoes.find(x => "#" + x.id === location.hash) || secoes[0]; secoes.forEach(x => x.hidden = x !== s); document.querySelectorAll("#abas button").forEach((b, i) => secoes[i] === s ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")); };
  $("abas").append(...secoes.map(s => { const b = el("button", s.dataset.aba); b.type = "button"; b.onclick = () => { if (!travado) msg(""); history.replaceState(null, "", "#" + s.id); abrir(); }; return b; }));
  addEventListener("hashchange", abrir);
  CATS.forEach(c => $("f-gasto").cat.append(new Option(c, c)));
  document.querySelectorAll("input[type=date]").forEach(i => { i.value = i.max = hoje(); i.setAttribute("value", hoje()); });
  $("mes").value = hoje().slice(0, 7); $("mes").onchange = () => { if (!$("mes").value) $("mes").value = hoje().slice(0, 7); desenhar(); };
  addEventListener("storage", e => { if (e.key === CHAVE) location.reload(); });      // mudou em outra janela
  abrir(); desenhar();
})();
