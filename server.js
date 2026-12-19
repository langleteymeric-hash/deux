require('dotenv').config();
const path = require('path');
const { Store } = require('./src/store');
const { createApp } = require('./src/app');
const { runSimulation } = require('./src/simulation');

const dataFile = process.env.DATA_FILE || path.join(__dirname, 'data', 'database.json');
const store = new Store(dataFile);
const app = createApp({ store });

function startSimulationLoop() {
  const timer = setInterval(async () => {
    const settings = store.data.settings.simulation;
    if (!settings.autoPost) return;
    const intervalMinutes = Math.max(1, Number(settings.intervalMinutes) || 60);
    const lastSimulation = store.data.meta.lastSimulationAt ? new Date(store.data.meta.lastSimulationAt).getTime() : 0;
    if (Date.now() - lastSimulation < intervalMinutes * 60 * 1000) return;
    try {
      await runSimulation(store);
    } catch (error) {
      console.error(`Simulation automatique : ${error.message}`);
    }
  }, 60 * 1000);
  timer.unref();
}

if (require.main === module) {
  const port = Number.parseInt(process.env.PORT || '3000', 10);
  const host = '127.0.0.1';
  app.listen(port, host, () => {
    console.log(`À Deux est disponible sur http://${host}:${port}`);
  });
  startSimulationLoop();
}

module.exports = { app, store };
