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

# A pagina so e aceita com a assinatura do autor; as noticias entram como dados, nunca como programa.
$publica = '<RSAKeyValue><Modulus>y3lWJXYx3bskAXuSZHqlpXghpavTacCZ8SNaD89Bj+Po1YWeFBVf2jpdOmeewZy/tqBl45gz8TxYTM2qad+a+/qSwU9hB08Fg7TQspqDX6HiESxsx9P1jT5DOwyR3jUKdhxUrNgCkgD60GdRr3C6xPjRN0HXfHqyXc1z3CJRW4p3DXEDzC7a6kJAG8gNDLlS9OGKSFcavyhtJG3vbVp9o5UsEYDtcO5a6zMD14txIos0SoLipRbZuXDZfhQS+v8LJ5LEvVn49Tkrisc7ug1Kb4+/8FTANyg+gjOCucI/Q2mpXXJLUGMAgX6jsQ6TKRrTg6KosRh57J1LUdWvX+VMWvglCliY14ljAGFYblyomS8l5JVRGPMES6bOv8MsSxyv/d2EW34l0FhOIo9cd7oznzOH2ldb2cuqv176upt/y8pN9EcrEcHnqL7fd8Ix/8fP+NL9r+1rC9IcHgKs/rRxi8F7P7iBkOwrDIcdFXNnpXgmLnwcUHkT0xLgGE3O2mS1</Modulus><Exponent>AQAB</Exponent></RSAKeyValue>'
$lista = 'index.html', 'carteira.html', 'css/carteira.css', 'js/calculos.js', 'js/carteira.js'
$jornais = '(^|\.)(moneytimes\.com\.br|seudinheiro\.com|globo\.com|exame\.com|investing\.com|cnnbrasil\.com\.br|poder360\.com\.br|ebc\.com\.br|infomoney\.com\.br)$'
$memoria = @{ 'noticias.js' = [Text.Encoding]::UTF8.GetBytes('window.NOTICIAS={"itens":[]};') }; $versao = [long]0      # o que a janela recebe sai da memoria, ja conferido
function DaInternet($n) { $w = New-Object Net.WebClient; try { return ,$w.DownloadData($site + $n + '?' + (Get-Date).Ticks) } finally { $w.Dispose() } }
function DoDisco($n) { return ,[IO.File]::ReadAllBytes((Join-Path $pasta $n)) }
function Gravar($n, $b) { $f = Join-Path $pasta $n; New-Item -ItemType Directory -Force (Split-Path $f) | Out-Null; [IO.File]::WriteAllBytes($f, $b) }
# Devolve 'nova', 'igual' ou 'recusada'; sem internet, da erro
function Conferir($de) {
    $folha = & $de 'versao.json'; $texto = & $de 'versao.json.sig'
    try { $firma = [Convert]::FromBase64String([Text.Encoding]::ASCII.GetString($texto).Trim()) } catch { return 'recusada' }
    $rsa = New-Object Security.Cryptography.RSACryptoServiceProvider; $rsa.PersistKeyInCsp = $false
    try { $rsa.FromXmlString($publica); if (-not $rsa.VerifyData($folha, 'SHA256', $firma)) { return 'recusada' } } finally { $rsa.Dispose() }
    $j = [Text.Encoding]::UTF8.GetString($folha) | ConvertFrom-Json
    if ([long]$j.versao -le $script:versao) { return 'igual' }                          # nunca volta para uma versao velha
    $novos = @{}; $sha = [Security.Cryptography.SHA256]::Create()
    foreach ($n in $lista) {
        $b = & $de $n; if ([BitConverter]::ToString($sha.ComputeHash($b)).Replace('-', '') -ne $j.arquivos.$n) { return 'recusada' }
        $novos[$n] = $b
    }
    foreach ($n in $lista) { $memoria[$n] = $novos[$n] }; $script:versao = [long]$j.versao
    if ($de -eq 'DaInternet') { foreach ($n in $lista) { Gravar $n $novos[$n] }; Gravar 'versao.json' $folha; Gravar 'versao.json.sig' $texto }
    return 'nova'
}
function Noticias($de) {
    try {
        $t = [Text.Encoding]::UTF8.GetString((& $de 'noticias.js')).Trim(); $ini = 'window.NOTICIAS='; if (-not $t.StartsWith($ini)) { return $false }
        $j = $t.Substring($ini.Length).TrimEnd(';') | ConvertFrom-Json; $data = '\A\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ\z'; $u = $null
        $itens = @(foreach ($i in @($j.itens | Select-Object -First 300)) {
            if (($i.f, $i.t, $i.l, $i.d | Where-Object { $_ -isnot [string] }) -or $i.f.Length -gt 40 -or $i.t.Length -gt 400 -or $i.d -notmatch $data) { continue }
            if (-not [Uri]::TryCreate($i.l, 'Absolute', [ref]$u) -or $u.Scheme -ne 'https' -or $u.UserInfo -or -not $u.IsDefaultPort -or $u.Host -notmatch $jornais) { continue }
            [pscustomobject]@{ f = $i.f; t = $i.t; l = $u.AbsoluteUri; d = $i.d }
        })
        if (-not $itens.Count) { return $false }
        $em = if ($j.em -is [string] -and $j.em -match $data) { $j.em } else { '' }
        $b = [Text.Encoding]::UTF8.GetBytes($ini + (ConvertTo-Json ([pscustomobject]@{ em = $em; itens = $itens }) -Compress -Depth 4) + ';')
        $memoria['noticias.js'] = $b; if ($de -eq 'DaInternet') { Gravar 'noticias.js' $b }; return $true
    } catch { return $false }
}
function Janela {
    foreach ($p in ${env:ProgramFiles(x86)}, $env:ProgramFiles) {
        $edge = "$p\Microsoft\Edge\Application\msedge.exe"
        if (Test-Path $edge) { return Start-Process $edge -PassThru -ArgumentList "--app=$url", "--user-data-dir=`"$perfil`"", '--no-first-run', '--no-default-browser-check', '--disable-background-mode', '--disable-extensions', '--window-size=1400,900' }
    }
    Start-Process $url
}

$servidor = New-Object Net.HttpListener; $servidor.Prefixes.Add($url); $servidor.Prefixes.Add($cofre)
try { $servidor.Start() } catch {
    Write-Host 'O Capital Ao Vivo já está aberto.'; if (-not $SemJanela) { Janela | Out-Null }; exit 0
}
try {
    Write-Host ''; Write-Host '  Capital Ao Vivo' -ForegroundColor Yellow; Write-Host '  Buscando a versão mais nova...'
    try { Conferir 'DoDisco' | Out-Null } catch { }; Noticias 'DoDisco' | Out-Null
    $estado = try { Conferir 'DaInternet' } catch { 'falhou' }; $ok = Noticias 'DaInternet'; $ultima = Get-Date
    if ($estado -eq 'recusada') { Write-Host '  A atualização do site não passou na conferência de segurança e foi RECUSADA.' -ForegroundColor Red }
    if (-not $versao -and $estado -eq 'recusada') { exit 1 }
    if (-not $versao) { Write-Host '  Sem internet ou site fora do ar. Na primeira vez, o programa precisa de internet para abrir.' -ForegroundColor Red; exit 1 }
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
            if ($nome -eq 'noticias.js' -and ((Get-Date) - $ultima).TotalMinutes -ge 10) { $ultima = Get-Date; Noticias 'DaInternet' | Out-Null }
            $daCarteira = $nome -match '^(carteira\.html|css/|js/)'; $noCofre = $c.Request.Url.Port -eq $porta + 1; $c.Response.Headers.Add('X-Content-Type-Options', 'nosniff'); $c.Response.Headers.Add('X-Frame-Options', 'DENY'); $c.Response.Headers.Add('Cross-Origin-Resource-Policy', 'same-origin'); $c.Response.Headers.Add('Content-Security-Policy', "frame-ancestors 'none'")
            if ($c.Request.HttpMethod -ne 'GET') { $c.Response.StatusCode = 405 }
            elseif ($memoria.ContainsKey($nome) -and $daCarteira -ne $noCofre) { $c.Response.Redirect($(if ($daCarteira) { $cofre } else { $url }) + $nome) }
            elseif ($memoria.ContainsKey($nome) -or $nome -eq 'capital.ico') {               # so os arquivos da lista saem daqui
                $corpo = if ($nome -eq 'capital.ico') { DoDisco $nome } else { $memoria[$nome] }; $c.Response.ContentType = $tipos[[IO.Path]::GetExtension($nome)]; $c.Response.Headers.Add('Cache-Control', 'no-store')
                $c.Response.ContentLength64 = $corpo.Length; $c.Response.OutputStream.Write($corpo, 0, $corpo.Length)
            } elseif ($nome -like 'blog/*') { $c.Response.Redirect($site + $nome) }
            else { $c.Response.StatusCode = 404 }
        } catch { } finally { try { $c.Response.Close() } catch { } }                      # o navegador desistiu do pedido
    }
} finally { $servidor.Close() }
