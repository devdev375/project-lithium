$ErrorActionPreference = 'Stop'

$root = Resolve-Path $PSScriptRoot
$launcher = Join-Path $root 'src/Core.Launcher'
$hosting = Join-Path $root 'src/Core.Launcher.Hosting'

function Replace-Required([string]$Path, [string]$Old, [string]$New) {
    $content = Get-Content -LiteralPath $Path -Raw
    if (-not $content.Contains($Old)) {
        throw "Expected branding token was not found in $Path : $Old"
    }
    Set-Content -LiteralPath $Path -Value $content.Replace($Old, $New) -NoNewline -Encoding utf8
}

# App identity and visible labels.
Replace-Required (Join-Path $launcher 'Core.Launcher.csproj') '<AssemblyName>CoreLauncher</AssemblyName>' '<AssemblyName>ProjectLithium</AssemblyName>'
Replace-Required (Join-Path $launcher 'App.xaml.cs') 'Local\Core-Launcher' 'Local\Project-Lithium-Launcher'
Replace-Required (Join-Path $launcher 'App.xaml.cs') '"Core Launcher"' '"Project Lithium"'
Replace-Required (Join-Path $launcher 'MainWindow.xaml') 'Title="Core Launcher"' 'Title="Project Lithium"'
Replace-Required (Join-Path $launcher 'MainWindow.xaml') '<TextBlock Text="CORE"' '<TextBlock Text="LITHIUM"'

# Lithium purple/blue palette, retaining the dark neutral surfaces and status colors.
$themePath = Join-Path $launcher 'Theme.xaml'
$theme = Get-Content -LiteralPath $themePath -Raw
$theme = $theme.Replace('<Color x:Key="AccentColor">#4C8DFF</Color>', '<Color x:Key="AccentColor">#8B5CF6</Color>')
$theme = $theme.Replace('<Color x:Key="AccentHoverColor">#6AA0FF</Color>', '<Color x:Key="AccentHoverColor">#A78BFA</Color>')
$theme = $theme.Replace('<Color x:Key="AccentPressedColor">#3B78E7</Color>', '<Color x:Key="AccentPressedColor">#6D28D9</Color>')
$theme = $theme.Replace('<SolidColorBrush x:Key="AccentSoftBrush" Color="#264C8DFF" />', '<SolidColorBrush x:Key="AccentSoftBrush" Color="#338B5CF6" />')
Set-Content -LiteralPath $themePath -Value $theme -NoNewline -Encoding utf8

# Point the in-app community links at Project Lithium.
$vmPath = Join-Path $launcher 'MainViewModel.cs'
$vm = Get-Content -LiteralPath $vmPath -Raw
$vm = $vm.Replace('https://github.com/PongooDev/Core-Launcher', 'https://github.com/devdev375/project-lithium')
$vm = $vm.Replace('https://discord.gg/auzEaKs7AS', 'https://discord.gg/f4TzJAPUef')
Set-Content -LiteralPath $vmPath -Value $vm -NoNewline -Encoding utf8

# Replace visible Core Launcher wording in the UI without changing namespaces or protocol identifiers.
Get-ChildItem $launcher -Recurse -File | Where-Object { $_.Extension -in '.xaml', '.cs' } | ForEach-Object {
    $p = $_.FullName
    $s = Get-Content -LiteralPath $p -Raw
    $s2 = $s.Replace('Core Launcher', 'Project Lithium')
    if ($s2 -ne $s) { Set-Content -LiteralPath $p -Value $s2 -NoNewline -Encoding utf8 }
}

Write-Host 'Project Lithium branding patch applied.'
