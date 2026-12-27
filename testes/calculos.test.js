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
a.strictEqual(x.length, 2); a.deepStrictEqual(x[0], { id: "A1", data: "2026-12-05", valor: 45.9, desc: "PADARIA" }); perto(x[1].valor, 1234.5);
console.log("Todas as contas conferem.");
