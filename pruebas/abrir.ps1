# Abre el .exe ya creado y comprueba que sigue en marcha y no escribe errores.
$ErrorActionPreference = 'Stop'
$exe = Get-ChildItem dist/Bichitos-*.exe | Select-Object -First 1
"{0}  {1:N0} MB" -f $exe.Name, ($exe.Length / 1MB)
$p = Start-Process $exe.FullName -PassThru -RedirectStandardOutput salida.txt -RedirectStandardError errores.txt
Start-Sleep 40
$run = @(Get-Process Bichitos -ErrorAction SilentlyContinue)
"procesos: $($run.Count)"; "ventanas: $(($run | Where-Object MainWindowTitle | ForEach-Object MainWindowTitle) -join ', ')"
Get-Content salida.txt, errores.txt | Select-Object -Last 20
if ($run.Count -lt 2) { throw 'La app no sigue abierta' }
if (Select-String -Path errores.txt -Pattern 'desactivada|Sin lectura|Uncaught|Error:' -Quiet) { throw 'La app muestra errores' }
$run | Stop-Process -Force
