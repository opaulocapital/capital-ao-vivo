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
    const cat = {}; no(d.gastos).forEach(g => cat[g.cat] = (cat[g.cat] || 0) + g.valor);
    return { ...r, gastos: soma(no(d.gastos), g => g.valor), categorias: Object.entries(cat).sort((a, b) => b[1] - a[1]) };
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

  // Extrato OFX do banco: so as saidas viram gasto
  function ofx(texto) {
    const campo = (b, n) => (b.match(new RegExp(`<${n}>([^<\\r\\n]*)`, "i"))?.[1] || "").trim();
    return texto.split(/<STMTTRN>/i).slice(1).map(b => {
      const d = campo(b, "DTPOSTED"), v = campo(b, "TRNAMT"), valor = Number(v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v);
      return { id: campo(b, "FITID"), data: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`, valor, desc: campo(b, "MEMO") || campo(b, "NAME") || "Sem descrição" };
    }).filter(x => /^\d{4}-\d\d-\d\d$/.test(x.data) && x.valor < 0).map(x => ({ ...x, valor: -x.valor }));
  }

  const Calculos = { ehBR, ehEUA, moeda, numero, carteira, mes, juros, teto, patrimonio, liquido, ofx };
  if (typeof module === "object" && module.exports) module.exports = Calculos; else raiz.Calculos = Calculos;
})(this);
