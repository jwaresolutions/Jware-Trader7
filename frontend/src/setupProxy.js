const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = function(app) {
  // Only proxy API requests, not static assets
  app.use(
    '/api',
    createProxyMiddleware({
      target: 'http://backend:8000',
      changeOrigin: true,
      onError: (err, req, res) => {
        console.log('Proxy error:', err.message);
        res.status(500).send('Backend not available');
      },
    })
  );
  
  // Proxy WebSocket connections
  app.use(
    '/ws',
    createProxyMiddleware({
      target: 'http://backend:8000',
      changeOrigin: true,
      ws: true,
      onError: (err, req, res) => {
        console.log('WebSocket proxy error:', err.message);
        if (res) {
          res.status(500).send('Backend WebSocket not available');
        }
      },
    })
  );
};