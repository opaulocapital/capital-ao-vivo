// node testes/calculos.test.js
const a = require("assert"), C = require("../js/calculos.js");
const perto = (x, y) => a.ok(Math.abs(x - y) < 0.005, `${x} deveria ser ${y}`);
const op = (data, tipo, tk, qtd, preco, custos = 0) => ({ data, tipo, tk, qtd, preco, custos });

a.strictEqual(C.numero("1.234,56"), 1234.56); a.strictEqual(C.numero("1.500"), 1500); a.strictEqual(C.numero("10.5"), 10.5); a.strictEqual(C.numero("R$ 20"), 20);
a.ok(isNaN(C.numero("abc"))); a.ok(isNaN(C.numero("")));
a.strictEqual(C.moeda("BBAS3"), "BRL"); a.strictEqual(C.moeda("TAEE11"), "BRL"); a.strictEqual(C.moeda("AAPL"), "USD"); a.ok(C.ehEUA("BRK.B"));

// 100 a 20 + 100 a 30 + 10 de custos = 5010 / 200 = 25,05; vende 50 a 40: lucro 50*(40-25,05) = 747,50
const ops = [op("2026-01-10", "compra", "BBAS3", 100, 20, 5), op("2026-02-10", "compra", "BBAS3", 100, 30, 5), op("2026-03-10", "venda", "BBAS3", 50, 40)];
let r = C.carteira(ops); perto(r.posicoes[0].pm, 25.05); a.strictEqual(r.posicoes[0].qtd, 150); perto(r.vendas[0].lucro, 747.5);
// desdobramento 1:2: recebe 150 sem custo, o preco medio cai pela metade
r = C.carteira([...ops, op("2026-04-01", "recebida", "BBAS3", 150, 0)]); perto(r.posicoes[0].pm, 12.525);
a.throws(() => C.carteira([...ops, op("2026-05-01", "venda", "BBAS3", 151, 10)]), /menos do que/);
a.strictEqual(C.carteira([op("2026-01-01", "compra", "VOO", 0.1, 500), op("2026-01-02", "compra", "VOO", 0.2, 500), op("2026-01-03", "venda", "VOO", 0.3, 600)]).posicoes.length, 0);

const m = C.mes({ ops: [...ops, op("2026-03-05", "compra", "AAPL", 0.5, 200)], prov: [{ data: "2026-03-20", tk: "BBAS3", valor: 30 }], gastos: [{ data: "2026-03-01", cat: "Casa", valor: 100 }, { data: "2026-03-02", cat: "Mercado", valor: 250.5 }, { data: "2026-04-02", cat: "Casa", valor: 9 }] }, "2026-03");
perto(m.USD.compras, 100); perto(m.BRL.compras, 0); perto(m.BRL.vendas, 2000); perto(m.BRL.proventos, 30); perto(m.gastos, 350.5); a.strictEqual(m.categorias[0][0], "Mercado");

perto(C.juros(1000, 0, 10, 12).final, 1100); perto(C.juros(0, 100, 0, 12).final, 1200); perto(C.teto(1.2, 6), 20); perto(C.patrimonio(1000, 8), 150000); perto(C.liquido(10, 110, 20), 8.8);

const x = C.ofx("<OFX><STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261205120000[-3:BRT]<TRNAMT>-45.90<FITID>A1<MEMO>PADARIA</STMTTRN>\n<STMTTRN><DTPOSTED>20261206<TRNAMT>1000.00<FITID>A2<MEMO>PIX RECEBIDO</STMTTRN><STMTTRN><DTPOSTED>20261207</DTPOSTED><TRNAMT>-1.234,50</TRNAMT><FITID>A3</FITID><NAME>LOJA</NAME></STMTTRN>");
a.strictEqual(x.length, 3); a.deepStrictEqual(x[0], { id: "A1", data: "2026-12-05", valor: 45.9, desc: "PADARIA", tipo: "saida" }); a.strictEqual(x[1].tipo, "entrada"); perto(x[2].valor, 1234.5);
const s = C.mes({ ops: [], prov: [], entradas: [{ data: "2026-03-01", valor: 1000 }], gastos: [{ data: "2026-03-02", cat: "Casa", valor: 350.5 }] }, "2026-03"); perto(s.saldo, 649.5);

