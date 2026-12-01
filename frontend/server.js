const { createServer } = require('http');
const { parse } = require('url');
const next = require('next');

const dev = false;
const app = next({ dev, dir: __dirname });
const handle = app.getRequestHandler();
const port = process.env.PORT || 3000;

app
  .prepare()
  .then(() => {
    createServer((req, res) => {
      const parsedUrl = parse(req.url, true);
      handle(req, res, parsedUrl).catch((err) => {
        console.error('Next.js request error:', err);
        res.statusCode = 500;
        res.end('Internal Server Error');
      });
    }).listen(port, (err) => {
      if (err) {
        console.error('Server listen error:', err);
        process.exit(1);
      }
      console.log(`> LORA beauty Frontend ready on ${port}`);
    });
  })
  .catch((err) => {
    console.error('Next.js startup failed:', err);
    process.exit(1);
  });
