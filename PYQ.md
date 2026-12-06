# PYQ (Previous Year Questions)

A **PYQ** page in the sidebar lists every subject by semester, with its MST 1 / MST 2 / End Sem / Practical
papers and solutions. Papers open in an in-app viewer (images, PDFs and Word files) and can be downloaded.

## Where the papers live

```
backend/pyq-files/
  Sem-1/
    MCA-121 (Computer Programming using C)/
      2024-1.pdf            -> MST 1 2024
      2024-3A.jpg           -> End Sem 2024 (part A)
      2024-3B.jpg           -> End Sem 2024 (part B)
      2019-2 sol.pdf        -> solution for MST 2 2019
    Practical 2025/
      Practical Python/morning/IMG_001.jpg
  Sem-3/ ...
  _previews/                -> PDF copies of Word files (used only for the in-app preview)
```

Nothing is stored in the database. The list is built from this folder, so **to add papers, drop the files
into the right `Sem-N/<Subject>/` folder and press the refresh button on the PYQ page** (the list also
refreshes itself every 30 seconds).

### File naming

| Name                                   | Shown as            |
| -------------------------------------- | ------------------- |
| `2024-1`, `2024-2`, `2024-3`           | MST 1, MST 2, End Sem 2024 |
| `2024-3A`, `2024-3B`                   | extra pages of the same paper |
| `MST 1 2026`, `MST-2 IOT 2025`, `2026_MST1_PY` | MST 1 / MST 2 |
| `END SEM Python 2025`, `CN 25 ET`      | End Sem |
| `2024-Practical`                       | Practical |
| name containing `sol`, `solution`, `answer key` | solution of that paper |
| anything else                          | listed under "Other" |

A new semester folder named `Sem-2` (etc.) appears automatically.

### Word files

Browsers cannot display `.doc`/`.docx`, so a PDF copy of each one sits in `backend/pyq-files/_previews/`
(same path + `.pdf`) for the viewer. If a new Word file has no preview it still lists and can be downloaded.

## API

| Route                             | Description                                  |
| --------------------------------- | -------------------------------------------- |
| `GET /api/pyq`                    | Catalog: semesters > subjects > papers > files (`?refresh=true` rescans) |
| `GET /api/pyq/files/:id`          | Stream a file (`?download=1` to force download) |

Both need a logged-in user. Files are requested by an opaque id from the catalog, never by path.

## Config

`PYQ_DIR` (optional, in `backend/.env`) points to a different papers folder.

## Desktop build

`backend/pyq-files` is part of the backend, so the Electron installer includes it (about 230 MB extra).
