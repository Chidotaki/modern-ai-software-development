import express from 'express';
import fs from 'node:fs';
import path from 'node:path';

export function createApp(store, options = {}) {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/board', (_req, res) => {
    res.json(store.getBoard());
  });

  app.post('/api/tasks', (req, res, next) => {
    try {
      const task = store.createTask(req.body || {});
      res.status(201).json(task);
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/tasks/:id', (req, res, next) => {
    try {
      const task = store.updateTask(req.params.id, req.body || {});
      res.json(task);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/tasks/:id/move', (req, res, next) => {
    try {
      const { status, order, actorId } = req.body || {};
      const task = store.moveTask(req.params.id, status, order, actorId);
      res.json(task);
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/tasks/:id', (req, res, next) => {
    try {
      const result = store.deleteTask(req.params.id, req.query.actorId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/tasks/:id/comments', (req, res, next) => {
    try {
      const comment = store.addComment(req.params.id, req.body || {});
      res.status(201).json(comment);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/members', (req, res, next) => {
    try {
      const member = store.addMember(req.body || {});
      res.status(201).json(member);
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/members/:id', (req, res, next) => {
    try {
      const result = store.deleteMember(req.params.id);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  if (options.staticDir && fs.existsSync(options.staticDir)) {
    app.use(express.static(options.staticDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(options.staticDir, 'index.html'));
    });
  }

  app.use((err, _req, res, _next) => {
    const status = err.statusCode || 500;
    res.status(status).json({ error: err.message || 'Internal server error' });
  });

  return app;
}
