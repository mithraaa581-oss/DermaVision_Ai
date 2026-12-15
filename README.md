# DermaVisionAI — Face Scan & Private Skincare Dashboard

This prototype uses MediaPipe Face Landmarker in the browser to track a
478-point face mesh and guide a three-angle scan: front, left, and right. The
face model is served locally; the MediaPipe WebAssembly runtime is loaded from
jsDelivr the first time the page opens.

After the front view is captured, the server looks for compact, bump-like
structures (shape, size, and local colour relief) and returns detected /
not-detected findings with a confidence percentage and bump count for pimples,
white heads, black heads, and the overall acne pattern. It also compares shine
in the T-zone with shine on the cheeks to label skin texture as oily, dry, or
combination. The previous low/medium/high estimates for those signals, pores,
surface shine, and image texture remain in the response for compatibility. It
excludes the eyes and mouth and rejects captures with poor exposure, uneven
lighting, or blur. Only the front image is sent to image analysis; left and
right turns guide the scan.

Face tracking is more precise than the previous Haar-cascade approximation,
but no camera scan is perfectly accurate. Skin findings are not a medical
diagnosis; lighting, camera quality, makeup, and skin tone affect results.
The bump findings and skin-texture label are OpenCV heuristics, not a model
trained or validated on a representative clinical dataset. They cannot
diagnose acne, pimples, or any other condition, and they cannot determine true
skin type: the skin-texture field only estimates visible surface shine. A
balanced, consented, labeled dataset and clinical validation would be needed
before making accuracy claims across skin tones.

## Public demo

Open the HTTPS demo at
https://dermavisionai-50047975474.development.catalystappsail.in
from a phone or computer and allow camera access. The endpoint is hosted in
Catalyst's Development environment, not a production deployment.

Captured frames used for image-quality checks and skin estimates are sent to
the Flask server over HTTPS. This application code does not save captures to
disk or a database. The results are experimental visual indicators, not a
medical diagnosis.

## Accounts and private per-user databases

Sign-in uses a unique username and password. Usernames are 3–24 letters,
numbers, dots, dashes, or underscores and are matched case-insensitively, so
`Alex` and `alex` are the same account. A password must be at least 8
characters. Passwords are stored only as Werkzeug password hashes.

Every username gets its own SQLite database file under `data/users/`. The file
name is a SHA-256 digest of the username, so one account's queries never open
another account's file. Scans, routine steps, custom steps, daily completion
marks, and the profile all live in that private file. A small registry at
`data/accounts.db` stores only the username, password hash, display name, and
security-question data. Signing in with the same username restores that
history, and guest visitors receive empty progress views. Every personal write
endpoint requires a signed-in session.

Account recovery uses the security question chosen at sign-up: the user enters
their username, answers the question, and sets a new password. No email
provider is required. If you forget both the password and the security answer,
the account cannot be recovered automatically.

Set `FLASK_SECRET_KEY` to a long random value in production. When it is absent,
the app generates a strong key and stores it at `data/.flask_secret_key`; a
fixed public fallback is never used. Set `SESSION_COOKIE_SECURE=1` when the site
is served over HTTPS.

Earlier builds stored data per email address in `data/dermavisionai.db`. That
file is left untouched for reference but is not linked to the new username
accounts automatically.

## Run

```powershell
py -3.13 -m venv .venv
.\\.venv\\Scripts\\python.exe -m pip install -r requirements.txt
.\\.venv\\Scripts\\python.exe app.py
```

Open `http://localhost:9000` on a laptop.

On a phone connected to the same Wi-Fi network, open
`http://192.168.203.103:9000`.

The local-network URL uses HTTP, which may let the page load but can prevent
mobile browsers from granting camera access. For mobile scanning, use the
public HTTPS demo above.

## Catalyst AppSail deployment

Deploy from the repository root with the Catalyst CLI:

```powershell
catalyst deploy --only appsail
```

`catalyst.json` points at this directory, and `app-config.json` selects the
Python 3.13 managed runtime, 512 MB of memory, and the `python3 -u app.py`
startup command. `.catalystignore` keeps local tooling such as `.venv`, tests,
and the source archive out of the uploaded bundle.

`app.py` binds to all network interfaces and reads
`X_ZOHO_CATALYST_LISTEN_PORT` first, then `PORT`, then 9000. After deployment,
check `/health` on the AppSail URL; it should return `{"status":"ok"}`.

To deploy from the console instead, upload a zip of `app.py`, `database.py`,
`product_catalog.py`, `brand_catalog.py`,
`requirements.txt`, `static/`, `templates/`, and `models/`, choose the Python
3.13 managed runtime, and use `python3 -u app.py` as the startup command.

## Rule-based product examples

The post-scan routine selector uses the ten brands and three routine examples
per brand shown in the user-provided image. It is a fixed catalog, not an AI
recommendation and not a diagnosis derived from the image-texture signal.
Each product must be answered individually: a reported or uncertain allergy
excludes that item; only products marked “No known allergy” are shown.

The supplied image does not include complete ingredient lists or identify
most product acids. The catalog only names hyaluronic acid where it appears
in the Re'equil moisturizer title; otherwise it asks users to check current
packaging. Formulas can change, and an allergy response is not a safety
guarantee. These are examples, not dermatologist-approved claims or a
replacement for professional advice.

## Groq skincare chat

The page includes an educational skincare chatbot powered by Groq and browser
search. Chat text is sent to Groq and its browser-search provider. The optional
experimental scan indicators (levels, precise bump findings, and the skin-texture
label) are sent only after a scan is complete. Camera images are not sent to
Groq by the chatbot. Chat responses are not medical advice, a diagnosis, or a
replacement for a dermatologist.

Create a Groq API key and configure it on the server as
`GROQ_API_KEY`. Do not put the key in browser JavaScript or commit it to the
repository. In PowerShell, set it for the current terminal session before
starting Flask:

```powershell
$env:GROQ_API_KEY = "your-api-key"
.\\.venv\\Scripts\\python.exe app.py
```

For the hosted Development app, add `GROQ_API_KEY` under the AppSail
Configuration > Environment Variables in Catalyst, then restart or redeploy
the app. Do not add the key to the uploaded source archive.

The chatbot uses Groq's `openai/gpt-oss-120b` model with browser search. Check the Groq dashboard
for current pricing and rate limits. Without a configured key, the
face scan still works and chat requests display a configuration error.
