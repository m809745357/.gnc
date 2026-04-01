param(
    [string]$Title,
    [string]$Message,
    [string]$Workspace
)

$burntToastAvailable = $false
try {
    Import-Module BurntToast -ErrorAction Stop
    $burntToastAvailable = $true
} catch {}

if ($burntToastAvailable) {
    New-BurntToastNotification -Text $Title, $Workspace, $Message
} else {
    Add-Type -AssemblyName System.Windows.Forms
    [System.Windows.Forms.MessageBox]::Show(
        "$Workspace`n$Message",
        $Title,
        'OK',
        'Information'
    ) | Out-Null
}