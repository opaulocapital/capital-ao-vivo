// Contas da Minha Carteira. Sem tela e sem rede: so recebe numeros e devolve numeros (testado em testes/calculos.test.js).
(function (raiz) {
  "use strict";
  const ehBR = tk => /^[A-Z0-9]{4}\d{1,2}$/.test(tk), ehEUA = tk => /^[A-Z]{1,5}(\.[A-Z])?$/.test(tk);
  const moeda = tk => ehBR(tk) ? "BRL" : "USD";
  const soma = (l, f) => l.reduce((t, x) => t + f(x), 0);

  // "1.234,56", "1234.56" e "1.500" (mil e quinhentos), como se escreve no Brasil
  function numero(t) {
    t = String(t ?? "").replace(/[R$US\s%]/g, "");
    if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
    return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
  }

  // Preco medio: a compra entra com os custos; a venda nao muda o preco medio.
  // tipo: "compra", "venda" ou "recebida" (bonificacao e desdobramento: acoes novas, com o custo informado pela empresa ou zero)
  function carteira(ops) {
    const pos = {}, vendas = [];
    const ordem = { recebida: 0, compra: 1, venda: 2 };
    [...ops].sort((a, b) => a.data.localeCompare(b.data) || ordem[a.tipo] - ordem[b.tipo]).forEach(o => {
      const p = pos[o.tk] ??= { tk: o.tk, moeda: moeda(o.tk), qtd: 0, custo: 0 };
      if (o.tipo === "venda") {
        if (o.qtd > p.qtd + 1e-9) throw new Error(`Em ${o.data.split("-").reverse().join("/")} você tinha ${+p.qtd.toFixed(8)} ${o.tk}, menos do que a venda de ${o.qtd}.`);
        const pm = p.custo / p.qtd, recebido = o.qtd * o.preco - o.custos;
        vendas.push({ data: o.data, tk: o.tk, moeda: p.moeda, recebido, lucro: recebido - o.qtd * pm });
        p.qtd -= o.qtd; p.custo -= o.qtd * pm;
        if (p.qtd < 1e-9) p.qtd = p.custo = 0;
      } else { p.qtd += o.qtd; p.custo += o.qtd * o.preco + o.custos; }
    });
    return { posicoes: Object.values(pos).filter(p => p.qtd > 0).map(p => ({ ...p, pm: p.custo / p.qtd })), vendas };
  }

  // Tudo o que aconteceu num mes ("2026-12"). Real e dolar nunca sao somados.
  function mes(d, am) {
    const no = l => l.filter(x => x.data.startsWith(am)), r = {}, v = carteira(d.ops.filter(o => o.data.slice(0, 7) <= am)).vendas;
    for (const m of ["BRL", "USD"]) r[m] = {
      compras: soma(no(d.ops).filter(o => o.tipo === "compra" && moeda(o.tk) === m), o => o.qtd * o.preco + o.custos),
      vendas: soma(no(v).filter(x => x.moeda === m), x => x.recebido), lucro: soma(no(v).filter(x => x.moeda === m), x => x.lucro),
      proventos: soma(no(d.prov).filter(p => moeda(p.tk) === m), p => p.valor) };
    const entradas = soma(no(d.entradas || []), g => g.valor), gastos = soma(no(d.gastos), g => g.valor);
    const cat = {}; no(d.gastos).forEach(g => cat[g.cat] = (cat[g.cat] || 0) + g.valor);
    return { ...r, entradas, gastos, saldo: entradas - gastos, categorias: Object.entries(cat).sort((a, b) => b[1] - a[1]) };
  }

  // Aporte no fim de cada mes; taxa anual convertida para a mensal equivalente
  function juros(inicial, aporte, taxaAno, meses) {
    const i = Math.pow(1 + taxaAno / 100, 1 / 12) - 1; let v = inicial;
    for (let n = 0; n < meses; n++) v = v * (1 + i) + aporte;
    return { final: v, colocado: inicial + aporte * meses, rendeu: v - inicial - aporte * meses };
  }
  const teto = (dividendo, dy) => dividendo / (dy / 100);
  const patrimonio = (rendaMes, dy) => rendaMes * 12 / (dy / 100);
  const liquido = (cdi, pct, ir) => cdi * pct / 100 * (1 - ir / 100);

  // Extrato OFX do banco: valor negativo e saida, positivo e entrada
  function ofx(texto) {
    const campo = (b, n) => (b.match(new RegExp(`<${n}>([^<\\r\\n]*)`, "i"))?.[1] || "").trim();
    return texto.split(/<STMTTRN>/i).slice(1).map(b => {
      const d = campo(b, "DTPOSTED"), v = campo(b, "TRNAMT"), valor = Number(v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v);
      return { id: campo(b, "FITID"), data: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`, valor, desc: campo(b, "MEMO") || campo(b, "NAME") || "Sem descrição" };
    }).filter(x => /^\d{4}-\d\d-\d\d$/.test(x.data) && isFinite(x.valor) && x.valor !== 0).map(x => ({ ...x, tipo: x.valor < 0 ? "saida" : "entrada", valor: Math.abs(x.valor) }));
  }

  // ---- Lancamento por frase: "gastei 45 reais no mercado ontem". Nunca adivinha: na duvida, devolve { erro }.
  const CATS = ["Mercado", "Casa", "Contas", "Transporte", "Saúde", "Educação", "Lazer", "Compras", "Família", "Outros"];
  const CATS_ENTRADA = ["Salário", "Vendas", "Serviços", "Aluguel", "Reembolso", "Presente", "Outros"];
  const lista = t => t.split(" "), semAcento = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const PISTAS = Object.entries({
    Mercado: "mercado supermercado mercadinho feira acougue padaria hortifruti atacadao assai carne pao verdura fruta frutas",
    Casa: "aluguel condominio movel moveis reforma diarista faxina geladeira sofa",
    Contas: "luz energia agua internet telefone celular conta contas boleto iptu imposto fatura gas",
    Transporte: "abasteci gasolina etanol diesel combustivel posto uber taxi onibus passagem estacionamento pedagio oficina pneu pneus ipva mecanico",
    Saúde: "farmacia remedio remedios medico dentista consulta exame exames hospital academia",
    Educação: "curso faculdade livro livros escola mensalidade pos material",
    Lazer: "cinema show viagem hotel bar restaurante lanche pizza hamburguer ifood netflix spotify almoco jantar cerveja churrasco sorvete cafe",
    Compras: "roupa roupas sapato sapatos tenis camisa camisas calca calcas shopping shopee amazon presente loja",
    Família: "filho filha mae pai esposa marido irmao irma avo" }).map(([c, l]) => [c, lista(l)]);
  const PISTAS_ENTRADA = Object.entries({ Salário: "salario pagamento ferias decimo adiantamento", Vendas: "vendi venda vendas", Serviços: "servico servicos frete diaria freela trabalho", Aluguel: "aluguel arrendamento", Reembolso: "reembolso devolveu devolucao estorno", Presente: "presente" }).map(([c, l]) => [c, lista(l)]);
  const SAIU = lista("gastei gasto gastamos paguei pago pagamos comprei compramos mandei transferi enviei saiu saida emprestei doei"), ENTROU = lista("recebi recebemos recebido recebida ganhei vendi vendemos entrou entrada caiu depositaram depositou devolveu devolveram"), ENTROU_NOME = lista("salario reembolso estorno adiantamento");
  const SOLTAS = lista("eu gastei gasto paguei pago comprei mandei transferi enviei recebi recebido ganhei entrou entrada saiu saida caiu lanca lancar anota anotar registra registrar foi foram deu hoje um uma uns umas o a os as de do da dos das no na nos nas com em por para pra pro e que valor reais real");
  const NUMEROS = Object.fromEntries("um:1 uma:1 dois:2 duas:2 tres:3 quatro:4 cinco:5 seis:6 sete:7 oito:8 nove:9 dez:10 onze:11 doze:12 treze:13 quatorze:14 catorze:14 quinze:15 dezesseis:16 dezessete:17 dezoito:18 dezenove:19 vinte:20 trinta:30 quarenta:40 cinquenta:50 sessenta:60 setenta:70 oitenta:80 noventa:90 cem:100 cento:100 duzentos:200 duzentas:200 trezentos:300 trezentas:300 quatrocentos:400 quinhentos:500 seiscentos:600 setecentos:700 oitocentos:800 novecentos:900".split(" ").map(x => { const [a, b] = x.split(":"); return [a, +b]; }));
  const MESES = lista("janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro"), SEMANA = lista("domingo segunda terca quarta quinta sexta sabado");
  const REAL = /^(reais|real|contos?|pilas?)$/, DOLAR = /^(dolar|dolares|us\$|usd|euros?)$/, MEDIDA = /^(x|vez|vezes|parcelas?|horas?|h|kg|quilos?|gramas?|litros?|unidades?|dias?|mes|meses|anos?|pessoas|%|km|cabecas?)$/;
  const iso = (a, m, d) => { const x = new Date(Date.UTC(a, m - 1, d)); return x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? x.toISOString().slice(0, 10) : null; };

  // Tira a data das palavras (marca em "usada") e devolve "aaaa-mm-dd", null se nao houver, ou { erro }
  function dataDaFrase(p, usada, hoje) {
    const [A, M, D] = hoje.split("-").map(Number), volta = n => new Date(Date.UTC(A, M - 1, D - n)).toISOString().slice(0, 10), acha = [], ruim = { erro: "Essa data não existe. Confira e tente de novo." };
    const usar = (i, n) => { for (let k = i; k < i + n; k++) usada[k] = true; };
    const semAno = (d, m) => { const x = iso(A, m, d); return x && x > hoje ? iso(A - 1, m, d) : x || iso(A - 1, m, d); };
    for (let i = 0; i < p.length; i++) {
      let m;
      if (usada[i]) continue;
      if (p[i] === "hoje") { usar(i, 1); acha.push(hoje); }
      else if (p[i] === "ontem") { usar(i, 1); acha.push(volta(1)); }
      else if (p[i] === "anteontem") { usar(i, 1); acha.push(volta(2)); }
      else if (p[i] === "amanha") return { erro: "A data não pode ser no futuro." };
      else if (m = p[i].match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/)) {
        const x = m[3] ? iso(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]) : semAno(+m[1], +m[2]);
        if (!x) return ruim; usar(p[i - 1] === "dia" ? i - 1 : i, p[i - 1] === "dia" ? 2 : 1); acha.push(x);
      } else if (/^\d{1,2}$/.test(p[i]) && p[i + 1] === "de" && MESES.includes(p[i + 2])) {
        const ano = p[i + 3] === "de" && /^20\d\d$/.test(p[i + 4]), x = ano ? iso(+p[i + 4], MESES.indexOf(p[i + 2]) + 1, +p[i]) : semAno(+p[i], MESES.indexOf(p[i + 2]) + 1);
        if (!x) return ruim; if (p[i - 1] === "dia") usada[i - 1] = true; usar(i, ano ? 5 : 3); acha.push(x);
      } else if (p[i] === "dia" && (/^\d{1,2}$/.test(p[i + 1]) || /^(primeiro|1[ºo°])$/.test(p[i + 1])) && !(p[i + 2] === "de" && MESES.includes(p[i + 3]))) {
        const d = parseInt(p[i + 1]) || 1, x = d <= D ? iso(A, M, d) : M === 1 ? iso(A - 1, 12, d) : iso(A, M - 1, d);
        if (!x) return ruim; usar(i, 2); acha.push(x);
      } else {
        const s = SEMANA.indexOf(p[i].replace(/-feira$/, "")), f = p[i].endsWith("-feira") || p[i + 1] === "feira", pas = p[i + (p[i + 1] === "feira" ? 2 : 1)] === "passada" || p[i + 1] === "passado";
        if (s >= 0 && (f || pas || i === 0 || i === p.length - 1 || /^(na|no|nesta|neste|nessa|nesse)$/.test(p[i - 1] || ""))) {
          usar(i, 1 + (p[i + 1] === "feira") + pas); acha.push(volta((new Date(Date.UTC(A, M - 1, D)).getUTCDay() - s + 7) % 7 || 7));
        }
      }
    }
    if (new Set(acha).size > 1) return { erro: "Achei mais de uma data. Escreva uma só." };
    if (acha[0] > hoje) return { erro: "A data não pode ser no futuro." };
    return acha[0] || null;
  }

  // Um numero a partir da palavra i, em algarismos ou por extenso: { v, fim } ou null
  function lerNumero(p, i) {
    let v, k = i;
    if (/^\d/.test(p[i] || "")) { v = numero(p[i]); if (isNaN(v)) return null; k++; if (p[k] === "mil") { v *= 1000; k++; } else return { v, fim: k }; }
    else {
      if (!(p[i] in NUMEROS) && p[i] !== "mil") return null;
      if (p[i] === "uma" || p[i] === "um" && p[i + 1] !== "real" && !(p[i + 1] === "e" && p[i + 2] in NUMEROS)) return null;
      v = 0; if (p[i] === "mil") { v = 1000; k++; }
    }
    let c = 0, mil = v >= 1000; const inicio = k;
    for (;;) {
      const j = p[k] === "e" && k > i ? k + 1 : k, w = p[j];
      if (w === "mil" && !mil && c) { v += c * 1000; c = 0; mil = true; k = j + 1; continue; }
      if (w === "meio" && j > k && (c || mil)) { v += mil && !c ? 500 : c + .5; return { v, fim: j + 1 }; }
      if (mil && !c && /^\d{1,3}$/.test(w || "") && k > i) { v += +w; return { v, fim: j + 1 }; }
      const n = Object.hasOwn(NUMEROS, w || "") ? NUMEROS[w] : 0;
      if (!n || !(n >= 100 ? c === 0 : n >= 10 ? c % 100 === 0 : c % 10 === 0 && (c % 100 === 0 || c % 100 >= 20))) break;
      c += n; k = j + 1;
    }
    return k === inicio && !mil ? null : { v: v + c, fim: k };
  }

  // Todos os valores da frase: { v, ini, fim, real, dolar, medida }
  function valores(p, usada) {
    const l = [], medida = k => !usada[k] && MEDIDA.test(p[k] || "");
    for (let i = 0; i < p.length; i++) {
      const cif = p[i] === "r$" || p[i] === "us$", n = !usada[i] && lerNumero(p, cif ? i + 1 : i); if (!n) continue;
      const x = { v: n.v, ini: i, fim: n.fim, real: p[i] === "r$", dolar: p[i] === "us$", medida: false };
      if (p[x.fim] === "centavos") { x.v /= 100; x.real = true; x.fim++; }
      else {
        if (REAL.test(p[x.fim] || "")) { x.real = true; x.fim++; } else if (DOLAR.test(p[x.fim] || "")) { x.dolar = true; x.fim++; } else if (medida(x.fim)) x.medida = true;
        const c = !x.medida && Number.isInteger(x.v) && /^(e|com)$/.test(p[x.fim] || "") && !usada[x.fim + 1] && lerNumero(p, x.fim + 1);      // "45 reais e 90", "vinte e cinco e cinquenta"
        if (c && Number.isInteger(c.v) && c.v < 100 && (p[c.fim] === "centavos" || c.v >= 10 && !medida(c.fim) && !REAL.test(p[c.fim] || ""))) { x.v += c.v / 100; x.fim = c.fim; if (p[x.fim] === "centavos") { x.real = true; x.fim++; } }
        if (!x.real && REAL.test(p[x.fim] || "")) { x.real = true; x.fim++; }
      }
      x.v = Number(x.v.toPrecision(13)); l.push(x); i = x.fim - 1;
    }
    return l;
  }

  function frase(texto, hoje) {
    const o = String(texto ?? "").slice(0, 200).replace(/(r\$|us\$)\s*/gi, " $1 ").replace(/(\d)(reais|real|mil|x|kg)(?![a-zà-ú])/gi, "$1 $2").replace(/(^|\s)[-–−+](?=\d)/g, "$1").trim().split(/\s+/).map(t => t.replace(/^["'“”(]+|["'“”).,;:!?]+$/g, "")).filter(Boolean);
    const p = o.map(semAcento), usada = p.map(() => false), tem = (...l) => l.some(w => p.includes(w)); if (!p.length) return { erro: "Escreva o que aconteceu. Exemplo: gastei 45 reais no mercado." };
    const data = dataDaFrase(p, usada, hoje); if (data?.erro) return data; const quando = data || hoje;

    // acoes e proventos
    const compra = tem("comprei", "compra", "compramos"), venda = tem("vendi", "venda", "vendemos"), renda = p.some(w => /^(dividendos?|jcp|juros|rendimentos?|proventos?)$/.test(w)), acoes = tem("acao", "acoes", "cota", "cotas");
    for (let i = 0; i + 1 < p.length; i++) if (/^[A-Z]{4}$/.test(o[i]) && /^(3|4|5|6|11|3[2-59])$/.test(p[i + 1]) && (compra || venda || renda) && !REAL.test(p[i + 2] || "")) { o[i] += p[i + 1]; p[i] = semAcento(o[i]); o.splice(i + 1, 1); p.splice(i + 1, 1); usada.splice(i + 1, 1); }      // "BBAS 3" do ditado
    const tks = o.map((t, i) => /^[a-z][a-z0-9]{3}\d{1,2}$/i.test(t) || (acoes || renda) && /^[A-Z]{1,5}(\.[A-Z])?$/.test(t) && !/^(JCP|PIX|EU|A|E|O|R)$/.test(t) && /[a-z]/.test(texto) ? i : -1).filter(i => i >= 0);
    if (tks.length > 1) return { erro: "Achei mais de um código de ação. Lance um por vez." };
    if (tks.length) {
      const tk = o[tks[0]].toUpperCase(); usada[tks[0]] = true; const l = valores(p, usada).filter(x => !x.medida);
      if (tem("bonificacao", "desdobramento", "bonificadas")) return { erro: "Para bonificação ou desdobramento, use o formulário da aba Carteira." };
      if (renda || !compra && !venda && tem("recebi", "caiu", "entrou")) {
        if (acoes && !renda) return { erro: "Para ações recebidas, use o formulário da aba Carteira." };
        const r = l.filter(x => x.real || x.dolar), v = l.length === 1 ? l[0] : r.length === 1 ? r[0] : null; if (!v?.v) return { erro: `Quanto caiu na conta? Exemplo: recebi 35 reais de dividendo da ${tk}.` };
        if (v.real && moeda(tk) === "USD" || v.dolar && moeda(tk) === "BRL") return { erro: `${tk} é lançada em ${moeda(tk) === "USD" ? "dólar" : "real"}.` };
        return { form: "prov", data: quando, tk, tipo: tem("jcp", "juros") ? "JCP" : p.some(w => /^rendimento/.test(w)) ? "Rendimento" : "Dividendo", valor: v.v };
      }
      if (compra === venda) return { erro: `Você comprou, vendeu ou recebeu dividendo de ${tk}? Exemplo: comprei 100 ${tk} a 20 reais.` };
      const pr = l.filter(x => x.real || x.dolar || /^(a|por)$/.test(p[x.ini - 1] || "")), q = l.filter(x => !pr.includes(x));
      if (pr.length !== 1 || q.length !== 1 || !pr[0].v || !q[0].v) return { erro: `Diga a quantidade e o preço de cada uma. Exemplo: ${compra ? "comprei" : "vendi"} 100 ${tk} a 20 reais.` };
      if (pr[0].real && moeda(tk) === "USD" || pr[0].dolar && moeda(tk) === "BRL") return { erro: `${tk} é lançada em ${moeda(tk) === "USD" ? "dólar" : "real"}.` };
      return { form: "op", data: quando, tk, tipo: compra ? "compra" : "venda", qtd: q[0].v, preco: tem("total", "tudo") ? pr[0].v / q[0].v : pr[0].v };
    }

    // entradas e saidas
    const l = valores(p, usada), livres = l.filter(x => !x.medida), reais = livres.filter(x => x.real), x = reais.length ? (reais.length === 1 ? reais[0] : null) : livres.length === 1 ? livres[0] : null;
    if (livres.some(y => y.dolar)) return { erro: "Aqui o lançamento é em reais. Converta o valor antes." };
    if (!x) return { erro: livres.length ? "Achei mais de um número. Lance um valor por vez e escreva “reais” depois dele." : "Não achei o valor. Exemplo: gastei 45 reais no mercado." };
    if (!(x.v > 0)) return { erro: "O valor precisa ser maior que zero." };
    const me = p.some((w, i) => w === "me" && /^(pagou|pagaram|mandou|mandaram|devolveu|devolveram|deu|deram|transferiu|enviou)$/.test(p[i + 1] || "")), verbo = p.find(w => SAIU.includes(w) || ENTROU.includes(w));
    const entrada = me || (verbo ? ENTROU.includes(verbo) || p.includes("recebido") : p.some(w => ENTROU_NOME.includes(w)));
    const cat = p.map((w, i) => usada[i] ? null : (entrada ? PISTAS_ENTRADA : PISTAS).find(([, s]) => s.includes(w))?.[0]).find(Boolean) || "Outros";
    for (let i = x.ini; i < x.fim; i++) usada[i] = true;
    // o que sobrou vira a descricao, sem as palavras de ligacao nas pontas e em volta do que saiu
    let r = o.map((t, i) => ({ t, w: p[i], i })).filter(y => !usada[y.i]);
    r = r.filter((y, k) => !(/^(de|do|da|em|no|na|por|e|a|com|deu|foi)$/.test(y.w) && (k + 1 === r.length || r[k + 1].i !== y.i + 1)));
    while (r.length && SOLTAS.includes(r[0].w)) r.shift(); while (r.length && SOLTAS.includes(r.at(-1).w)) r.pop();
    const d = r.map(y => y.t).join(" ").slice(0, 80) || (cat !== "Outros" ? cat : entrada ? "Entrada" : "Saída");
    return { form: "mov", tipo: entrada ? "entrada" : "saida", data: quando, valor: x.v, cat, desc: d[0].toUpperCase() + d.slice(1), parcelado: l.some(y => y.medida && /^(x|vez|vezes|parcelas?)$/.test(p[y.fim])) };
  }

  const Calculos = { ehBR, ehEUA, moeda, numero, carteira, mes, juros, teto, patrimonio, liquido, ofx, frase, CATS, CATS_ENTRADA };
  if (typeof module === "object" && module.exports) module.exports = Calculos; else raiz.Calculos = Calculos;
})(this);
