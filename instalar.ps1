# Instala o Capital Ao Vivo no Windows, so para o usuario atual, sem administrador.
#   irm https://raw.githubusercontent.com/opaulocapital/capital-ao-vivo/main/instalar.ps1 | iex
# O que ele faz: baixa os arquivos para %LOCALAPPDATA%\CapitalAoVivo, cria o comando "capital" e um atalho.
# Para remover tudo: capital desinstalar
& {
    $ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    $fonte = 'https://raw.githubusercontent.com/opaulocapital/capital-ao-vivo/main/'
    $pasta = Join-Path $env:LOCALAPPDATA 'CapitalAoVivo'
    $comandos = Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps'      # pasta do usuario que ja vem no PATH do Windows
    try {
        Write-Host ''; Write-Host '  Capital Ao Vivo' -ForegroundColor Yellow; Write-Host '  Baixando...'
        $novo = Join-Path $pasta 'novo'; New-Item -ItemType Directory -Force $novo | Out-Null
        # Confere o SHA-256: arquivo cortado ou trocado no caminho nao e instalado
        $lista = @(@('capital.ps1', 'D7BE9DF2C6CC20C194AE614C231E1C7DDAD53FC6A37930D3D3F402C460ABF807'), @('capital.ico', '144E9E4F7B12355821872AFFC7A2341393CB6695F61CFEC4FE50A886572D2497'))
        foreach ($a in $lista) {
            Invoke-WebRequest ($fonte + 'windows/' + $a[0]) -OutFile (Join-Path $novo $a[0]) -UseBasicParsing -TimeoutSec 60
            if ((Get-FileHash (Join-Path $novo $a[0]) -Algorithm SHA256).Hash -ne $a[1]) { throw "O arquivo $($a[0]) nao confere com o original. Nada foi instalado. Tente de novo em 10 minutos." }
        }
        foreach ($a in $lista) { Move-Item (Join-Path $novo $a[0]) (Join-Path $pasta $a[0]) -Force }
        Remove-Item $novo -Force

        $cmd = Join-Path $comandos 'capital.cmd'
        if ((Test-Path $cmd) -and -not ((Get-Content $cmd -Raw) -match 'CapitalAoVivo')) { throw 'Ja existe outro comando chamado "capital" neste computador.' }
        New-Item -ItemType Directory -Force $comandos | Out-Null
        [IO.File]::WriteAllText($cmd, "@(goto) 2>nul & powershell -NoProfile -ExecutionPolicy RemoteSigned -File `"%LOCALAPPDATA%\CapitalAoVivo\capital.ps1`" %*`r`n", [Text.Encoding]::ASCII)

        $w = New-Object -ComObject WScript.Shell
        foreach ($d in [Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs')) {
            $l = $w.CreateShortcut((Join-Path $d 'Capital Ao Vivo.lnk'))
            $l.TargetPath = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
            $l.Arguments = "-NoProfile -ExecutionPolicy RemoteSigned -File `"$pasta\capital.ps1`""; $l.WorkingDirectory = $pasta
            $l.IconLocation = "$pasta\capital.ico"; $l.WindowStyle = 7; $l.Save()                      # 7 = janela minimizada
        }
        Write-Host '  Instalado!' -ForegroundColor Green
        Write-Host '  Para abrir, digite  capital  no CMD ou no PowerShell, ou use o atalho na area de trabalho.'
        Write-Host '  Para remover:  capital desinstalar'; Write-Host ''
    } catch {
        Write-Host "  Nao consegui instalar: $($_.Exception.Message)" -ForegroundColor Red
    }
}
