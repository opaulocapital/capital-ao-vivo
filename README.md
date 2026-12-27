# Capital Ao Vivo

Painel gratuito do mercado, em português: Ibovespa, S&P 500, Nasdaq, dólar, ações brasileiras e americanas, notícias, agenda econômica e calculadora de dividendos.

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
| `capital desinstalar` | Remove o programa, o comando e os atalhos |

### O que o instalador faz

- Baixa os arquivos deste projeto para `%LOCALAPPDATA%\CapitalAoVivo`.
- Cria o comando `capital` e os atalhos na área de trabalho e no menu Iniciar.
- Não inicia junto com o Windows, não muda configurações do sistema e não coleta dados.

Antes de rodar, você pode ler o código: [instalar.ps1](instalar.ps1) e [windows/capital.ps1](windows/capital.ps1).

O painel precisa de internet. A página fica disponível só no seu computador, em `http://localhost:5510/`.

## Fontes

- Cotações, gráficos e agenda: widgets da [TradingView](https://br.tradingview.com/). Algumas cotações podem ter atraso de até 15 minutos.
- Notícias: título e link do site de origem, indicado em cada uma.

## Aviso

Conteúdo educativo, não é recomendação de investimento.

Projeto de [Paulo Henrique | Dividendos (@opaulocapital)](https://instagram.com/opaulocapital).
