import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import {
  getDestinationSummaries,
  loadDestinations,
  runTripPlannerAgent,
} from './server/agent';
import type { BookingApprovalResponse, TripPlanRequest } from './src/types';

const PORT = 3000;

async function startServer() {
  const app = express();
  app.use(express.json());

  // List all mock destinations with budget fit relative to query param (default ₹8,000)
  app.get('/api/destinations', (req, res) => {
    const budget = Number(req.query.budget) || 8000;
    res.json({
      budget,
      destinations: getDestinationSummaries(budget),
    });
  });

  // Smart destination suggestions sorted by budget feasibility
  app.get('/api/suggestions', (req, res) => {
    const budget = Math.max(0, Number(req.query.budget) || 8000);
    const summaries = getDestinationSummaries(budget);
    res.json({
      budget,
      affordable: summaries.filter((s) => s.fitsBudget),
      stretch: summaries.filter((s) => !s.fitsBudget),
    });
  });

  // Execute the full Trip Planner Agent workflow
  app.post('/api/plan', (req, res) => {
    const body = req.body as Partial<TripPlanRequest>;
    const destinationId =
      typeof body.destinationId === 'string' && body.destinationId.trim()
        ? body.destinationId.trim()
        : 'jaipur';
    const budget = Number(body.budget);

    if (!Number.isFinite(budget) || budget < 0) {
      res.status(400).json({ error: 'Please enter a valid travel budget in ₹ (0 or greater).' });
      return;
    }

    const plan = runTripPlannerAgent({
      destinationId,
      budget,
      originCity: typeof body.originCity === 'string' ? body.originCity : undefined,
      travelDate: typeof body.travelDate === 'string' ? body.travelDate : undefined,
      selectedTransportId:
        typeof body.selectedTransportId === 'string' ? body.selectedTransportId : undefined,
      selectedHotelId:
        typeof body.selectedHotelId === 'string' ? body.selectedHotelId : undefined,
      includePaidAttractions:
        typeof body.includePaidAttractions === 'boolean' ? body.includePaidAttractions : true,
      foodMode: body.foodMode === 'budget' ? 'budget' : 'standard',
    });

    res.json(plan);
  });

  // Simulated human-in-the-loop booking approval endpoint (no real payment processed)
  app.post('/api/approve-booking', (req, res) => {
    const { destinationId, selectedTransportId, selectedHotelId, travelDate, approved } =
      req.body ?? {};

    if (!approved) {
      res.status(400).json({ error: 'Explicit human approval is required to confirm booking.' });
      return;
    }

    const destinations = loadDestinations();
    const dest = destinations.find((d) => d.id === destinationId);
    if (!dest) {
      res.status(404).json({ error: 'Destination not found.' });
      return;
    }

    const transport =
      dest.transportOptions.find((t) => t.id === selectedTransportId) ?? dest.transportOptions[0];
    const hotel =
      dest.hotelOptions.find((h) => h.id === selectedHotelId) ?? dest.hotelOptions[0];

    const referenceId = `TW-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const response: BookingApprovalResponse = {
      referenceId,
      approvedAt: new Date().toISOString(),
      destinationName: dest.name,
      travelDate: typeof travelDate === 'string' && travelDate ? travelDate : 'Upcoming Weekend',
      transportProvider: `${transport.mode} · ${transport.provider}`,
      hotelName: `${hotel.name} (1 Night)`,
      totalAmount: transport.roundTripCost + hotel.pricePerNight,
      message:
        'Demo booking approval recorded. No real payment or external reservation was made.',
    };

    res.json(response);
  });

  // Mount Vite middleware in development or serve built static files in production
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TripWise server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
