const config = {
  output: "standalone",
  async rewrites() {
    const origin = process.env.PARCHI_API_ORIGIN ?? "http://127.0.0.1:8000";
    return [{ source: "/api/:path*", destination: `${origin}/:path*` }];
  },
};
export default config;
