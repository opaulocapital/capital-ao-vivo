# Capital Ao Vivo

Painel gratuito, em português, para acompanhar a bolsa e cuidar do próprio dinheiro num lugar só.

**Abrir no navegador:** https://opaulocapital.github.io/capital-ao-vivo/

## Para que serve

Quem começa a investir costuma abrir vários sites para ver a cotação, ler a notícia e anotar os gastos, e quase tudo vem cheio de termos difíceis. O Capital Ao Vivo junta isso numa página só, com explicação simples.

A finalidade é **educação financeira**: ajudar a entender o mercado, os dividendos e o próprio orçamento. Não vende nada, não pede cadastro e não recomenda investimento.

É para quem está começando na bolsa, para quem investe pensando em dividendos e para quem quer controlar entradas e saídas sem entregar os dados a um aplicativo.

## O que tem

| Parte | O que faz |
|---|---|
| Mercado ao vivo | Ibovespa, S&P 500, Nasdaq, dólar, ações brasileiras e americanas e mapa do mercado |
| Pregões | Mostra se as bolsas estão abertas ou fechadas agora |
| Notícias | Títulos de vários sites, com o link para a matéria original |
| Agenda econômica | Próximos eventos e o que cada um significa |
| Quanto rende | Calculadora de dividendos |
| Minha Carteira | Entradas, saídas, ações, proventos e simulações, só no seu aparelho |
| Blog | Textos com as contas explicadas |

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
- A cada abertura, confere a assinatura digital da página. Se ela não for do autor, a atualização é recusada.
- Não inicia junto com o Windows, não muda configurações do sistema e não coleta dados.

Antes de rodar, você pode ler o código: [instalar.ps1](instalar.ps1) e [windows/capital.ps1](windows/capital.ps1).

O painel precisa de internet. A página fica disponível só no seu computador, em `http://localhost:5510/`.

## Minha Carteira

- **Entradas e saídas:** por categoria, com saldo do mês e limite. Dá para digitar ou importar o extrato do banco em OFX.
- **Carteira:** compras e vendas, preço médio com taxas, resultado e proventos. Real e dólar ficam separados.
- **Simulador e calculadoras:** juros compostos, preço teto, renda com dividendos e preço médio.
- **Lançar por frase:** escreva ou dite "gastei 45 reais no mercado ontem". O programa preenche, você confere e grava.
- **Segurança:** senha opcional, com criptografia.
- **Backup:** baixa e restaura um arquivo com seus dados.

É só controle e simulação: não envia ordens para a bolsa, não movimenta dinheiro e não se conecta ao banco. O preço atual de cada ação é digitado por você.

Os dados ficam só no seu aparelho, e a página é impedida de enviar dados pela internet. Crie uma senha na aba Segurança para guardá-los cifrados (AES-256-GCM, com chave PBKDF2 de 600 mil voltas). Sem a senha não há como recuperar os dados. Se você já tinha lançamentos antes de criar a senha, cópias antigas podem continuar por um tempo nos arquivos internos do navegador. Para dados reais, prefira a versão instalada: nela a carteira roda separada do painel, em `http://localhost:5511/`. Não é um antivírus: mantenha o do seu computador ligado.

## Segurança e privacidade

- **Sem cadastro e sem servidor de dados:** o que você lança na carteira não sai do seu aparelho.
- **Atualização assinada:** a versão instalada só aceita páginas com a assinatura digital do autor.
- **Gráficos isolados:** os widgets da TradingView rodam separados e não enxergam a sua carteira.
- **Notícias filtradas:** só entram links dos sites conhecidos, e o conteúdo é tratado como texto.
- **Ditado por voz:** quem ouve é o teclado do seu aparelho (Apple, Google ou Microsoft), não este projeto.

Nenhum programa é 100% seguro. Se achar uma falha, avise pela aba [Issues](https://github.com/opaulocapital/capital-ao-vivo/issues), sem colocar dados pessoais.

## Como funciona

Feito com HTML, CSS e JavaScript, sem bibliotecas. Um script em Python busca as notícias, e o GitHub Actions publica a página perto de cada meia hora.

| Arquivo | Função |
|---|---|
| `index.html` | Painel do mercado |
| `carteira.html`, `js/carteira.js` | Tela da Minha Carteira |
| `js/calculos.js` | Contas e leitura das frases |
| `noticias.py` | Busca as notícias |
| `windows/`, `instalar.ps1` | Versão para Windows |
| `versao.json`, `versao.json.sig` | Códigos dos arquivos e assinatura do autor |

Para testar as contas: `node testes/calculos.test.js`.

## Fontes

- Cotações, gráficos e agenda: widgets da [TradingView](https://br.tradingview.com/). Algumas cotações podem ter atraso de até 15 minutos.
- Notícias: título e link do site de origem, indicado em cada uma.

## Aviso

Conteúdo educativo, não é recomendação de investimento.

Projeto de [Paulo Henrique | Dividendos (@opaulocapital)](https://instagram.com/opaulocapital).
