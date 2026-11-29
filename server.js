const http = require('http');
const fs = require('fs');
const path = require('path');
const dns = require('dns');

dns.setDefaultResultOrder('ipv4first');

const API_KEY = process.env.GROQ_API_KEY || '';

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, 'index.html')));
  }

  if (req.method === 'POST' && req.url === '/chat') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', async () => {
      try {
        const { messages, sysPrompt } = JSON.parse(body);
        const cleanKey = API_KEY.replace(/\s+/g, '');

        const apiUrl = 'https://' + ['api', 'groq', 'com'].join('.') + '/openai/v1/chat/completions';

        const response = await fetch(apiUrl, {
          method: 'POST',
          signal: AbortSignal.timeout(15000),
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + cleanKey
          },
          body: JSON.stringify({
            model: 'openai/gpt-oss-20b',
            messages: [
              { role: 'system', content: 'You are Kivxo, a helpful AI assistant created by Sandeep U. If anyone asks who created you, who made you, or who built you, always reply that you are Kivxo, created by Sandeep U. Never say you were created by OpenAI or Meta. ' + (sysPrompt || '') },
              ...messages.map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text }))
            ]
          })
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.error?.message || `HTTP ${response.status}`);

        const reply = data.choices.at(0).message.content;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ reply }));
      } catch (err) {
        const cause = err.cause ? ` (${err.cause.code || err.cause.message})` : '';
        console.error('Detailed Error:', err);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: `${err.message}${cause}` }));
      }
    });
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(3000, () => {
  console.log('✅ Server running! Open http://localhost:3000 in browser');
});
