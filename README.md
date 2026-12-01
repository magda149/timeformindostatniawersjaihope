TimeForMind - pliki do Vercel

W paczce: index.html (cała strona), api/ai.js (łączy stronę z Gemini), package.json.

NAJWAŻNIEJSZE, żeby ankieta używała AI i strona otwierała się bez logowania:
1. Vercel -> Twój projekt -> Settings -> Deployment Protection -> wyłącz "Require Log In" -> Save.
   (Gdy jest włączone, Vercel blokuje także zapytania strony do /api/ai i ankieta nie ma AI.)
2. Vercel -> Settings -> Environment Variables: musi być GEMINI_API_KEY z Twoim kluczem z AI Studio.
3. Po zmianie zmiennej lub pliku zrób nowe wdrożenie (wgraj pliki na GitHub albo Deployments -> Redeploy).

Test: otwórz adres-strony/api/ai. Ma pokazać {"ok":true,"hasKey":true,...}.
Diagnoza: otwórz adres-strony/?debug i odpowiedz w ankiecie. Jeśli AI nie działa, w czacie pojawi się dokładny powód.
