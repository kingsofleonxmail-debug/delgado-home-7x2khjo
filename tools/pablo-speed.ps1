# Times Pablo (Ollama) on a doorbell-sized picture, twice. Run on the gaming PC.
ollama ps
Add-Type -AssemblyName System.Drawing
$b = New-Object System.Drawing.Bitmap 768, 576
[System.Drawing.Graphics]::FromImage($b).Clear([System.Drawing.Color]::Gray)
$m = New-Object IO.MemoryStream
$b.Save($m, [System.Drawing.Imaging.ImageFormat]::Jpeg)
$body = @{ model = 'gemma4:26b'; stream = $false; think = $false; keep_alive = -1
  options = @{ num_predict = 60 }
  messages = @(@{ role = 'user'; content = 'Describe this picture in one short sentence.'; images = @([Convert]::ToBase64String($m.ToArray())) }) } | ConvertTo-Json -Depth 5
foreach ($i in 1..2) {
  $t = Measure-Command { $r = Invoke-RestMethod http://localhost:11434/api/chat -Method Post -Body $body -ContentType 'application/json' }
  "Run $i : $([int]$t.TotalSeconds) s - $($r.message.content)"
}
