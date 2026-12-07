# BOBR

**Board for Operations, Benchmarks and Roster** — interní webový portál pro tiskárnu INTEGRAF. Po přihlášení nabízí podle přidělených práv čtyři aplikace: KPI, Produktivita strojů, Obsazení směn, Tiskové stroje. Data se ukládají do sdílené databáze (MySQL / MariaDB).

- **Frontend:** statické HTML/CSS/JS (`public/`), žádný build.
- **Backend:** Node.js + Express + MySQL (`api/`) — přihlašování, práva (view / edit / admin), ukládání dat.

## Aplikace a role
- Role **view** = jen náhled, **edit** = úpravy a ukládání, **admin** = plný přístup ke všem aplikacím včetně **obnovy dat ze zálohy** (import), který ostatním není dostupný.
- **Aplikace:** KPI, Produktivita, Obsazení směn, Tiskové stroje, Hodnocení zaměstnanců, Kalkulačka materiálu. Novou přidáš jedním řádkem v poli `APPS` v `index.html`, řádkem v `admin.html` a přidělením práv.
- **Ukládání na server** (sdílená data): KPI, Tiskové stroje a Hodnocení přes `server-store.js`; Obsazení směn přes `api.js`. **Produktivita** jen zpracovává nahraný soubor (nic neukládá). **Kalkulačka** si pamatuje poslední zadání jen lokálně v prohlížeči (osobní pohodlí, nesdílí se).
- **Horní pruh** `bobr-bar.js` je společný pro všechny aplikace — návrat na panel, role a odhlášení. Je v toku stránky (ne plovoucí), takže nepřekrývá rozhraní aplikací.

## Struktura repozitáře
```
bobr/
├─ public/              # statické soubory (servíruje je backend)
│  ├─ index.html        # portál: přihlášení + menu
│  ├─ smeny.html        # Obsazení směn (ukládá přes api.js)
│  ├─ kpi.html          # KPI (server-store.js)
│  ├─ produktivita.html # Produktivita – jen přihlášení, nic neukládá
│  ├─ stroje.html       # Tiskové stroje (server-store.js)
│  ├─ hodnoceni.html    # Hodnocení zaměstnanců (server-store.js)
│  ├─ kalkulacka.html   # Kalkulačka materiálu – jen přihlášení, data lokálně
│  ├─ api.js            # datová vrstva (smeny, produktivita, kalkulacka – přihlášení)
│  ├─ server-store.js   # přímé ukládání na server (kpi, stroje, hodnoceni)
│  ├─ bobr-bar.js       # společný horní pruh (návrat/role/odhlášení)
│  └─ logo.png
├─ api/                 # backend (Node.js)
│  ├─ server.js  db.js  adduser.js  grant.js  config.example.env  package.json
├─ db/
│  └─ schema.sql
├─ docs/  ├─ NASTAVENI.md  └─ PRO-IT.md
├─ .gitignore
└─ README.md
```

## Rychlý start (vývoj)
```bash
mysql -u root -p bobr < db/schema.sql
cd api && npm install
cp config.example.env .env      # vyplň DB_* a SESSION_SECRET
npm start                       # http://localhost:3000
node adduser.js admin@firma.cz heslo --admin
node grant.js  admin@firma.cz  smeny  edit
```
Podrobně `docs/NASTAVENI.md`.

## Stav
- **Hotové:** portál a všechny čtyři aplikace převedené na server, backend (přihlášení, práva view/edit/admin, ukládání), schéma DB, grafická správa uživatelů (dlaždice pro adminy) i CLI jako záloha.
- KPI a Tiskové stroje ukládají přímo na server (server-store.js). Přísnější „jen náhled" UI u těchto dvou lze doladit; data chrání i backend (view neuloží nic).

## Bezpečnost
- Do repozitáře nikdy nepatří hesla — jediné tajemství (`.env`: heslo k DB, `SESSION_SECRET`) `.gitignore` nechává mimo verzování; commituje se jen `config.example.env`.
- Hesla uživatelů hashovaná (bcrypt). Repozitář drž jako **privátní**.
- Provoz zvolen **interní (LAN/VPN) na HTTP**, `COOKIE_SECURE=false`.
