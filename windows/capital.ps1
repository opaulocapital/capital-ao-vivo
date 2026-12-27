# Capital Ao Vivo no Windows: serve a pagina so neste computador (localhost) e abre numa janela propria.
#   capital              abre
#   capital desinstalar  remove tudo o que o instalador criou, inclusive os dados da carteira
param([string]$Acao = '', [switch]$SemJanela, [switch]$Sim)
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$site = 'https://opaulocapital.github.io/capital-ao-vivo/'; $porta = 5510; $url = "http://localhost:$porta/"
$cofre = "http://localhost:$($porta + 1)/"      # a carteira fica em outro endereco: os scripts da TradingView nao alcancam os dados dela
$pasta = $PSScriptRoot; $perfil = Join-Path $pasta 'janela'

if ($Acao -eq 'desinstalar') {
    if ((Split-Path $pasta -Leaf) -ne 'CapitalAoVivo') { Write-Host 'Esta não é a pasta instalada. Nada foi apagado.'; exit 1 }
    if (Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like "*$perfil*" }) { Write-Host 'O programa está aberto (ou acabou de fechar). Feche a janela, espere alguns segundos e tente de novo. Nada foi apagado.' -ForegroundColor Yellow; exit 1 }
    if (-not $Sim -and (Read-Host 'Isto apaga também a sua carteira e os seus gastos. Já fez backup? Digite SIM para apagar tudo') -ne 'SIM') { Write-Host 'Nada foi apagado.'; exit 0 }
    foreach ($d in [Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs')) { Remove-Item (Join-Path $d 'Capital Ao Vivo.lnk') -ErrorAction SilentlyContinue }
    try { Remove-Item $pasta -Recurse -Force } catch { Write-Host 'Feche a janela do Capital Ao Vivo e tente de novo.' -ForegroundColor Yellow; exit 1 }
    Remove-Item (Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps\capital.cmd') -ErrorAction SilentlyContinue
    Write-Host 'Capital Ao Vivo removido.' -ForegroundColor Green
    exit 0
}
if ($Acao) { Write-Host 'Use:  capital   ou   capital desinstalar'; exit 1 }

# Arquivos da pagina e um trecho que cada um precisa ter: so troca os guardados se todos vieram inteiros
$paginas = [ordered]@{ 'index.html' = '</html>'; 'noticias.js' = 'NOTICIAS'; 'carteira.html' = '</html>'; 'css/carteira.css' = 'footer{'; 'js/calculos.js' = 'raiz.Calculos'; 'js/carteira.js' = 'desenhar();' }
function Baixar($nomes) {
    try {
        foreach ($n in $nomes) {
            $tmp = Join-Path $pasta "$n.tmp"; New-Item -ItemType Directory -Force (Split-Path $tmp) | Out-Null
            Invoke-WebRequest ($site + $n) -OutFile $tmp -UseBasicParsing -TimeoutSec 15
            if (-not ([IO.File]::ReadAllText($tmp).Contains($paginas[$n]))) { return $false }
        }
        foreach ($n in $nomes) { Move-Item (Join-Path $pasta "$n.tmp") (Join-Path $pasta $n) -Force }
        return $true
    } catch { return $false }
}
function Janela {
    foreach ($p in ${env:ProgramFiles(x86)}, $env:ProgramFiles) {
        $edge = "$p\Microsoft\Edge\Application\msedge.exe"
        if (Test-Path $edge) { return Start-Process $edge -PassThru -ArgumentList "--app=$url", "--user-data-dir=`"$perfil`"", '--no-first-run', '--no-default-browser-check', '--disable-background-mode', '--window-size=1400,900' }
    }
    Start-Process $url
}

$servidor = New-Object Net.HttpListener; $servidor.Prefixes.Add($url); $servidor.Prefixes.Add($cofre)
try { $servidor.Start() } catch {
    Write-Host 'O Capital Ao Vivo já está aberto.'; if (-not $SemJanela) { Janela | Out-Null }; exit 0
}
try {
    Write-Host ''; Write-Host '  Capital Ao Vivo' -ForegroundColor Yellow; Write-Host '  Buscando a versão mais nova...'
    $ok = Baixar @($paginas.Keys); $ultima = Get-Date
    if (-not $ok -and -not (Test-Path (Join-Path $pasta 'index.html'))) { Write-Host '  Sem internet ou site fora do ar. Na primeira vez, o programa precisa de internet para abrir.' -ForegroundColor Red; exit 1 }
    if ($ok) { Write-Host "  Atualizado às $($ultima.ToString('HH:mm'))." -ForegroundColor Green }
    else { Write-Host '  Sem internet ou site fora do ar: NÃO atualizou. As notícias são as da última vez.' -ForegroundColor Red }
    Write-Host "  Rodando em $url"; Write-Host '  Para fechar, feche a janela do programa ou aperte Ctrl+C aqui.'; Write-Host ''
    $j = if ($SemJanela) { $null } else { Janela }
    $tipos = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.ico' = 'image/x-icon' }
    $pedido = $servidor.GetContextAsync()
    while ($true) {
        if (-not $pedido.Wait(500)) { if ($j -and $j.HasExited) { break }; continue }      # fechou a janela: termina
        $c = $pedido.Result; $pedido = $servidor.GetContextAsync()
        try {
            $nome = $c.Request.Url.AbsolutePath.TrimStart('/'); if (-not $nome) { $nome = 'index.html' }; if ($nome -eq 'favicon.ico') { $nome = 'capital.ico' }
            if ($nome -eq 'noticias.js' -and ((Get-Date) - $ultima).TotalMinutes -ge 10) { $ultima = Get-Date; Baixar @('noticias.js') | Out-Null }
            $daCarteira = $nome -match '^(carteira\.html|css/|js/)'; $noCofre = $c.Request.Url.Port -eq $porta + 1; $c.Response.Headers.Add('X-Content-Type-Options', 'nosniff'); $c.Response.Headers.Add('X-Frame-Options', 'DENY')
            if ($c.Request.HttpMethod -ne 'GET') { $c.Response.StatusCode = 405 }
            elseif ($paginas.Contains($nome) -and $daCarteira -ne $noCofre) { $c.Response.Redirect($(if ($daCarteira) { $cofre } else { $url }) + $nome) }
            elseif ($paginas.Contains($nome) -or $nome -eq 'capital.ico') {               # so os arquivos da lista saem daqui
                $corpo = [IO.File]::ReadAllBytes((Join-Path $pasta $nome)); $c.Response.ContentType = $tipos[[IO.Path]::GetExtension($nome)]; $c.Response.Headers.Add('Cache-Control', 'no-store')
                $c.Response.ContentLength64 = $corpo.Length; $c.Response.OutputStream.Write($corpo, 0, $corpo.Length)
            } elseif ($nome -like 'blog/*') { $c.Response.Redirect($site + $nome) }
            else { $c.Response.StatusCode = 404 }
        } catch { } finally { try { $c.Response.Close() } catch { } }                      # o navegador desistiu do pedido
    }
} finally { $servidor.Close() }