// frases (hoje = domingo, 27/12/2026)
const H = "2026-12-27", mov = (t, tipo, valor, cat, desc, data = H, h = H) => { const { parcelado, form, ...r } = C.frase(t, h); a.deepStrictEqual({ t, ...r }, { t, tipo, data, valor, cat, desc }); };
mov("gastei 45 no mercado", "saida", 45, "Mercado", "Mercado");
mov("Gastei R$ 45,90 no mercado ontem.", "saida", 45.9, "Mercado", "Mercado", "2026-12-26");
mov("gastei quarenta e cinco reais e noventa centavos na farmácia", "saida", 45.9, "Saúde", "Farmácia");
mov("45 reais e 90 de gasolina", "saida", 45.9, "Transporte", "Gasolina");
mov("vinte e cinco e cinquenta na padaria", "saida", 25.5, "Mercado", "Padaria");
mov("paguei mil duzentos e trinta reais de aluguel dia 5", "saida", 1230, "Casa", "Aluguel", "2026-12-05");
mov("paguei 2 mil e 500 de faculdade", "saida", 2500, "Educação", "Faculdade");
mov("paguei dois mil e quinhentos reais no sofá", "saida", 2500, "Casa", "Sofá");
mov("comprei um tênis por 1.299,90", "saida", 1299.9, "Compras", "Tênis");
mov("comprei 2 pizzas por 80 reais", "saida", 80, "Outros", "2 pizzas");
mov("50 centavos de bala", "saida", 0.5, "Outros", "Bala");
mov("um real de café", "saida", 1, "Lazer", "Café");
mov("conta de luz 210,35 dia 30", "saida", 210.35, "Contas", "Conta de luz", "2026-11-30");
mov("uber 18,50 na sexta-feira", "saida", 18.5, "Transporte", "Uber", "2026-12-25");
mov("dentista 300 em 10/12", "saida", 300, "Saúde", "Dentista", "2026-12-10");
mov("almoço 40 reais 3 de janeiro", "saida", 40, "Lazer", "Almoço", "2026-01-03");
mov("recebi 200 da venda da bicicleta", "entrada", 200, "Vendas", "Venda da bicicleta");
mov("o João me pagou 150 reais", "entrada", 150, "Outros", "João me pagou");
mov("mandei 50 reais de pix pro João", "saida", 50, "Outros", "Pix pro João");
mov("pix recebido de 80 reais", "entrada", 80, "Outros", "Pix");
mov("paguei o salário da diarista 180 reais", "saida", 180, "Casa", "Salário da diarista");
mov("vendi um bezerro por três mil reais", "entrada", 3000, "Vendas", "Vendi um bezerro");
mov("mercado 45 reais segunda", "saida", 45, "Mercado", "Mercado", "2026-12-21");
mov("mercado -45", "saida", 45, "Mercado", "Mercado");
mov("mercado 45 dia 31", "saida", 45, "Mercado", "Mercado", "2026-12-31", "2027-01-05");
a.strictEqual(C.frase("tênis 300 reais em 3x", H).parcelado, true); a.strictEqual(C.frase("tênis 300 reais em 3x", H).valor, 300);
const erra = (t, re) => a.match(C.frase(t, H).erro || "SEM ERRO: " + JSON.stringify(C.frase(t, H)), re);
erra("", /Escreva/); erra("gastei no mercado", /Não achei o valor/); erra("gastei 45 no mercado e 30 na farmácia", /mais de um número/); erra("gastei 45 reais no mercado e 30 reais na farmácia", /mais de um número/);
erra("mercado 45 amanhã", /futuro/); erra("mercado 45 em 31/12/2026", /futuro/); erra("mercado 45 em 31/02", /não existe/); erra("gastei 20 dólares", /em reais/); erra("gastei 0 reais", /maior que zero/); erra("mercado 45 ontem 10/12", /mais de uma data/);
a.deepStrictEqual(C.frase("comprei 100 BBAS3 a 27,50", H), { form: "op", data: H, tk: "BBAS3", tipo: "compra", qtd: 100, preco: 27.5 });
a.deepStrictEqual(C.frase("vendi cinquenta taee11 a trinta e oito reais ontem", H), { form: "op", data: "2026-12-26", tk: "TAEE11", tipo: "venda", qtd: 50, preco: 38 });
a.strictEqual(C.frase("comprei 100 BBAS 3 a 27 reais e 50", H).preco, 27.5); a.strictEqual(C.frase("comprei 2 ações da AAPL a 230 dólares", H).tk, "AAPL"); a.strictEqual(C.frase("comprei 100 BBAS3 por 2750 no total", H).preco, 27.5);
a.deepStrictEqual(C.frase("recebi 35,20 de dividendo da TAEE11", H), { form: "prov", data: H, tk: "TAEE11", tipo: "Dividendo", valor: 35.2 }); a.strictEqual(C.frase("caiu 12 reais de JCP do ITUB4", H).tipo, "JCP");
erra("comprei BBAS3 a 27", /quantidade/); erra("comprei 100 BBAS3 e ITUB4 a 20", /mais de um código/); erra("BBAS3 100", /comprou, vendeu/); erra("recebi 100 ações de bonificação da BBAS3", /formulário/); erra("comprei 2 ações da AAPL a 230 reais", /dólar/);
for (const t of ["constructor 5 toString", "<img src=x onerror=alert(1)> 45", "e e e mil e", "r$", "9".repeat(300), "um um um", "de 5 de", "__proto__ 10 reais", "mil mil mil"]) C.frase(t, H);
console.log("Todas as contas conferem.");
