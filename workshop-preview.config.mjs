export default {
  server: { host: '127.0.0.1', port: 5173 },
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
};
