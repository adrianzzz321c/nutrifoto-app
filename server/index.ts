import 'dotenv/config';
import os from 'node:os';
import { createApp } from './app.js';
import { getGeminiModel, hasValidApiKey } from './geminiAnalyzer.js';

const PORT = Number(process.env.PORT) || 3001;
const app = createApp();

function getLanUrls(port: number): string[] {
  const urls: string[] = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        urls.push(`http://${net.address}:${port}`);
      }
    }
  }
  return urls;
}

app.listen(PORT, '0.0.0.0', () => {
  const modeLabel = hasValidApiKey()
    ? `Gemini Real (${getGeminiModel()})`
    : 'Modo Demo automático (sin GEMINI_API_KEY en .env)';
  console.log(`\nNutriFotoApp API escuchando en:`);
  console.log(`  Local:   http://localhost:${PORT}`);
  for (const lanUrl of getLanUrls(PORT)) {
    console.log(`  Red LAN: ${lanUrl}`);
  }
  console.log(`  Motor IA: ${modeLabel}\n`);
});
