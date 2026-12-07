import { getPyqIndex, getPyqRoot } from '../utils/pyqIndexer.js';

// GET /api/pyq  -> full catalog (semesters > subjects > papers > files)
const getCatalog = (req, res, next) => {
  try {
    const { catalog } = getPyqIndex({ force: req.query.refresh === 'true' });
    res.json({ success: true, ...catalog });
  } catch (error) {
    next(error);
  }
};

const asciiFallback = (name) => name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');

// GET /api/pyq/files/:id[?download=1]  -> streams one paper file.
// The id is an opaque hash from the catalog: a path from the client is never used,
// so nothing outside the PYQ folder can be requested.
const serveFile = (req, res, next) => {
  try {
    const { fileIndex } = getPyqIndex();
    const entry = fileIndex.get(req.params.id);

    if (!entry) {
      res.status(404);
      return next(new Error('PYQ file not found'));
    }

    const isDownload = req.query.download === '1' || req.query.download === 'true';
    const disposition = `${isDownload ? 'attachment' : 'inline'}; filename="${asciiFallback(entry.name)}"; filename*=UTF-8''${encodeURIComponent(entry.name)}`;

    res.sendFile(
      entry.rel,
      {
        root: getPyqRoot(),
        dotfiles: 'allow',
        headers: {
          'Content-Type': entry.mime,
          'Content-Disposition': disposition,
          'Cache-Control': 'private, max-age=3600',
        },
      },
      (error) => {
        if (error && !res.headersSent) {
          res.status(error.status === 404 || error.code === 'ENOENT' ? 404 : 500);
          next(new Error('PYQ file could not be read'));
        }
      }
    );
  } catch (error) {
    next(error);
  }
};

export { getCatalog, serveFile };
