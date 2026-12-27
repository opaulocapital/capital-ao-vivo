# Capital Ao Vivo

Painel gratuito do mercado, em português: Ibovespa, S&P 500, Nasdaq, dólar, ações brasileiras e americanas, notícias, agenda econômica e calculadora de dividendos. Inclui a **Minha Carteira**, para acompanhar gastos do mês e compras de ações.

**Abrir no navegador:** https://opaulocapital.github.io/capital-ao-vivo/

## Instalar no Windows

Funciona no Windows 10 e 11, sem administrador.

**No PowerShell:**

```powershell
irm https://raw.githubusercontent.com/opaulocapital/capital-ao-vivo/main/instalar.ps1 | iex
```

**No CMD:**

```bat
powershell -NoProfile -Command "irm https://raw.githubusercontent.com/opaulocapital/capital-ao-vivo/main/instalar.ps1 | iex"
```

Depois, digite `capital` no CMD ou no PowerShell, ou use o atalho da área de trabalho.

| Comando | O que faz |
|---|---|
| `capital` | Abre o painel numa janela própria |
| `capital desinstalar` | Remove o programa, o comando, os atalhos e os dados da Minha Carteira (faça backup antes) |

### O que o instalador faz

- Baixa os arquivos deste projeto para `%LOCALAPPDATA%\CapitalAoVivo`.
- Cria o comando `capital` e os atalhos na área de trabalho e no menu Iniciar.
- Confere o código SHA-256 dos arquivos do programa e não instala se algum estiver diferente.
- Não inicia junto com o Windows, não muda configurações do sistema e não coleta dados.

Antes de rodar, você pode ler o código: [instalar.ps1](instalar.ps1) e [windows/capital.ps1](windows/capital.ps1).

O painel precisa de internet. A página fica disponível só no seu computador, em `http://localhost:5510/`.

## Minha Carteira

- **Gastos do mês:** por categoria, com limite. Dá para digitar ou importar o extrato do banco em OFX.
- **Carteira:** compras e vendas, preço médio com taxas, resultado e proventos. Real e dólar ficam separados.
- **Simulador e calculadoras:** juros compostos, preço teto, renda com dividendos e preço médio.
- **Backup:** baixa e restaura um arquivo com seus dados.

É só controle e simulação: não envia ordens para a bolsa, não movimenta dinheiro e não se conecta ao banco. O preço atual de cada ação é digitado por você.

Os dados ficam só no seu aparelho, sem criptografia, e a página é impedida de enviar dados pela internet. Para dados reais, prefira a versão instalada: nela a carteira roda separada do painel, em `http://localhost:5511/`. Não é um antivírus: mantenha o do seu computador ligado.

As contas ficam em [js/calculos.js](js/calculos.js). Para testar: `node testes/calculos.test.js`.

## Fontes

- Cotações, gráficos e agenda: widgets da [TradingView](https://br.tradingview.com/). Algumas cotações podem ter atraso de até 15 minutos.
- Notícias: título e link do site de origem, indicado em cada uma.

## Aviso

Conteúdo educativo, não é recomendação de investimento.

Projeto de [Paulo Henrique | Dividendos (@opaulocapital)](https://instagram.com/opaulocapital).
