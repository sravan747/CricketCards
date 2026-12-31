import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  getDatasetInfo,
  getPlayerById,
  getPlayerImageCredits,
  getPlayerPools,
  getTeamsOverview,
  listPlayers,
} from './server/dataset.ts';
import { GameEngineError, gameEngine } from './server/gameEngine.ts';
import { roomManager } from './server/roomManager.ts';

const PORT = Number.parseInt(process.env.PORT ?? '3000', 10);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

function sendError(
  res: Response,
  req: Request,
  status: number,
  error: string,
  message: string,
  fieldErrors?: Record<string, string>,
): void {
  res.status(status).json({
    error,
    message,
    status,
    timestamp: new Date().toISOString(),
    path: req.originalUrl,
    ...(fieldErrors ? { fieldErrors } : {}),
  });
}

function createApiRouter(): express.Router {
  const router = express.Router();

  router.get('/health', (_req: Request, res: Response) => {
    const info = getDatasetInfo();
    res.json({
      status: 'UP',
      service: 'cricket-card-battle',
      datasetLoaded: info.playerCount > 0,
      playerCount: info.playerCount,
      latestMatchDate: info.latestMatchDate,
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/pools', (_req: Request, res: Response) => {
    res.json({ pools: getPlayerPools() });
  });

  router.get('/players', (req: Request, res: Response) => {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const country = typeof req.query.country === 'string' ? req.query.country : undefined;
    const pool = typeof req.query.pool === 'string' ? req.query.pool : undefined;
    const gender = typeof req.query.gender === 'string' ? req.query.gender : undefined;
    res.json(listPlayers({ search, country, pool, gender }));
  });

  router.get('/teams', (_req: Request, res: Response) => {
    res.json(getTeamsOverview());
  });

  router.get('/players/:id', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    if (!id || id.length > 64) {
      sendError(res, req, 400, 'VALIDATION_ERROR', 'Invalid player identifier.');
      return;
    }
    const player = getPlayerById(id);
    if (!player) {
      sendError(res, req, 404, 'NOT_FOUND', `Player '${id}' was not found.`);
      return;
    }
    res.json(player);
  });

  router.get('/player-images', (_req: Request, res: Response) => {
    res.json(getPlayerImageCredits());
  });

  // Real-time Rooms API (Create / Join / Settings / Kick / Local Seats / SSE)
  router.post('/rooms', (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      const created = roomManager.createRoom({
        hostName: body?.hostName,
        poolId: body?.poolId,
        maxPlayers: body?.maxPlayers,
        gameMode: body?.gameMode,
        cardsPerPlayer: body?.cardsPerPlayer,
        maxRounds: body?.maxRounds,
        balanceShuffle: body?.balanceShuffle,
      });
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  router.get('/rooms/:code', (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(roomManager.getRoom(String(req.params.code ?? '')));
    } catch (err) {
      next(err);
    }
  });

  router.post('/rooms/:code/join', (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      const joined = roomManager.joinRoom(String(req.params.code ?? ''), body?.displayName);
      res.status(201).json(joined);
    } catch (err) {
      next(err);
    }
  });

  router.post('/rooms/:code/local-players', (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      const hostToken = req.header('x-player-token') ?? body?.seatToken;
      const room = roomManager.addLocalSeat(
        String(req.params.code ?? ''),
        hostToken,
        body?.displayName,
      );
      res.status(201).json(room);
    } catch (err) {
      next(err);
    }
  });

  router.delete(
    '/rooms/:code/members/:participantId',
    (req: Request, res: Response, next: NextFunction) => {
      try {
        const body = req.body as Record<string, unknown> | undefined;
        const hostToken = req.header('x-player-token') ?? body?.seatToken;
        const room = roomManager.removeMember(
          String(req.params.code ?? ''),
          hostToken,
          String(req.params.participantId ?? ''),
        );
        res.json(room);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch('/rooms/:code/pool', (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      const hostToken = req.header('x-player-token') ?? body?.seatToken;
      const room = roomManager.updateRoomPool(
        String(req.params.code ?? ''),
        hostToken,
        body?.poolId,
        body?.maxPlayers,
        {
          gameMode: body?.gameMode,
          cardsPerPlayer: body?.cardsPerPlayer,
          maxRounds: body?.maxRounds,
          balanceShuffle: body?.balanceShuffle,
        },
      );
      res.json(room);
    } catch (err) {
      next(err);
    }
  });

  router.post('/rooms/:code/start', (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      const hostToken = req.header('x-player-token') ?? body?.seatToken;
      const result = roomManager.startMatch(String(req.params.code ?? ''), hostToken);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/rooms/:code/chat', (req: Request, res: Response, next: NextFunction) => {
    try {
      const messages = roomManager.getChatMessages(String(req.params.code ?? ''));
      res.json({ messages });
    } catch (err) {
      next(err);
    }
  });

  router.post('/rooms/:code/chat', (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      const token = req.header('x-player-token') ?? body?.seatToken;
      const message = roomManager.postChatMessage(String(req.params.code ?? ''), token, {
        text: body?.text,
        gifUrl: body?.gifUrl,
        gifTitle: body?.gifTitle,
      });
      res.status(201).json({ message });
    } catch (err) {
      next(err);
    }
  });

  router.get('/rooms/:code/events', (req: Request, res: Response, next: NextFunction) => {
    try {
      const code = String(req.params.code ?? '');
      const initialRoom = roomManager.getRoom(code);
      const initialMessages = roomManager.getChatMessages(code);

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const writeEvent = (payload: unknown) => {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      };

      writeEvent({ type: 'room:updated', room: initialRoom });
      writeEvent({ type: 'room:chat:init', messages: initialMessages });

      const unsubscribe = roomManager.subscribe(code, (event) => {
        writeEvent(event);
      });

      const keepAlive = setInterval(() => {
        res.write(': keepalive\n\n');
      }, 20000);

      req.on('close', () => {
        clearInterval(keepAlive);
        unsubscribe();
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/matches', (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      const snapshot = gameEngine.createMatch(body?.participantNames, {
        poolId: body?.poolId,
        gameMode: body?.gameMode,
        cardsPerPlayer: body?.cardsPerPlayer,
        maxRounds: body?.maxRounds,
        balanceShuffle: body?.balanceShuffle,
      });
      res.status(201).json(snapshot);
    } catch (err) {
      next(err);
    }
  });

  router.get('/matches/:matchId', (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(gameEngine.getMatch(String(req.params.matchId ?? '')));
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/matches/:matchId/players/:participantId/hand',
    (req: Request, res: Response, next: NextFunction) => {
      try {
        const hand = gameEngine.getDealtHand(
          String(req.params.matchId ?? ''),
          String(req.params.participantId ?? ''),
        );
        res.json(hand);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/matches/:matchId/turn', (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(gameEngine.getTurn(String(req.params.matchId ?? '')));
    } catch (err) {
      next(err);
    }
  });

  router.post('/matches/:matchId/rounds', (req: Request, res: Response, next: NextFunction) => {
    try {
      const matchId = String(req.params.matchId ?? '');
      const body = req.body as Record<string, unknown> | undefined;
      const result = gameEngine.playRound(matchId, body?.category);
      roomManager.emitCelebration(matchId, result.celebration);
      roomManager.notifyMatchUpdated(matchId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/matches/:matchId/continue', (req: Request, res: Response, next: NextFunction) => {
    try {
      const matchId = String(req.params.matchId ?? '');
      const snap = gameEngine.continueMatch(matchId);
      roomManager.notifyMatchUpdated(matchId);
      res.json(snap);
    } catch (err) {
      next(err);
    }
  });

  router.get('/matches/:matchId/result', (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(gameEngine.getResult(String(req.params.matchId ?? '')));
    } catch (err) {
      next(err);
    }
  });

  router.use((req: Request, res: Response) => {
    sendError(res, req, 404, 'NOT_FOUND', `API route '${req.path}' does not exist.`);
  });

  return router;
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });

  app.use('/api', createApiRouter());

  // Structured API error handler (never leaks stack traces)
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }

    if (err instanceof GameEngineError) {
      sendError(res, req, err.status, err.errorCode, err.message, err.fieldErrors);
      return;
    }

    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: number }).status === 400
    ) {
      sendError(res, req, 400, 'VALIDATION_ERROR', 'Malformed JSON request body.');
      return;
    }

    console.error('Unhandled server error:', err);
    sendError(res, req, 500, 'INTERNAL_ERROR', 'An unexpected server error occurred.');
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtml = path.resolve(distDir, 'index.html');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(503).send('Application build not found.');
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    const info = getDatasetInfo();
    console.log(
      `Cricket Card Battle server listening on http://0.0.0.0:${PORT} (${info.playerCount} real T20I players loaded, latest match ${info.latestMatchDate})`,
    );
  });

  const shutdown = (signal: string) => {
    console.log(`${signal} received, closing HTTP server cleanly...`);
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

void startServer();
