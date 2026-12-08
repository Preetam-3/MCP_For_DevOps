# Run on Windows with PowerShell 7. kubectl is stubbed, so no cluster is contacted.
$ErrorActionPreference = "Stop"
$repo = (Resolve-Path (Join-Path $PSScriptRoot "../..")).Path
$fixture = Join-Path ([IO.Path]::GetTempPath()) ("mcp-windows-test-" + [Guid]::NewGuid())
$originalLocation = Get-Location
$global:bindingDeleted = $false

function kubectl {
    $global:LASTEXITCODE = 0
    $command = $args -join " "
    switch -Wildcard ($command) {
        "*config view*cluster.server*" { "https://127.0.0.1:6443" }
        "*config view*certificate-authority-data*" { "Q0E=" }
        "*create namespace*" { "kind: Namespace" }
        "*apply -f -*" { $null = @($input) }
        "*get clusterrolebinding*" { "demo" }
        "*delete clusterrolebinding*" { $global:bindingDeleted = $true }
        "*create token*" { "fake.test.token" }
        default { throw "Unexpected kubectl invocation $command" }
    }
}

try {
    New-Item -ItemType Directory -Path (Join-Path $fixture "scripts") | Out-Null
    Copy-Item (Join-Path $repo "scripts/setup.ps1") (Join-Path $fixture "scripts/setup.ps1")
    Copy-Item (Join-Path $repo "rbac.yaml"), (Join-Path $repo "rbac-cluster.yaml") $fixture
    $config = Join-Path $fixture "mcp.kubeconfig"
    Set-Content -LiteralPath $config -Value "stale credential fixture"
    & (Join-Path $fixture "scripts/setup.ps1") -Namespace demo -Context synthetic -Yes
    if (-not $global:bindingDeleted) { throw "Setup left the cluster-wide binding in place." }
    if ((Get-Content -LiteralPath $config -Raw) -notmatch "fake[.]test[.]token") { throw "Missing token." }
    $acl = Get-Acl -LiteralPath $config
    $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User
    $allowed = $acl.GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier]) |
        Where-Object { $_.AccessControlType -eq "Allow" }
    if (-not $acl.AreAccessRulesProtected -or @($allowed).Count -eq 0 -or
        ($allowed | Where-Object { $_.IdentityReference -ne $sid })) {
        throw "Kubeconfig permissions are not restricted to the current user."
    }
} finally {
    Set-Location $originalLocation
    if (Test-Path $fixture) { Remove-Item -LiteralPath $fixture -Recurse -Force }
}
