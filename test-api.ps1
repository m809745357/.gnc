$uri = 'https://api.minimaxi.com/anthropic/v1/messages'
$body = '{"model":"MiniMax-M2.5","messages":[{"role":"user","content":[{"type":"text","text":"hello"}]}],"max_tokens":100}'
$headers = @{
  'Authorization' = 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJHcm91cE5hbWUiOiLmsojnm4rpo54iLCJVc2VyTmFtZSI6IuayiOebiumjniIsIkFjY291bnQiOiIiLCJTdWJqZWN0SUQiOiIxOTk4NjAxMDU2NDIxOTQ2MDY1IiwiUGhvbmUiOiIxODM2NzgzMTk4MCIsIkdyb3VwSUQiOiIxOTk4NjAxMDU2NDEzNTU3NDU3IiwiUGFnZU5hbWUiOiIiLCJNYWlsIjoiIiwiQ3JlYXRlVGltZSI6IjIwMjUtMTItMTEgMTA6MjU6MTMiLCJUb2tlblR5cGUiOjQsImlzcyI6Im1pbmltYXgifQ.H-AqyDIqu3iHZt7lNwnvQnGAje5uLP4H5m7UQ1ABE-ZH7ws04VujSAPXnhcD95HChiT2zoLaLdXfnnudDikDTH_Nx6AXsw7K1f5-VQ_KdNYL1YXGt19Tkyp-X9PWMv10fMQW0_qw6MOpRpVOZWvzeAouwwbNOFRgyw0mRs5WXZHc-eD0mSmQ2EAaaKjGEzMwgt8Wq9awZHI81CwaYwPBpotgnfZEv54PBxB4wswB8nyrZZ7s7mfJZG3IjURMtaho3Ve0N1rR7mZeX3OiBU6lv9CknJ0nZ5DbmGAOZ4GdmOROH90DdiXfzOd48YjDM4Vm67fbavTCc-HAW-zroColXw'
  'Content-Type' = 'application/json'
  'anthropic-version' = '2023-06-01'
}

Write-Host "Testing API without beta parameter..."
try {
  $response = Invoke-RestMethod -Uri $uri -Method POST -Body $body -Headers $headers -ErrorAction Stop
  Write-Host "SUCCESS: API returned response"
} catch {
  Write-Host "ERROR: $($_.Exception.Message)"
  if ($_.ErrorDetails) {
    Write-Host "Details: $($_.ErrorDetails.Message)"
  }
}

Write-Host "`nTesting API WITH beta parameter..."
$uriWithBeta = 'https://api.minimaxi.com/anthropic/v1/messages?beta=true'
try {
  $response = Invoke-RestMethod -Uri $uriWithBeta -Method POST -Body $body -Headers $headers -ErrorAction Stop
  Write-Host "SUCCESS: API returned response"
} catch {
  Write-Host "ERROR: $($_.Exception.Message)"
  if ($_.ErrorDetails) {
    Write-Host "Details: $($_.ErrorDetails.Message)"
  }
}
