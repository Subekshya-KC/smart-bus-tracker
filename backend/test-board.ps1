$base = "http://localhost:5000"

function T($method, $url, $body, $tok) {
  $p = @{ Method = $method; Uri = "$base$url"; ContentType = "application/json"; UseBasicParsing = $true }
  if ($tok)  { $p.Headers = @{ Authorization = "Bearer $tok" } }
  if ($body) { $p.Body = $body }
  try {
    $r = Invoke-WebRequest @p
    "$($r.StatusCode)  $($r.Content)"
  } catch {
    "$([int]$_.Exception.Response.StatusCode)  $($_.ErrorDetails.Message)"
  }
}

$token = (Invoke-RestMethod -Method Post -Uri "$base/api/auth/login" -ContentType "application/json" -Body '{"email":"admin@bustracker.com","password":"password123"}').token
if (-not $token) { "Login failed. Is the server running?"; return }

$sch      = Invoke-RestMethod "$base/api/schedules"
$busId    = $sch[0].busId
$stations = Invoke-RestMethod "$base/api/stations"
$kalanki  = ($stations | Where-Object { $_.name -eq 'Kalanki' }).id
$ratna    = ($stations | Where-Object { $_.name -eq 'Ratnapark' }).id
"bus = $busId, kalanki = $kalanki, ratnapark = $ratna"

"--- A (expect 201)"
T Post "/api/buses/$busId/location" '{"lat":27.7005,"lng":85.3135,"speed":15}' $token

"--- B (expect 200, count >= 1)"
T Get "/api/stations/$kalanki/board"

"--- C (expect 200, count 0)"
T Get "/api/stations/$ratna/board"

"--- D (expect 404)"
T Get "/api/stations/9999/board"